"""客户端启动专用 stdio 进程。工单工具只能读，用户身份不属于模型参数。"""

import os

from mcp.server.fastmcp import FastMCP

from .core import Desk


def build(desk: Desk, uid: str):
    server = FastMCP("beichen-readonly")

    @server.tool()
    def ticket_status(request_id: int) -> dict[str, str | int | None]:
        """查询授权范围内最近一百条申请的工单状态。"""
        for row in desk.requests(uid):
            if row["id"] == request_id:
                return {"status": row["status"], "ticket_id": row["ticket_id"]}
        return {"status": "unavailable"}

    return server


if __name__ == "__main__":
    build(Desk(os.environ["DB_PATH"]), os.environ["ACTOR"]).run(transport="stdio")
