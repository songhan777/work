# FastAPI 服务与接口契约

## 一次请求经过的四层检查

从浏览器到 Nginx，再到 `backend/api.py`。入口只接受同源请求。API 生成随机的 `X-Trace-Id`，按路由模板记录状态码和响应头耗时。模型生成完整耗时应由客户端记录。`/api/ready` 同时读取数据库并向 Redis 发送 PING，单独一个 200 无法证明消费者、模型或回执服务可用。

`backend/auth.py` 用 Argon2id 验证密码，每次登录创建独立 JWT 和 Redis 登录记录。JWT 指定 issuer、audience、有效期、主体、epoch 和 jti。`current` 会重新读取用户是否启用、角色及部门，并验证 epoch。Redis 重启后旧票据需要重新签发。角色变化应同步递增 epoch。`backend/business.py` 再核对申请人和审核人是否独立。

业务资源的作用域来自服务端用户记录。普通成员只能查看自己的工单，审核员能查看本部门的申请。管理员能维护本租户的账号、查租户审计记录，问答和文档仍受所属部门限制。访问其他人的会话返回 404。

## HTTP 接口表

路径均相对于 `/api`。登录与健康探针无需令牌。其余业务请求使用 `Authorization: Bearer <token>`。访问运行实例的 `/api/openapi.json` 可查请求类型。SSE 事件含义以本节为准。禁止把真实令牌写入控制台日志。

| 方法与路径 | 输入或角色 | 成功时的结果 |
|---|---|---|
| GET /health、GET /ready | 匿名 | 存活、存储与缓存就绪，成功返回 status=ok |
| POST /auth/login | tenant_id、username、password | token、user，有效期一小时 |
| POST /auth/logout、GET /me | 登录态 | 注销当前令牌、查看当前主体 |
| GET /users、POST /users | 管理员。新增需 username、password、department_id、role | 列出最多 500 人或返回新用户，role 为 member、reviewer、admin |
| PATCH /users/{id} | 管理员，active 布尔值 | 启停用户并使既有登录失效，不可操作本人 |
| GET /documents | 所有角色 | 本部门最新 500 条各版本元数据 |
| POST /documents | 审核员或管理员，multipart 的 title、file | 202 与 id、version、status。排队成功，再查状态 |
| DELETE /documents/{id} | 审核员或管理员 | 撤下该版本，旧版不会自动恢复 |
| POST /chat | question 最多 1000 字符，可传整数 session_id | 流式增量与完成事件 |
| GET /sessions、GET /sessions/{id} | 本人 | 最近 100 个会话或该会话最近 100 轮 |
| POST /feedback | turn_id、helpful | 本人最新反馈覆盖原值 |
| GET /requests、POST /requests | 申请文本 summary、幂等标识 key | 列表或申请号。相同账号同一键重试复用决定，不同摘要返回 409 |
| POST /requests/{id}/approve、POST /requests/{id}/reject | 同部门另一名审核员或管理员 | 锁定终态。重复同意可重放，改判返回 409 |
| GET /stats | 已登录 | 部门文档、咨询、反馈、待办、Token 与费用 |
| GET /audit | 管理员 | 最近 200 条业务记录及可用的请求标识 |
| POST /models/probe | 管理员 | 对配置做合成调用，检查 ok 与 detail。真实服务可能计费 |

## 可复制的最小客户端

进入 example-project，安装 requirements-v3.txt 后运行。在本地测试实例先通过工作台发布一份差旅制度，并等待 ready。下列代码从终端交互读取密码，只打印最终回答与引用标题。生产必须使用经过验证的 HTTPS 网关并按用途授权。

```python
from getpass import getpass
import json
import httpx

with httpx.Client(base_url="http://127.0.0.1:8080/api/", timeout=120, trust_env=False) as client:
    login = client.post("auth/login", json={
        "tenant_id": "beichen", "username": "admin", "password": getpass()
    })
    login.raise_for_status()
    client.headers["Authorization"] = "Bearer " + login.json()["token"]
    try:
        completed = False
        with client.stream("POST", "chat", json={"question": "差旅报销需要哪些材料？"}) as response:
            response.raise_for_status()
            for line in response.iter_lines():
                if not line.startswith("data:"):
                    continue
                event = json.loads(line[5:])
                if "error" in event:
                    raise RuntimeError(event["error"])
                if event.get("done"):
                    print(event["answer"], [s["title"] for s in event["sources"]])
                    completed = True
        if not completed:
            raise RuntimeError("缺少完成事件，本轮内容作废")
    finally:
        client.post("auth/logout").raise_for_status()
```

## 错误处理与演练

`delta` 是临时文本。服务端验证登录、来源和版本后提交轮次，`done=true` 携带最终 answer、sources、turn_id、session_id、mode、model、input_tokens、output_tokens。出现 error 或连接提前结束须清空未确认文本。已流向浏览器的片段无法远程收回，敏感数据应在授权阶段阻断，并根据客户策略关闭增量展示。

`mode=source_review` 表示模型没有标注来源，或只返回数字、编号、符号。此时 `done.answer` 和历史记录改用已授权的原文摘录，保留真实模型和用量。客户端必须用最终答复替换草稿，避免把累计的 `delta` 当成结论。

400 系列优先核对身份、文件类型、长度和字段。401 重新登录，403 复查权限，404 复核对象归属，409 重新读取状态，413 缩小文件，415 换格式，422 对照字段，429 等待窗口结束。503 先查依赖。不得在已有部分回答后盲目重放付费请求。训练时用两名账号交叉读取会话，再用同一 key 和不同摘要提交，确认分别返回 404 和 409。

参考 [FastAPI 身份认证](https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/) 和 [Psycopg 连接池](https://www.psycopg.org/psycopg3/docs/advanced/pool.html)。
