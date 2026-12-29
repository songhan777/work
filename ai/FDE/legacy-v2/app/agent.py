"""受控的单步 Agent。默认演示只使用模拟工具提议和真实本地数据库。"""

import json
from pathlib import Path
from tempfile import TemporaryDirectory

from .core import Desk, Problem


def tool(name, field, description):
    return {
        "type": "function", "name": name, "description": description, "strict": True,
        "parameters": {
            "type": "object", "properties": {field: {"type": "string"}},
            "required": [field], "additionalProperties": False,
        },
    }


TOOLS = [
    tool("lookup_policy", "question", "在当前用户的授权资料中查一个问题。"),
    tool("propose_ticket", "summary", "用户明确请求人工协助时提出一条待审摘要，不能批准。"),
]


def dispatch(desk, uid, name, arguments, *, confirmed_summary=None, request_key=None):
    """uid、用户确认的摘要和操作键来自可信业务层，不接收模型提供的身份或决定。"""
    if not isinstance(arguments, str) or len(arguments) > 5000:
        raise Problem(422, "工具输入无效")
    try:
        data = json.loads(arguments)
    except (ValueError, RecursionError):
        raise Problem(422, "工具参数不是有效 JSON") from None
    if not isinstance(data, dict):
        raise Problem(422, "需要一个参数对象")
    if name == "lookup_policy" and set(data) == {"question"}:
        # 直接展示引用，不把授权文件回传到外部模型。
        return desk.ask(uid, data["question"])
    if name == "propose_ticket" and set(data) == {"summary"}:
        summary = data["summary"]
        if not isinstance(summary, str) or not 1 <= len(summary.strip()) <= 200:
            raise Problem(422, "摘要无效")
        if not request_key or confirmed_summary != summary:
            return {"status": "confirmation_required", "summary": summary}
        # 用户已确认仍然只写申请。另一名审核员批准后才能产生工单。
        return desk.request(uid, summary, request_key)
    raise Problem(403, "工具或参数不在允许范围内")


def propose_with_model(client, model, message):
    """可选联网步骤。调用者负责费用、输入脱敏和目标模型授权。这里只返回提议。"""
    reply = client.responses.create(
        model=model, input=message, store=False, tools=TOOLS, parallel_tool_calls=False,
        instructions="根据用户原话决定是否使用查询或申请工具。不得推测审批结果。",
    )
    calls = [item for item in reply.output if item.type == "function_call"]
    if reply.status != "completed" or len(calls) != 1:
        return None  # 交由界面要求澄清，不把生成文本当作操作结果。
    return calls[0].name, calls[0].arguments


if __name__ == "__main__":
    with TemporaryDirectory() as tmp:
        desk = Desk(Path(tmp) / "lab.db")
        desk.setup()
        query = '{"question":"差旅报销需要哪些材料？"}'
        print(dispatch(desk, "lin", "lookup_policy", query))
        proposal = '{"summary":"核实行程单能否使用电子版"}'
        print(dispatch(desk, "lin", "propose_ticket", proposal))
        # 合成用户点击确认，提交相同文字和同一操作键。
        result = dispatch(desk, "lin", "propose_ticket", proposal,
                          confirmed_summary="核实行程单能否使用电子版", request_key="ui-01")
        print(result)
        print(desk.decide("mei", result["id"], True))
