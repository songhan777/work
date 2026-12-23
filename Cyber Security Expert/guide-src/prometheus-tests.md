# 订单与审计告警复验

这些文件来自《网络安全实战手册》第 4 章与代码示例 11。测试数据均为合成输入。请解压到独立目录，在该目录使用 Prometheus 3.5.1 同版的 promtool。工具可从 [Prometheus 官方下载页](https://prometheus.io/download/) 获取。压缩包不含可执行文件、凭据或业务数据。

## 离线执行

```sh
promtool check rules orders.rules.yml audit.rules.yml
promtool test rules orders.test.yml
promtool test rules audit.test.yml
promtool test rules extra.test.yml
```

每条命令均应显示 SUCCESS 并返回 0。Windows PowerShell 可将已校验的 promtool.exe 放到当前目录，使用 `.\promtool.exe` 替换命令中的 `promtool`。两份规则文件可被测试直接读取，无需接入服务端。不要将测试文件列入生产 rule_files。

| 文件 | 核对内容 |
|---|---|
| orders.rules.yml | 2 条记录规则和 4 条告警。每分钟评估一次。 |
| orders.test.yml | 13 组、30 项断言。覆盖流量和失败率边界、零流量、两类计数器断流与恢复、重置、延迟和 REL-01 回放。 |
| audit.rules.yml | 审计抓取失败、整组失踪两条告警。每 30 秒评估一次。 |
| audit.test.yml | 4 组、14 项断言。覆盖正常、失败、消失、恢复及部分目标移除的盲区。 |
| orders-p95.promql | 经典直方图的 5 分钟 P95 查询，单位为秒。 |
| extra.test.yml | 6 组、34 项断言。用 JSON 表示 YAML 数据。5 组双实例分桶样本各检查一次 P95 与一次延迟告警，另对 24 个回放点逐分钟复核失败占比。 |

## 如何解释结果

- REL-01 中第 0 分钟为 09:55。整分钟采样时，订单告警于 10:06 触发，10:11 恰为 1% 时解除。账本窗口于 10:12 低于阈值。独立观察至 10:23 后才验收。规则进入非活跃状态不等于业务已恢复。
- P95 数值按毫秒精度比对。零观测检验非数值结果。相同慢请求分布在完整桶下约为 1.2 秒，移除 0.8 以上有限桶会显示 0.8 秒。延迟门槛使用桶计数比例，两种情况下均能触发。
- 单元测试只核验指定的告警或表达式。部分用例有意省略无关指标，可能同时产生缺失告警。示例按单一环境、单一逻辑源设计。部署到多实例时必须补充目标清单和逐实例完整性监控。
- 本次另在本机运行 Prometheus，每秒抓取一次合成指标，保留原规则的评估间隔和等待时间。独立通知试验用 Alertmanager 0.28.1 和本机 Webhook 接收结果序列缺失的 firing、resolved 两条消息，核对相同告警指纹。离线命令本身不执行 HTTP 通知。上线前仍须用自己的测试接收器验证路由、值班回执、升级和恢复。

[规则单元测试格式](https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/) · [PromQL 窗口](https://prometheus.io/docs/prometheus/latest/querying/basics/#range-vector-selectors) · [直方图与分位数](https://prometheus.io/docs/prometheus/latest/querying/functions/#histogram_quantile) · [通知配置](https://prometheus.io/docs/alerting/latest/configuration/#webhook_config)
