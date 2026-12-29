"""登录、撤销与当前主体。每次访问从数据库重新检查角色及授权版本。"""

import hashlib
import time
import uuid
from typing import Annotated

import jwt
from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field

from .db import NAME, audit, hasher

router = APIRouter(prefix="/api")
TTL = 3600
columns = "id,tenant_id,department_id,username,role,epoch,active"
dummy = hasher.hash(uuid.uuid4().hex)
security = HTTPBearer(auto_error=False)


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Login(Body):
    tenant_id: str = Field(pattern=NAME)
    username: str = Field(pattern=NAME)
    password: str = Field(min_length=1, max_length=128)


class Create(Body):
    username: str = Field(pattern=NAME)
    password: str = Field(min_length=12, max_length=128)
    department_id: str = Field(pattern=NAME)
    role: str = Field(pattern="^(member|reviewer|admin)$")


class Active(Body):
    active: bool


def fail(code, message):
    raise HTTPException(code, message)


def limit(cache, key, n, period=60):
    count = cache.eval(
        """local n=redis.call('INCR',KEYS[1])
      if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end
      return n""",
        1,
        "bc:v3:rate:" + key,
        period,
    )
    if count > n:
        fail(429, "请求过于频繁，请稍后重试")


def brief(u):
    return {k: u[k] for k in ("id", "tenant_id", "department_id", "username", "role", "active")}


@router.post("/auth/login")
def login(body: Login, request: Request):
    state = request.app.state
    key = hashlib.sha256((body.tenant_id + "|" + body.username).encode()).hexdigest()
    limit(state.cache, "login:" + key, 12)
    with state.pool.connection() as c:
        row = c.execute(
            f"SELECT {columns},password_hash FROM users WHERE tenant_id=%s AND username=%s",
            (body.tenant_id, body.username),
        ).fetchone()
    try:
        hasher.verify(row["password_hash"] if row else dummy, body.password)
    except VerificationError:
        fail(401, "账号、租户或密码不正确")
    if not row or not row["active"]:
        fail(401, "账号、租户或密码不正确")
    now = int(time.time())
    jti = uuid.uuid4().hex
    claims = dict(
        iss="beichen", aud="desk", sub=str(row["id"]), epoch=row["epoch"], iat=now, exp=now + TTL, jti=jti
    )
    token = jwt.encode(claims, state.secret, algorithm="HS256")
    with state.pool.connection() as c:
        audit(c, row, "login")
    state.cache.set("bc:v3:login:" + jti, str(row["id"]), ex=TTL)
    return {"token": token, "user": brief(row)}


def current(request: Request, credentials: HTTPAuthorizationCredentials | None = Depends(security)):
    state = request.app.state
    if not credentials:
        fail(401, "请登录")
    try:
        t = jwt.decode(
            credentials.credentials,
            state.secret,
            algorithms=["HS256"],
            issuer="beichen",
            audience="desk",
            options={"require": ["iss", "aud", "iat", "exp", "sub", "epoch", "jti"]},
        )
    except jwt.InvalidTokenError:
        fail(401, "登录已失效")
    cache_key = "bc:v3:login:" + t["jti"]
    if state.cache.get(cache_key) != t["sub"]:
        fail(401, "请重新登录")
    with state.pool.connection() as c:
        u = c.execute(
            f"SELECT {columns} FROM users WHERE id=%s AND epoch=%s AND active", (int(t["sub"]), t["epoch"])
        ).fetchone()
    if not u:
        fail(401, "登录状态已变化")
    u["key"] = cache_key
    limit(state.cache, "all:" + str(u["id"]), 240)
    return u


User = Annotated[dict, Depends(current)]


def access(u, admin=False):
    if u["role"] not in (("admin",) if admin else ("admin", "reviewer")):
        fail(403, "当前账号没有这项权限")


@router.get("/me")
def me(u: User):
    return brief(u)


@router.post("/auth/logout")
def logout(request: Request, u: User):
    request.app.state.cache.delete(u["key"])
    return {"ok": True}


@router.get("/users")
def users(request: Request, u: User):
    access(u, True)
    with request.app.state.pool.connection() as c:
        return [
            brief(r)
            for r in c.execute(
                f"SELECT {columns} FROM users WHERE tenant_id=%s ORDER BY id DESC LIMIT 500",
                (u["tenant_id"],),
            )
        ]


@router.post("/users", status_code=201)
def create(body: Create, request: Request, u: User):
    access(u, True)
    if not body.password.strip():
        fail(422, "请设置有效密码")
    password = hasher.hash(body.password)
    with request.app.state.pool.connection() as c:
        row = c.execute(
            f"""INSERT INTO users (tenant_id,department_id,username,password_hash,role)
            VALUES (%s,%s,%s,%s,%s) ON CONFLICT DO NOTHING RETURNING {columns}""",
            (u["tenant_id"], body.department_id, body.username, password, body.role),
        ).fetchone()
        if not row:
            fail(409, "该用户名已存在")
        audit(c, u, "create_user", row["id"])
        return brief(row)


@router.patch("/users/{id}")
def active(id: int, body: Active, request: Request, u: User):
    access(u, True)
    if id == u["id"]:
        fail(409, "不能调整自己")
    with request.app.state.pool.connection() as c:
        r = c.execute(
            f"""UPDATE users SET active=%s,epoch=epoch+1 WHERE tenant_id=%s AND id=%s RETURNING {columns}""",
            (body.active, u["tenant_id"], id),
        ).fetchone()
        if not r:
            fail(404, "账号不存在")
        audit(c, u, "enable" if body.active else "disable", id)
        return brief(r)
