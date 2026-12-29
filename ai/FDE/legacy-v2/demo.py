"""一次可重复的完整演练。临时库会自动清理。"""

import json
from pathlib import Path
from tempfile import TemporaryDirectory

from app.core import Desk


def show(label, result):
    print(label, json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    with TemporaryDirectory() as folder:
        desk = Desk(Path(folder) / "demo.db")
        desk.setup()
        question = "差旅报销需要哪些材料？"
        first = desk.ask("lin", question)
        show("财务", first)
        show("追问", desk.ask("lin", "那返程后何时提交？", first["session_id"]))
        show("销售", desk.ask("bo", question))
        show("反馈", desk.feedback("lin", first["turn_id"], True))
        draft = desk.request("lin", "核实电子行程单是否可用", "case-01")
        show("待审", draft)
        show("审批", desk.decide("mei", draft["id"], True))
        show("部门统计", desk.metrics("mei"))
