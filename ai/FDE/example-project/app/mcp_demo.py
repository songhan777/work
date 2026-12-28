"""使用合成数据走通标准输入输出上的 MCP 调用，不联网。"""

import asyncio
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

from .core import Desk


async def run():
    with TemporaryDirectory() as tmp:
        path = str(Path(tmp) / "demo.db")
        desk = Desk(path)
        desk.setup()
        rid = desk.request("lin", "询问行程单要求", "mcp-01")["id"]
        desk.decide("mei", rid, True)
        params = StdioServerParameters(command=sys.executable, args=["-B", "-m", "app.mcp_server"],
                                       env={"DB_PATH": path, "ACTOR": "lin", "PYTHONUTF8": "1"})
        async with asyncio.timeout(15), stdio_client(params) as (read, write):
            async with ClientSession(read, write) as session:
                await session.initialize()
                result = await session.call_tool("ticket_status", arguments={"request_id": rid})
                if result.isError or not result.structuredContent:
                    raise RuntimeError("工单查询失败")
                print(result.structuredContent)


if __name__ == "__main__":
    asyncio.run(run())
