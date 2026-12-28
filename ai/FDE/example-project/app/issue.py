"""本机签发实验令牌。禁止把签发能力开放为 Web 接口。"""

import argparse
import os
import time

import jwt

ISSUER = "beichen-lab"
AUDIENCE = "beichen-api"


def secret():
    key = os.environ.get("JWT_SECRET", "").encode("utf-8")
    if len(key) < 32:
        raise RuntimeError("请在环境变量 JWT_SECRET 中设置至少 32 字节的随机密钥")
    return key


def issue(uid):
    now = int(time.time())
    return jwt.encode({"sub": uid, "iat": now, "exp": now + 900,
                       "iss": ISSUER, "aud": AUDIENCE}, secret(), algorithm="HS256")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("user", choices=["lin", "mei", "bo"])
    print(issue(parser.parse_args().user))
