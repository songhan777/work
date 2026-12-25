# 第 20 章　后端性能优化实战

在包含本目录的 shop-api 文件夹中运行以下命令。使用 Node.js 24.24.0 的内置模块，示例不访问生产数据，无需 npm、Docker 或正在运行的服务。

```sh
node perf/check.mjs
node perf/http-test.mjs
node perf/compute-test.mjs
node perf/sql-test.mjs
node perf/bench.mjs parallel
node perf/bench.mjs
node perf/catalog.mjs
```

每次成功压测会在当前目录写入独立的 `perf-时间戳.json`。运行 `node perf/check.mjs 文件名` 可重新计算分位数与吞吐量。未指定文件时读取随包的 `perf/baseline.json`。校验会检查原始样本、两组轮次、样本数与源文件摘要。独立的三个测试文件另外核对业务预期，包含部分边界与异常。

## 按实验复跑

命令末尾可选一个或多个名称。各模块在 `cases/名称.mjs`，其中 `setup('before')` 和 `setup('after')` 分别提供两版实现。两组使用相同的输入编号和并发数。

| 命令 | 依次对照 |
| --- | --- |
| `node perf/bench.mjs parallel keepalive multiplex` | 独立并行、连接复用、HTTP/2 单连接多路复用 |
| `node perf/bench.mjs projection gzip compress` | 字段白名单、动态压缩、预压缩 |
| `node perf/bench.mjs lookup topk aggregate parse workers` | Map、堆、单遍汇总、解析复用、常驻线程池 |
| `node perf/bench.mjs index cursor batch prepare commit` | 联合索引、深页游标、N+1、语句复用、批量提交 |
| `node perf/bench.mjs cache coalesce stream summary` | 本地缓存、合并请求、分块读取、看板预汇总 |

## 统计与复现

综合实验用独立脚本 `node perf/catalog.mjs`。同一个商品列表端点从 A 到 D 依次加入索引、字段裁剪、响应缓存，4 轮轮换执行顺序。每个版本每轮 512 次，固定并发 8，检查每次返回的 32 张卡片。原始结果见 `catalog.json`，复跑生成新的 `catalog-时间戳.json`。可用相同的 `check.mjs` 脚本和文件名复算。

每版先热身，再用新建的实验状态做 6 轮配对，奇数轮先原版，偶数轮先改版。每组固定并发，完成一次立即取下一次。汇总分位数在六轮合并样本中按向上取整的名次读取，吞吐按总样本数除以总计时秒数。结果、异常或超时未通过时中止，保留上一份基线。

报告的 env 记录测量环境，cases 中的 n 为每轮样本数，concurrency 为并发上限。每个 pairs 条目保留 first 执行顺序、matched 校验数量和两版记录。setupMs 是准备毫秒，ms 是整轮计时毫秒，ns 数组按输入编号保存单次耗时，单位纳秒，stats 保存该轮的计数或峰值。源码摘要忽略 CRLF 与 LF 的差异。

回环地址只绑定 127.0.0.1 的随机端口。parallel、multiplex 的上游等待由定时器产生，HTTP 交互真实执行。commit 在独立临时目录写入 SQLite，stream 和 coalesce 使用临时文件，其余 SQL 为内存库。案例使用合成输入，操作系统、磁盘、时钟、其他进程都会影响结果。真实容量、冷启动、权限、失败与回退路径须另测。每轮只比较同一实验的两版。
