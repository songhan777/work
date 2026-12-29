# 北辰制造知识与工单服务 · V3.0

这是一个独立的单机部署目录。浏览器访问 Nginx，FastAPI 负责认证、引用、会话和审批。PostgreSQL 与 pgvector 保存数据，Redis 提供登录态、限流、缓存和任务唤醒。Worker 负责解析、编码、发布和投递。无用户输入可以直接决定模型端点或审核结论。

## 第一次启动

需要 Docker Engine 或 Docker Desktop（Linux 容器模式）、Compose 插件和 Python 3.12。首次安装需要镜像仓库及 PyPI 或内部镜像。先在此目录执行以下命令。

```sh
python scripts/manage.py init
docker compose config -q
docker compose up -d --build
python scripts/manage.py healthcheck
python scripts/manage.py smoke-test
```

打开 http://127.0.0.1:8080/ ，租户 beichen，账号 admin，初始密码从本机新生成的 .env 的 ADMIN_PASSWORD 读取。生成脚本不会覆盖已有配置。不要把该文件提交、上传或粘贴到聊天窗口。测试环境可在单独副本使用 `python scripts/manage.py init --mode test`，默认入口 18080。日常启停可用 `python scripts/manage.py start` 和 `python scripts/manage.py stop`。

首次开发模式使用 extractive，可以不配置模型先核验业务。上传一个 UTF-8 文本文件，正文为“差旅报销需要发票、行程单和审批单。”。等到 ready，再以同部门成员登录，发问、核对证据、提交申请，切回管理员审核。另一个部门不得获得这条原文。未接外部平台时显示 disabled。

## 启用真实模型

在独立目录用 `python scripts/manage.py init --mode production` 初始化。编辑 .env 后运行 `python scripts/manage.py start`。OpenAI 兼容的 MODEL_BASE_URL 应以 /v1 结束，提供 MODEL_API_KEY、CHAT_MODEL、EMBED_MODEL 及返回向量的实际 EMBED_DIM。独立编码服务设 EMBED_BASE_URL、EMBED_API_KEY。核实模型可访问的网络、出口政策、输入与输出价格和供应商数据留存规则。此类调用可能计费。

若使用本机容器，配置 COMPOSE_PROFILES=ollama、MODEL_PROVIDER=ollama、MODEL_BASE_URL=http://ollama:11434、CHAT_MODEL=qwen2.5:1.5b、EMBED_MODEL=nomic-embed-text 和 EMBED_DIM=768，按以下顺序下载权重并运行。应先核对模型授权、磁盘和中文检索质量。要用内网独立服务，请使用获准的 HTTPS 端点。

```sh
docker compose up -d ollama
docker compose exec ollama ollama pull nomic-embed-text
docker compose exec ollama ollama pull qwen2.5:1.5b
python scripts/manage.py start
```

管理员主动执行模型连接检查。切换编码模型、空间或维度后重新上传文档以建立新索引。默认精确检索。若要用 HNSW，运行 `docker compose run --rm -e EMBED_DIM=768 migrate python -m backend.vector_index`，将 768 换成实测维度，配置 VECTOR_INDEX=hnsw 并重建服务。放量前按部门验证召回差异。

## 验证和运维

```sh
python -m pip install -r requirements-v3.txt
python -B -m unittest discover -s tests_v3 -v
python scripts/manage.py backup
docker compose logs --tail 80 api worker
```

仅在隔离测试环境启用 FDE_TEST_WRITE=1，并向测试进程提供 ADMIN_PASSWORD、API_URL 和 FDE_TEST_URL，后两项取同一本机入口地址，不含 /api。运行 `python -m tests_v3.live` 和 `python -m tests_v3.evaluate`。浏览器测试使用 Playwright 及 Chrome，命令为 `node tests_v3/console.cjs`。测试创建合成数据并可能调用模型，不要指向客户实例。导入和密码重置分别运行 `python -m backend.import_v2 --help` 和 `python -m backend.user_admin --help`，均在受控迁移容器内使用。

此目录不含生产证书、客户账号、API 密钥、模型权重和数据。对外服务需配置 TLS、受限入口、备份保留与告警接收方。下游必须支持 Idempotency-Key 和 JSON receipt，WEBHOOK_URL 与 WEBHOOK_TOKEN 应在验收后再启用。全套技术手册、故障排查和迁移说明随完整资料包提供。
