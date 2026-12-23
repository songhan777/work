# 工程实践指南

五份中文指南从一次网页请求讲到订单服务上线。想了解网络原理，可以先看 NetLab。想解决开发或运维问题，可以按岗位直接查阅其余四份手册。

## 选择手册

下载任一 HTML 文件，用浏览器打开即可离线阅读，无需安装依赖或启动服务。请启用 JavaScript 以使用交互功能。按 `Ctrl+K`（macOS 用 `⌘+K`）可在当前手册中搜索。

| 手册（HTML） | 主要内容 | 推荐搜索 |
| --- | --- | --- |
| [NetLab · 计算机网络知识全景指南](./network/NetLab.html) | DNS、TCP、TLS、HTTP、网络编程与故障排查 | 三次握手 |
| [前端工程实战指南](./Frontend%20Developer/index.html) | 订单工作台、接口联调、安全验收、2D 与 3D 图形、浏览器兼容性 | 动手复现按钮消失 |
| [Node.js 后端生产指南](./Backend/nodejs-production-guide.html) | 请求处理、数据库事务、库存并发、查单权限与故障排查 | 最后一件库存的并发推演 |
| [DevOps 生产环境技术架构与实践指南](./DevOps/DevOps-Production-Guide.html) | 环境管理、CI/CD、Kubernetes、监控与回滚 | 验证新版本与自动回滚 |
| [网络安全实战手册](./Cyber%20Security%20Expert/network-security-expert-guide.html) | 安全架构、日常运营、告警验证与事件处置 | 监控断流，仪表盘突然归零 |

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

## 本地实验

### 运行一个 HTTP 服务

在仓库根目录用 Python 3.10 或更高版本运行 `python network/examples/http_server.py`。访问 [本机 API](http://127.0.0.1:9126/api)，应看到 `{"message":"hello","lesson":3}`。

如果已安装 Node.js 18 或更高版本，另开终端在仓库根目录运行 `node network/examples/fetch.js`。预期先输出 `200 hello`，再输出 `/missing HTTP 404`。第二次请求故意访问不存在的路径。实验结束后，在服务端终端按 `Ctrl+C` 停止服务。

也可以单独下载 [NetLab.zip](./network/NetLab.zip)，在解压目录中按 [NetLab 使用说明](./network/README.md)运行示例。此时命令中的路径从 `examples/` 开始。

### 验证订单并发与查单权限

准备 Node.js 24、npm 和带 Compose v2 的 Docker。解压 [shop-api.zip](./Backend/shop-api.zip)，按[实验说明](./Backend/guide-src/shop-api/README.md)初始化独立的本地数据库并启动 API。

另开终端进入解压后的 `shop-api` 目录，确认服务就绪后依次运行以下命令。

| 命令 | 验证内容 |
| --- | --- |
| `npm test` | 用相同的幂等键和参数重复下单，返回同一笔订单。 |
| `npm run race` | 两个请求争抢最后一件库存，一个返回 `201`，另一个返回 `409`。最终只有一笔订单，库存为零。 |
| `npm run test:security` | 检查 4 种身份与 4 类订单的 16 种组合。买家查询自己的订单返回 `200`，查询他人订单或不存在的订单均返回 `404`。 |

前两项会保留测试数据，权限测试会清理本轮记录。只想观察权限判断时，可直接打开后端手册第 18 章的「查单权限实验」。

压缩包还包含扩展实验、部署示例和 6 份故障排查单。各项测试的环境和结果见[后端检查记录](./Backend/检查记录.md)。

### 离线验证订单与审计告警

解压 [prometheus-validation.zip](./Cyber%20Security%20Expert/prometheus-validation.zip)，按[复验说明](./Cyber%20Security%20Expert/guide-src/prometheus-tests.md)使用 Prometheus 3.5.1 配套的 `promtool` 运行规则测试。测试使用合成数据，无需连接 Prometheus 服务。每条命令都应显示 `SUCCESS`。
