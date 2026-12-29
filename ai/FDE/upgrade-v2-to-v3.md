# 从 V2.0 升级到 V3.0

## 先确定迁移边界

V2 的 33 个演示文件保存在 `legacy-v2/`，仍可运行标准库练习。V3 使用 `example-project/`、另一套凭据与新的 PostgreSQL 数据卷。V2 的 SQLite 库不挂载到 API 或 Worker。事先记录来源、租户、行数、升级窗口和恢复负责人。在隔离的新库演练后才允许切换。

| V2 数据 | V3 去向 | 注意事项 |
|---|---|---|
| users | users | employee 映射为 member，reviewer 保留。短于三字符的账号加前缀 v2_，bo 变为 v2_bo。重名将阻止导入，导入账号一律停用 |
| documents 与 chunks | 每个标题的最新版本重新建队列 | 不迁移旧向量。按原分段次序重建材料，原文件另存。旧版本留在受控快照 |
| requests、tickets、outbox | requests 与 outbox | 已批准申请标记 legacy，不重发。审计动作保留旧申请号，目标 ID 是新编号。未送达的历史事件交给运维逐笔核对 |
| 旧会话、反馈、事件 | 受控归档 | V2 没有保存完整问题和生成文本，不能还原成 V3 会话。历史反馈及事件在旧备份留存，不插入新业务表 |

## 受控迁移

先停止旧服务写入。确认旧库路径存在且通过权限审批，在存放旧库的目录中做 SQLite 一致性备份。自行确认目标快照文件名尚未使用。用 SQLite 备份接口保留已提交的 WAL 内容。

```python
import sqlite3
from pathlib import Path
from contextlib import closing

source = Path("beichen.db").resolve(strict=True)
target = Path("v2-snapshot.db")
if target.exists():
    raise FileExistsError(target)
with closing(sqlite3.connect(source.as_uri()+"?mode=ro", uri=True)) as old:
    with closing(sqlite3.connect(target)) as new:
        old.backup(new)
        assert new.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
```

在空白 V3 环境初始化配置，先执行 `python scripts/manage.py migrate`。核对目标库只含初始管理员，不存在业务文档与工单。将快照存入受控路径并让容器 UID 10001 临时拥有只读权限。下列命令假设快照放在 `example-project` 的上级目录。使用正式镜像时对所有命令同时加入发布覆盖文件。

```sh
docker compose run --rm -v ../v2-snapshot.db:/imports/v2.db:ro migrate python -m backend.import_v2 /imports/v2.db
docker compose run --rm -v ../v2-snapshot.db:/imports/v2.db:ro migrate python -m backend.import_v2 /imports/v2.db --apply
docker compose up -d --build
docker compose run --rm migrate python -m backend.user_admin lin --enable
```

第一条命令只检查源库。第二条执行单租户事务，通过环境中的 ADMIN_TENANT 选择目标租户，也可使用 `--tenant` 指定。若同一库已有导入记录，重复提交将失败。核实身份后，最后一条命令在受控终端交互设置密码并启用账号。仅重置密码时省略 `--enable`。使用与登录用户匹配的租户标识。

## 切换与回退

1. 在工作台核对最新文档、状态与片段数。对两个部门分别运行授权问题和无权问题，确认旧工单没有发向外部平台。
2. 清点接收端已落账而发送端没有回执的事件。在发件箱写入真实下游之前确认幂等契约，并让业务方签收差异。
3. 旧服务保持只读，记录切换时间。若发生误授权、引用错误或重复送达，先停止受影响的写入与消费者，再保留两侧数据，撤回新入口的流量。
4. 已有 V3 写入时不能通过覆盖数据库直接回到 V2。先导出差异、核对工单和账号、完成补录或补偿。回退由业务及数据库负责人共同确认。切换后按数据政策清理受控快照。
