"""V3 Compose maintenance commands. Python 3.12+, standard library only.

Never writes an existing .env or restores over an existing database.
All subprocess calls use argument arrays. No database passwords enter argv.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import time
from urllib import request, error

ROOT = Path(__file__).resolve().parents[1]
ENV = ROOT / ".env"
PROJECTS = {"development": ("dev", 8080), "test": ("test", 18080), "production": ("prod", 8080)}
SECRETS = ("POSTGRES_PASSWORD", "APP_DB_PASSWORD", "REDIS_PASSWORD", "JWT_SECRET",
           "ADMIN_PASSWORD", "GRAFANA_ADMIN_PASSWORD")
COMPOSE = ["docker", "compose", "-f", "compose.yaml"]
DB_NAME = re.compile(r"[a-z][a-z0-9_]{0,47}")


def private_file(path: Path):
    """Exclusive creation, with 0600 on Unix. Keep Windows ACLs private as well."""
    return os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL |
                            getattr(os, "O_BINARY", 0), 0o600), "wb")


def init(mode: str) -> None:
    suffix, port = PROJECTS[mode]
    values = {name: secrets.token_hex(32) for name in SECRETS}
    values.update(COMPOSE_PROJECT_NAME=f"beichen-v3-{suffix}", WEB_PORT=str(port),
                  APP_ENV=mode, GRAFANA_PORT="13000" if mode == "test" else "3000")
    if mode == "production":
        values["MODEL_PROVIDER"] = "openai"
    template = (ROOT / ".env.example").read_text("utf-8")
    for key, value in values.items():
        template, n = re.subn(rf"^{key}=.*$", f"{key}={value}", template, flags=re.M)
        if n != 1:
            raise RuntimeError(f"模板缺少唯一配置 {key}")
    with private_file(ENV) as f:
        f.write(template.encode("utf-8"))
    print(f"已生成 {ENV.name}，环境 {mode}，入口 http://127.0.0.1:{port}/")
    print("管理员的初始凭据只在 .env，勿提交到代码库。Windows 请限制该文件对其他用户的访问。")
    if mode == "production":
        print("启动前补全 MODEL_*、CHAT_MODEL、EMBED_MODEL、EMBED_DIM、计费和外部 HTTPS 入口设置。")


def dc(*args: str, **kwargs):
    return subprocess.run([*COMPOSE, *args], cwd=ROOT, check=True, **kwargs)


def settings() -> dict:
    # Never print or persist this resolved document, since it contains secrets.
    result = dc("config", "--format", "json", stdout=subprocess.PIPE)
    return json.loads(result.stdout)["services"]


def check_config(s: dict) -> None:
    api = s["api"]["environment"]
    migration = s["migrate"]["environment"]
    if api["APP_ENV"] not in PROJECTS:
        raise ValueError("APP_ENV 应为 development、test 或 production。")
    if not re.fullmatch(r"[A-Za-z0-9_-]{32,}", api["REDIS_PASSWORD"]):
        raise ValueError("REDIS_PASSWORD 需为 32 位以上 URL 安全字符。")
    if not DB_NAME.fullmatch(api["PGDATABASE"]):
        raise ValueError("POSTGRES_DB 应以小写英文字母开头，仅含小写字母、数字、下划线，最长 48 位。")
    if api["VECTOR_INDEX"] not in ("exact", "hnsw"):
        raise ValueError("VECTOR_INDEX 应为 exact 或 hnsw。")
    if not 1 <= int(api["EMBED_DIM"]) <= (2000 if api["VECTOR_INDEX"] == "hnsw" else 16000):
        raise ValueError("请核对 EMBED_DIM 和 VECTOR_INDEX 的组合。")
    secrets_set = [api["PGPASSWORD"], api["REDIS_PASSWORD"], api["JWT_SECRET"],
                   migration["ADMIN_PASSWORD"], migration["POSTGRES_PASSWORD"]]
    if "grafana" in s:
        secrets_set.append(s["grafana"]["environment"]["GF_SECURITY_ADMIN_PASSWORD"])
    if min(map(len, secrets_set)) < 24 or len(api["JWT_SECRET"]) < 32 or len(set(secrets_set)) != len(secrets_set):
        raise ValueError("检查管理员及数据库密码和 JWT_SECRET 的长度、随机性与独立性。")
    provider = api["MODEL_PROVIDER"]
    if provider not in ("openai", "ollama", "extractive"):
        raise ValueError("不支持的 MODEL_PROVIDER。")
    if provider == "extractive" and api["APP_ENV"] == "production":
        raise ValueError("生产环境须配置 openai 或 ollama。")
    if provider != "extractive" and not all(api.get(k) for k in ("MODEL_BASE_URL", "EMBED_MODEL", "CHAT_MODEL")):
        raise ValueError("模型端点和两个模型名不能为空。")
    if provider == "openai" and api["APP_ENV"] == "production" and not api.get("MODEL_API_KEY"):
        raise ValueError("生产模式请配置 OpenAI 兼容服务密钥。")
    if provider == "ollama" and api["MODEL_BASE_URL"].rstrip("/") == "http://ollama:11434" and "ollama" not in s:
        raise ValueError("启用 COMPOSE_PROFILES=ollama 或指定已有的本机模型服务。")
    worker = s["worker"]["environment"]
    if api.get("WEBHOOK_URL") and (not api["WEBHOOK_URL"].startswith("https://") or len(worker.get("WEBHOOK_TOKEN", "")) < 16):
        raise ValueError("Compose 外发需使用 HTTPS 和 16 字符以上的 WEBHOOK_TOKEN。")


def check_release(s: dict) -> None:
    images = {s[name].get("image", "") for name in ("api", "worker", "migrate")}
    if len(images) != 1 or not re.fullmatch(r"[^\s@]+@sha256:[0-9a-f]{64}", images.pop()):
        raise ValueError("发布环境必须为 API、Worker 和迁移进程指定相同的不可变镜像摘要。")


def base_url(s: dict) -> str:
    port = int(s["web"]["ports"][0]["published"])
    if not 1 <= port <= 65535:
        raise ValueError("端口超出范围。")
    return f"http://127.0.0.1:{port}"


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch(base: str, path: str, *, body=None, token=None, html=False):
    opener = request.build_opener(request.ProxyHandler({}), NoRedirect())
    req = request.Request(base + path)
    if body is not None:
        req.data = json.dumps(body).encode()
        req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    with opener.open(req, timeout=8) as resp:
        raw = resp.read(1024 * 1024)
        if html:
            if b"<html" not in raw.lower():
                raise RuntimeError("工作台页面缺失。")
            return
        return json.loads(raw)


def health(s: dict, wait: int) -> None:
    end = time.monotonic() + wait
    while True:
        result = dc("ps", "--all", "--format", "json", stdout=subprocess.PIPE)
        data = result.stdout.decode("utf-8").strip()
        items = (json.loads(data) if data.startswith("[") else
                 [json.loads(line) for line in data.splitlines() if line.strip()])
        status = {item["Service"]: item for item in items if not item.get("Name", "").startswith("run-")}
        missing = []
        for name in s:
            info = status.get(name, {})
            if name == "migrate":
                if info.get("State") != "exited" or str(info.get("ExitCode")) != "0":
                    missing.append(name)
            elif info.get("Health") != "healthy" or info.get("State") != "running":
                missing.append(name)
        if not missing:
            url = base_url(s)
            fetch(url, "/api/health")
            fetch(url, "/api/ready")
            print("迁移成功，服务健康，入口", url + "/")
            return
        if time.monotonic() >= end:
            raise RuntimeError("以下服务未就绪，请检查 compose ps -a 与日志：" + ", ".join(missing))
        time.sleep(2)


def smoke(s: dict) -> None:
    url = base_url(s)
    fetch(url, "/", html=True)
    for path, accepted in [("/api/me", {401, 403}), ("/internal/metrics", {404})]:
        try:
            fetch(url, path)
        except error.HTTPError as exc:
            if exc.code not in accepted:
                raise
        else:
            raise RuntimeError(f"访问控制异常 {path}")
    env = s["migrate"]["environment"]
    tenant = os.getenv("SMOKE_TENANT", env["ADMIN_TENANT"])
    username = os.getenv("SMOKE_USERNAME", "admin")
    password = os.getenv("SMOKE_PASSWORD", env["ADMIN_PASSWORD"])
    auth = fetch(url, "/api/auth/login", body={
        "tenant_id": tenant, "username": username, "password": password,
    })
    me = fetch(url, "/api/me", token=auth["token"])
    if (me["tenant_id"], me["username"]) != (tenant, username):
        raise RuntimeError("登录后的身份与预期不符。")
    fetch(url, "/api/auth/logout", body={}, token=auth["token"])
    print("工作台、匿名访问限制、内部指标隔离、登录和真实身份检查通过。")


def sha256(path: Path) -> str:
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def pg(command: str, *args, **kwargs):
    return dc("exec", "-T", "db", command, "--no-password", "-U", "postgres", *args, **kwargs)


def backup(s: dict, directory: Path) -> Path:
    directory.mkdir(exist_ok=True, mode=0o700, parents=True)
    db = s["db"]["environment"]["POSTGRES_DB"]
    if not DB_NAME.fullmatch(db):
        raise ValueError("请检查数据库名。")
    stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    path = directory / f"{db}_{stamp}_{secrets.token_hex(3)}.dump"
    with private_file(path) as out:
        pg("pg_dump", "-Fc", "-d", db, stdout=out)
    with path.open("rb") as src:
        dc("exec", "-T", "db", "pg_restore", "--list", stdin=src, stdout=subprocess.DEVNULL)
    with private_file(Path(f"{path}.sha256")) as f:
        f.write((sha256(path) + "\n").encode("ascii"))
    print(f"备份及 SHA-256 已生成 {path}")
    return path


def restore(path: Path, target: str) -> None:
    if not DB_NAME.fullmatch(target) or target in ("postgres", "template0", "template1"):
        raise ValueError("请指定未使用的小写新库名，最多 48 位。")
    digest = Path(f"{path}.sha256").read_text("ascii").strip()
    if not secrets.compare_digest(sha256(path), digest):
        raise ValueError("备份摘要不一致，已取消恢复。")
    with path.open("rb") as src:
        dc("exec", "-T", "db", "pg_restore", "--list", stdin=src, stdout=subprocess.DEVNULL)
    # No --clean, DROP, overwrite or automatic traffic switch.
    pg("createdb", "--template=template0", target)
    with path.open("rb") as src:
        pg("pg_restore", "--single-transaction", "--exit-on-error", "-d", target, stdin=src)
    pg("psql", "-X", "-v", "ON_ERROR_STOP=1", "-d", target, "-c",
       "SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM documents) AS docs, "
       "(SELECT count(*) FROM chunks) AS chunks, (SELECT count(*) FROM turns) AS turns, "
       "(SELECT extversion FROM pg_extension WHERE extname='vector') AS vector_version")
    print(f"已恢复到 {target}，暂未切换业务。先核对数据、授权与待发送事件。")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--release", action="store_true", help="使用 compose.release.yaml 和 BEICHEN_IMAGE，不在本机构建")
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("init").add_argument("--mode", choices=PROJECTS, default="development")
    for name in ("config", "start", "stop", "migrate", "healthcheck", "smoke-test"):
        sub.add_parser(name)
    sub.add_parser("backup").add_argument("--directory", type=Path, default=ROOT / "backups")
    recover = sub.add_parser("restore")
    recover.add_argument("file", type=Path)
    recover.add_argument("new_database")
    args = parser.parse_args()
    if args.cmd == "init":
        init(args.mode)
        return
    if args.release:
        COMPOSE.extend(["-f", "compose.release.yaml"])
    if args.cmd == "stop":
        dc("stop")
        return
    if args.cmd == "restore":
        restore(args.file, args.new_database)
        return
    s = settings()
    if args.release and args.cmd in ("config", "migrate", "start"):
        check_release(s)
    if args.cmd == "backup":
        backup(s, args.directory)
        return
    if args.cmd in ("config", "start"):
        check_config(s)
    if args.cmd == "config":
        print("Compose 配置检查通过，启用服务", ", ".join(sorted(s)))
    elif args.cmd == "migrate":
        if args.release:
            dc("run", "--rm", "--pull", "always", "migrate")
        else:
            dc("run", "--rm", "--build", "migrate")
    elif args.cmd == "start":
        dc("up", "-d", "--no-build" if args.release else "--build")
        health(s, 240)
    elif args.cmd == "healthcheck":
        health(s, 0)
    elif args.cmd == "smoke-test":
        health(s, 0)
        smoke(s)


if __name__ == "__main__":
    try:
        main()
    except FileExistsError:
        sys.exit("目标文件已存在，未覆盖。请使用已有配置或在独立目录初始化。")
    except FileNotFoundError as exc:
        sys.exit(f"找不到文件或命令 {exc.filename}。请检查 Docker Compose、.env 或备份路径。")
    except subprocess.CalledProcessError as exc:
        sys.exit(f"Docker 命令退出码 {exc.returncode}，请查看上方输出。")
    except error.HTTPError as exc:
        sys.exit(f"服务响应 HTTP {exc.code}，请检查入口、凭据和限流状态。")
    except (OSError, ValueError, RuntimeError, KeyError) as exc:
        sys.exit(f"操作未完成。{exc}")
