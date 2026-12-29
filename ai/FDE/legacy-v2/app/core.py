"""仅用标准库。所有授权和状态变更都在同一短事务内完成。"""

import json
import math
import re
import sqlite3
import unicodedata
from collections import Counter
from contextlib import contextmanager
from contextvars import ContextVar
from pathlib import Path
from uuid import uuid4

trace_id = ContextVar("trace_id", default="")
ABSTAIN = "未找到有权访问的相关资料，请补充关键词或申请人工协助。"


class Problem(Exception):
    def __init__(self, status, detail):
        super().__init__(detail)
        self.status = status


def clean(value, limit):
    if not isinstance(value, str) or len(value) > limit:
        raise Problem(422, f"需要不超过 {limit} 字的文本")
    value = unicodedata.normalize("NFC", value).replace("\r\n", "\n").strip()
    if not value or re.search(r"[\x00-\x08\x0b-\x1f\x7f]", value):
        raise Problem(422, "请提供有效纯文本")
    return value


def split_text(text):
    """按中文句末或换行切分，每条最多 240 字。"""
    for sentence in re.split(r"(?<=[。！？])|\n+", clean(text, 20000)):
        sentence = sentence.strip()
        for offset in range(0, len(sentence), 240):
            yield sentence[offset:offset + 240]


def embed(text):
    """离线字符二元组计数，保留可解释性，不等价于语义模型。"""
    text = re.sub(r"[\W_]+", "", text.casefold())
    return Counter(text[i:i + 2] for i in range(len(text) - 1))


def cosine(a, b):
    norm = math.sqrt(sum(x*x for x in a.values()) * sum(x*x for x in b.values()))
    return sum(v * b.get(k, 0) for k, v in a.items()) / norm if norm else 0.0


def audit(db, user, action, target):
    # 动作名由应用固定，审计中不写问题、工单内容、令牌或回答。
    db.execute("INSERT INTO events(tenant,dept,actor,action,target_id,trace) VALUES(?,?,?,?,?,?)",
               (user["tenant"], user["dept"], user["id"], action, target, trace_id.get() or uuid4().hex))


def publish(db, tenant, dept, title, text):
    title = clean(title, 100)
    sentences = list(split_text(text))
    if not sentences or len(sentences) > 500:
        raise Problem(422, "文档分段数量须在 1 到 500 之间")
    version = db.execute(
        "SELECT COALESCE(MAX(version),0)+1 FROM documents WHERE tenant=? AND dept=? AND title=?",
        (tenant, dept, title)).fetchone()[0]
    doc_id = db.execute("INSERT INTO documents(tenant,dept,title,version) VALUES(?,?,?,?)",
                        (tenant, dept, title, version)).lastrowid
    db.executemany("INSERT INTO chunks VALUES(?,?,?,?)",
                   [(doc_id, n, s, json.dumps(embed(s), ensure_ascii=False))
                    for n, s in enumerate(sentences, start=1)])
    return {"document_id": doc_id, "title": title, "version": version, "chunks": len(sentences)}


def reviewer(user):
    if user["role"] != "reviewer":
        raise Problem(403, "需要审核员权限")


def scope(user):
    return user["tenant"], user["dept"]


class Desk:
    def __init__(self, path):
        self.path = path

    @contextmanager
    def transaction(self, write=False):
        db = sqlite3.connect(self.path, timeout=3)
        db.row_factory = sqlite3.Row
        try:
            db.execute("PRAGMA foreign_keys=ON")
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db
            db.commit()
        finally:
            # 异常路径未提交的事务随连接关闭而回滚。
            db.close()

    def setup(self):
        with self.transaction(write=True) as db:
            db.executescript(Path(__file__).with_name("schema.sql").read_text(encoding="utf-8"))
        with self.transaction(write=True) as db:
            if db.execute("SELECT 1 FROM users LIMIT 1").fetchone():
                return
            db.executemany("INSERT INTO users VALUES(?,?,?,?)", [
                ("lin", "beichen", "finance", "employee"),
                ("mei", "beichen", "finance", "reviewer"),
                ("bo", "beichen", "sales", "employee"),
            ])
            publish(db, "beichen", "finance", "差旅报销办法",
                    "差旅报销需要发票、行程单和审批单。请在返程后十个工作日内提交。")
            publish(db, "beichen", "sales", "客户拜访指引", "客户拜访前请登记拜访计划。")

    @contextmanager
    def as_user(self, uid, write=True):
        with self.transaction(write=write) as db:
            user = db.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()
            if not user:
                raise Problem(401, "身份无效")
            yield db, user

    def upload(self, uid, title, text):
        with self.as_user(uid) as (db, user):
            reviewer(user)
            result = publish(db, *scope(user), title, text)
            audit(db, user, "publish", result["document_id"])
            return result

    def ask(self, uid, question, session_id=None):
        question = clean(question, 500)
        with self.as_user(uid) as (db, user):
            previous = None
            if session_id is None:
                session_id = uuid4().hex
                db.execute("INSERT INTO sessions VALUES(?,?,?,?)", (session_id, uid, *scope(user)))
            else:
                if not db.execute("SELECT 1 FROM sessions WHERE id=? AND owner=? AND tenant=? AND dept=?",
                                  (session_id, uid, *scope(user))).fetchone():
                    raise Problem(404, "会话不存在")
                previous = db.execute("SELECT document_id FROM turns WHERE session_id=? ORDER BY id DESC LIMIT 1",
                                      (session_id,)).fetchone()

            # 先限定租户、部门、当前版本，再在候选中计算相似度。追问只在上一份材料内查找。
            follow = question.startswith(("那", "这份", "它", "还有"))
            prev_id = previous[0] if previous else None
            candidates = db.execute("""
                SELECT d.id,d.title,d.version,c.chunk,c.body,c.embedding
                FROM documents d JOIN chunks c ON d.id=c.document_id
                WHERE d.tenant=? AND d.dept=? AND (?=0 OR d.id=?)
                AND NOT EXISTS (SELECT 1 FROM documents n WHERE n.tenant=d.tenant
                    AND n.dept=d.dept AND n.title=d.title AND n.version>d.version)
                ORDER BY d.id DESC, c.chunk""", (*scope(user), int(follow), prev_id))
            vector = embed(question)
            best, hit = 0.0, None
            for row in candidates:
                doc = json.loads(row["embedding"])
                overlap = len(doc.keys() & vector.keys())
                score = cosine(vector, doc)
                if overlap >= min(2, len(vector)) and score >= 0.16 and score > best:
                    best, hit = score, row

            answer, sources, doc_id, chunk = ABSTAIN, [], None, None
            if hit:
                doc_id, chunk = hit["id"], hit["chunk"]
                answer = hit["body"]
                sources = [{"document_id": doc_id, "title": hit["title"],
                            "version": hit["version"], "chunk": chunk}]
            turn_id = db.execute("INSERT INTO turns(session_id,document_id,chunk) VALUES(?,?,?)",
                                 (session_id, doc_id, chunk)).lastrowid
            audit(db, user, "answer" if hit else "abstain", turn_id)
            return dict(session_id=session_id, turn_id=turn_id, answer=answer, sources=sources)

    def feedback(self, uid, turn_id, helpful):
        with self.as_user(uid) as (db, user):
            if not db.execute("""SELECT 1 FROM turns t JOIN sessions s ON t.session_id=s.id
                    WHERE t.id=? AND s.owner=? AND s.tenant=? AND s.dept=?""",
                              (turn_id, uid, *scope(user))).fetchone():
                raise Problem(404, "轮次不存在")
            db.execute("""INSERT INTO feedback VALUES(?,?) ON CONFLICT(turn_id)
                       DO UPDATE SET helpful=excluded.helpful""", (turn_id, helpful))
            audit(db, user, "feedback", turn_id)
            return {"turn_id": turn_id, "helpful": helpful}

    def request(self, uid, summary, key):
        summary, key = clean(summary, 200), clean(key, 64)
        with self.as_user(uid) as (db, user):
            params = (*scope(user), uid, key)
            prior = db.execute("SELECT * FROM requests WHERE tenant=? AND dept=? AND owner=? AND idem=?",
                               params).fetchone()
            if prior:
                if prior["summary"] != summary:
                    raise Problem(409, "相同幂等键对应的内容不同")
                return {"id": prior["id"], "status": prior["status"]}
            rid = db.execute("""INSERT INTO requests(tenant,dept,owner,idem,summary,status)
                             VALUES(?,?,?,?,?,'pending')""", (*params, summary)).lastrowid
            audit(db, user, "request", rid)
            return {"id": rid, "status": "pending"}

    def requests(self, uid):
        with self.as_user(uid, write=False) as (db, user):
            return [dict(r) for r in db.execute("""
                SELECT r.id,r.owner,r.summary,r.status,r.created,r.reviewer,t.id AS ticket_id
                FROM requests r LEFT JOIN tickets t ON t.request_id=r.id
                WHERE r.tenant=? AND r.dept=? AND (r.owner=? OR ?='reviewer')
                ORDER BY r.id DESC LIMIT 100""", (*scope(user), uid, user["role"]))]

    def decide(self, uid, rid, approve):
        with self.as_user(uid) as (db, user):
            reviewer(user)
            row = db.execute("SELECT * FROM requests WHERE id=? AND tenant=? AND dept=?",
                             (rid, *scope(user))).fetchone()
            if not row:
                raise Problem(404, "申请不存在")
            if row["owner"] == uid:
                raise Problem(403, "禁止自审")
            status = "approved" if approve else "rejected"
            if row["status"] not in ("pending", status):
                raise Problem(409, "该申请已有不同结论")
            if row["status"] == "pending":
                db.execute("UPDATE requests SET status=?,reviewer=? WHERE id=?", (status, uid, rid))
                if approve:
                    ticket_id = db.execute(
                        "INSERT INTO tickets(request_id) VALUES(?)", (rid,)).lastrowid
                    # 本地受理、工单与出站事件原子提交。外部回执由独立消费者处理。
                    db.execute("INSERT INTO outbox(event_id,ticket_id) VALUES(?,?)",
                               (uuid4().hex, ticket_id))
                audit(db, user, status, rid)
            ticket = db.execute("SELECT id FROM tickets WHERE request_id=?", (rid,)).fetchone()
            return {"id": rid, "status": status, "ticket_id": ticket[0] if ticket else None}

    def metrics(self, uid):
        with self.as_user(uid, write=False) as (db, user):
            reviewer(user)
            return dict(db.execute("""SELECT action,COUNT(*) FROM events
                        WHERE tenant=? AND dept=? GROUP BY action""", scope(user)).fetchall())
