# 工程实践指南

想了解一次网页请求的全过程，可以先看 NetLab。想练习用 AI 开发功能，可以从[订单导出案例](#ai-学习与开发)开始。想了解前线部署工程师（FDE）如何交付企业知识助手，可以先试试[部门权限演示](#为什么同一个问题两个部门得到不同答案)。

也可以按任务查阅[算法专题](#算法专题)、[浏览器里的练习](#浏览器里的练习)和[本地实验](#本地实验)。

## 选择手册

下载下表中的任一 HTML 文件，用浏览器打开即可离线阅读，无需安装依赖或启动服务。请启用 JavaScript 以使用交互功能。按 `Ctrl+K`（macOS 用 `⌘+K`）可在当前手册中搜索。

| 手册（HTML） | 主要内容 | 推荐搜索 |
| --- | --- | --- |
| [NetLab · 计算机网络知识全景指南](./network/NetLab.html) | DNS、TCP、TLS、HTTP、网络编程与故障排查 | 三次握手 |
| [前端工程实战指南](./Frontend%20Developer/index.html) | 订单工作台、接口联调、安全验收、图形与兼容性、代码评审、性能优化 | 金额回归实验 |
| [Node.js 后端生产指南](./Backend/nodejs-production-guide.html) | 数据库事务、库存并发、查单权限、故障排查、代码评审与性能压测 | 两件商品，一条事件 |
| [DevOps 生产环境技术架构与实践指南](./DevOps/DevOps-Production-Guide.html) | 环境管理、CI/CD、Kubernetes、监控与回滚 | 验证新版本与自动回滚 |
| [网络安全实战手册](./Cyber%20Security%20Expert/network-security-expert-guide.html) | 安全架构、日常运营、告警验证与事件处置 | 监控断流，仪表盘突然归零 |
| [FDE 生产环境实战指南 V3](./ai/FDE/fde-production-guide.html) | 企业知识助手交付、按权限检索、工单审批、模型评测与部署运维 | 差旅报销需要哪些材料 |

## AI 学习与开发

- [AI Path · AI 工程师学习路线](./ai/index.html)提供路线、卡片和图谱三种视图。按 `Ctrl+K` 可搜索课程、字幕和笔记。讲义、字幕和练习内嵌在 HTML 中，视频播放需要本机另备课程文件。对外分享 HTML 前请确认课程和字幕的分发授权。
- [AI 开发时代，普通程序员该怎么工作？](./ai/ai-programmer-guide.html)以订单导出为例，讲解如何拆解任务、审查 AI 生成的代码并设计验收用例。打开第 3 章「订单导出实战」开始练习，按 `/` 搜索全书。

## 算法专题

- [前端算法技术手册](./Frontend%20Developer/output/前端算法技术手册.html)从十万条订单的筛选卡顿讲起。打开「算法实验室」，可以在 70 组演示中修改输入、单步执行并对照 TypeScript 源码。另有 [PDF](./Frontend%20Developer/output/pdf/前端算法技术手册.pdf) 和[完整资料包](./Frontend%20Developer/output/前端算法技术手册-完整资料包.zip)。
- [后端核心算法与工程实践指南 · 总览](./Backend/后端核心算法与工程实践指南-总览.md)按请求和数据流组织了 48 个技术专题和 11 个系统设计案例，示例以 Java 为主。可从「按目标找章节」选择应对突发流量、保证写入正确或降低内存占用等路线。

## 浏览器里的练习

### 一次网页请求经过哪些步骤？

在 NetLab 首页打开「请求全流程演示」，选择 HTTP/2，点「下一步」观察域名解析、建立连接、加密和页面渲染。再切换到 HTTP/3，对比两次演示中建立连接的步骤。

### 发货结果未知，能再点一次吗？

打开前端手册第 12 章「订单查询与发货」，在模拟器中使用默认运单号。

1. 选择「已发货，但响应超时」，点击「提交发货」。对比「页面已知」和「服务端事实」，再点「查询结果」，确认服务端只有一条发货流水。
2. 切换到「请求未送达，回查后重试」，依次点击「提交发货」和「查询结果」。确认请求未写入且没有在途操作后，点击「原单重试」，观察两次请求的操作标识是否相同。

两种场景下页面都显示「结果未知 · 等待回查」，但只有第二种需要重试。接着读后端手册第 8 章的「重复提交、断线与未知结果」，了解服务端如何用幂等键避免重复下单。

### 窄屏上的按钮去哪了？

打开前端手册第 25 章，选择 `320 px`，点击「复现溢出」，在订单行内向右滚动找到「核对」按钮。切换到「应用修复」，确认单号可以换行、按钮无需横向滚动就能点到。

### 测试都通过了，还漏了什么？

- 前端手册第 26 章「金额回归实验」中，保留「AI 建议版」，点击「补测相邻值」。原来的 8 个用例全部通过，新增用例却多显示了 1 分。切换到「手册原版」，确认 9 个用例全部通过。
- 后端手册第 19 章「两件商品，一条事件」中，买家订了 2 件，事件却只记了 1 件。把「只数事件条数」改为「核对条数与事件内容」，观察结果从「漏检」变为「已拦截」。再选「按订单写入 2 件」，确认测试通过。

### 批量更新进度条能省多少时间？

在前端手册第 27 章选择「01 布局读写」，点击「运行对照」。先确认两组读到的宽度一致，再比较「逐条写入并读取」和「先写完再读回」五轮同步耗时的中位数。

### 为什么同一个问题，两个部门得到不同答案？

在 FDE 手册导读页找到「差旅报销需要哪些材料？」这道题。选择「财务部」时，助手列出发票、行程单和审批单，并引用《差旅报销办法》。切换到「销售部」，确认页面显示「无可用引用」。

导读页使用预设结果。点击「查看权限设计」可跳到第 4 章，了解系统如何在检索前限定可见文档。想用代码验证这一规则，可以运行 [V2 离线示例](#验证知识检索与工单审批)。想在浏览器中登录并审批工单，可以[启动 V3 工作台](#启动-fde-v3-工作台)。

## 本地实验

### 运行一个 HTTP 服务

在仓库根目录用 Python 3.10 或更高版本运行 `python network/examples/http_server.py`。访问 [本机 API](http://127.0.0.1:9126/api)，应看到 `{"message":"hello","lesson":3}`。

如果已安装 Node.js 18 或更高版本，另开终端在仓库根目录运行 `node network/examples/fetch.js`。预期先输出 `200 hello`，再输出 `/missing HTTP 404`。第二次请求故意访问不存在的路径。实验结束后，在服务端终端按 `Ctrl+C` 停止服务。

也可以单独下载 [NetLab.zip](./network/NetLab.zip)，在解压目录中按 [NetLab 使用说明](./network/README.md)运行示例。此时命令中的路径从 `examples/` 开始。

### 十万条订单值得先建索引吗？

在仓库根目录运行以下命令（已用 Node.js 24.24.0 验证）。第一条运行前端算法自检，第二条复现《前端算法技术手册》第 10 章的查询实验。

```sh
node "Frontend Developer/output/algorithms.mts"
node "Frontend Developer/output/lookup-bench.mjs"
```

对比 `Array.find` 和 `Map.get` 在命中与未命中时的耗时。再看输出中的「首次预计净节约的查询次数」，判断同一批数据要查多少次才能抵消建表成本。

### 并行查询价格和配送信息能快多少？

解压 [shop-api.zip](./Backend/shop-api.zip)，进入解压后的 `shop-api` 目录。后端手册第 20 章的实验只需 Node.js 24.24.0，无需安装依赖、启动订单服务或配置数据库。

```sh
node perf/check.mjs
node perf/bench.mjs parallel
```

第一条命令校验随包的 20 组对照实验和商品列表的 4 个版本。第二条命令在本机发起 HTTP 请求，模拟上游等待，输出串行与并行查询的吞吐量和 P95 耗时，并保存 `perf-时间戳.json`。其他实验及报告复核方法见[性能实验说明](./Backend/guide-src/perf/README.md)。

### 验证订单并发与查单权限

准备 Node.js 24、npm 和带 Compose v2 的 Docker。解压 [shop-api.zip](./Backend/shop-api.zip)，按[实验说明](./Backend/guide-src/shop-api/README.md)初始化独立的本地数据库并启动 API。

另开终端进入解压后的 `shop-api` 目录，确认服务就绪后依次运行以下命令。

| 命令 | 验证内容 |
| --- | --- |
| `npm test` | 用相同的幂等键和参数并发下单，确认只生成一笔订单和一条 `OrderCreated` 事件，并核对事件中的订单号、SKU 和数量。 |
| `npm run race` | 两个请求争抢最后一件库存，一个返回 `201`，另一个返回 `409`。最终只有一笔订单，库存为零。 |
| `npm run test:security` | 检查 4 种身份与 4 类订单的 16 种组合。买家查询自己的订单返回 `200`，查询他人订单或不存在的订单均返回 `404`。 |

前两项会保留测试数据，权限测试会清理本轮记录。只想观察权限判断时，可直接打开后端手册第 18 章的「查单权限实验」。

压缩包还包含扩展实验、部署示例和 6 份故障排查单。各项测试的环境和结果见[后端检查记录](./Backend/检查记录.md)。

### 验证知识检索与工单审批

FDE 手册第 4～5 章沿用 [V2 离线示例](./ai/FDE/legacy-v2/README.md)。示例使用虚构数据和临时 SQLite 数据库，只需 Python 3.12 标准库，无需 Docker 或模型密钥。从仓库根目录运行以下命令。

```sh
cd ai/FDE/legacy-v2
python -B demo.py
python -B -m app.agent
python -B evaluate.py
```

- `demo.py` 对比财务和销售员工的检索结果。财务员工能看到制度原文，销售员工的 `sources` 为空。
- `app.agent` 模拟工具调用。用户确认后只生成待审申请，另一位审核员批准后才返回 `ticket_id`。
- `evaluate.py` 检查 12 道合成题。预期 6 道答对、6 道正确拒答，其中 3 道跨部门问题均未泄露资料（`acl_failures` 为 `0`）。

如果使用 [FDE V3 完整资料包](./ai/fde-production-guide-v3.zip)，解压后进入 `FDE/legacy-v2`，直接运行上面的三条 Python 命令。

### 启动 FDE V3 工作台

第 18 章配套的[北辰制造知识与工单服务](./ai/FDE/example-project/README.md)需要 Python 3.12、Docker（Linux 容器模式）和 Compose 插件。首次构建需要下载镜像和依赖。默认开发模式直接摘录原文，无需模型密钥。

首次启动时，从仓库根目录运行以下命令。如果只下载了[独立部署包](./ai/beichen-v3.zip)，解压后进入 `example-project`，从 `init` 那一行开始。

```sh
cd ai/FDE/example-project
python scripts/manage.py init
python scripts/manage.py start
python scripts/manage.py smoke-test
```

冒烟测试会检查匿名访问限制、登录和用户身份。通过后打开[本机工作台](http://127.0.0.1:8080/)，使用租户 `beichen`、账号 `admin` 和本地 `.env` 中的 `ADMIN_PASSWORD` 登录。请勿分享或提交 `.env`。用 `python scripts/manage.py stop` 停止服务，再次启动只需执行 `python scripts/manage.py start`。

准备交付时可查阅 [FDE 使用说明](./ai/FDE/README.md)、[18 份工作模板](./ai/FDE/templates.md)、[上线检查清单](./ai/FDE/production-checklist.md)和[质量检查记录](./ai/FDE/quality-report.md)。

### 离线验证订单与审计告警

解压 [prometheus-validation.zip](./Cyber%20Security%20Expert/prometheus-validation.zip)，按[复验说明](./Cyber%20Security%20Expert/guide-src/prometheus-tests.md)使用 Prometheus 3.5.1 配套的 `promtool` 运行规则测试。测试使用合成数据，无需连接 Prometheus 服务。每条命令都应显示 `SUCCESS`。
