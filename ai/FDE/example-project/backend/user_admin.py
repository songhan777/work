"""在受控终端重置用户凭证。新密码从终端读取，自动撤销旧登录。"""

import argparse
import os
from getpass import getpass

from psycopg import connect

from .db import audit, hasher, options


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("username")
    p.add_argument("--tenant", default=os.getenv("ADMIN_TENANT", "beichen"))
    p.add_argument("--enable", action="store_true")
    args = p.parse_args()
    value = getpass("新密码（12～128 位） ")
    if not 12 <= len(value) <= 128 or not value.strip() or getpass("再次输入 ") != value:
        raise ValueError("密码无效或不一致")
    with connect(**options()) as c:
        row = c.execute(
            """UPDATE users SET password_hash=%s,epoch=epoch+1,active=(active OR %s)
            WHERE username=%s AND tenant_id=%s RETURNING id,tenant_id,department_id""",
            (hasher.hash(value), args.enable, args.username, args.tenant),
        ).fetchone()
        if row is None:
            raise ValueError("账号不存在")
        audit(
            c, dict(row, username="ops-cli"), "reset_enable" if args.enable else "reset_password", row["id"]
        )
    print("凭证已更新，旧登录已失效")


if __name__ == "__main__":
    main()
