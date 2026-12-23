// 澄川科技订单提交监控。规则与测试均为演练数据，不访问在线服务。
const stabilityRules = {
  rules: `# orders.rules.yml
groups:
  - name: orders.submission
    interval: 1m
    rules:
      # 先逐条处理计数器重置，再聚合。剔除近 3 分钟已无样本的序列。
      - record: orders:submissions:increase5m
        expr: |
          sum by (job, result) (
            increase(orders_submissions_total{job="orders",result=~"ok|error"}[5m])
            and
            present_over_time(orders_submissions_total{job="orders",result=~"ok|error"}[3m])
          )

      # 两种结果都可计算、估算提交量足够，才判断失败占比。
      - alert: OrdersSubmitFailureRateHigh
        expr: |
          (
            sum by (job) (orders:submissions:increase5m{job="orders",result="error"})
            / sum by (job) (orders:submissions:increase5m{job="orders"})
            > 0.01
          )
          and (sum by (job) (orders:submissions:increase5m{job="orders"}) >= 100)
          and (count by (job) (orders:submissions:increase5m{job="orders"}) == 2)
        for: 5m
        labels: {severity: warning}
        annotations:
          summary: "订单提交失败占比连续超限"

      # 缺哪个结果就报哪个。计数器不增长仍属于有样本。
      - alert: OrdersResultSeriesMissing
        expr: |
          absent_over_time(orders_submissions_total{job="orders",result="ok"}[3m])
          or
          absent_over_time(orders_submissions_total{job="orders",result="error"}[3m])
        labels: {severity: warning}
        annotations:
          summary: "订单提交结果序列缺失"

      # 经典直方图，单位为秒。只取门槛桶和总数桶。
      - record: orders:duration_bucket:increase5m
        expr: |
          sum by (job, le) (
            increase(orders_submit_duration_seconds_bucket{job="orders",le=~"0[.]8|[+]Inf"}[5m])
            and
            present_over_time(orders_submit_duration_seconds_bucket{job="orders"}[3m])
          )

      # 5 分钟估算量至少 100，800 ms 内完成的比例严格低于 95%。
      - alert: OrdersLatencyHigh
        expr: |
          (
            sum by (job) (orders:duration_bucket:increase5m{job="orders",le="0.8"})
            < 0.95 * sum by (job) (orders:duration_bucket:increase5m{job="orders",le="+Inf"})
          )
          and (sum by (job) (orders:duration_bucket:increase5m{job="orders",le="+Inf"}) >= 100)
        for: 10m
        labels: {severity: warning}
        annotations:
          summary: "订单提交耗时超标"

      - alert: OrdersLatencyBucketMissing
        expr: |
          absent_over_time(orders_submit_duration_seconds_bucket{job="orders",le="0.8"}[3m])
          or
          absent_over_time(orders_submit_duration_seconds_bucket{job="orders",le="+Inf"}[3m])
        labels: {severity: warning}
        annotations:
          summary: "订单耗时关键桶缺失"`,

  tests: `# orders.test.yml
rule_files: [orders.rules.yml]
evaluation_interval: 1m
tests:
  - name: 持续超限后恢复
    interval: 1m
    input_series:
      - series: 'orders_submissions_total{job="orders",result="ok"}'
        values: '0+98x6 688+100x4'
      - series: 'orders_submissions_total{job="orders",result="error"}'
        values: '0+2x6 12x4'
    alert_rule_test:
      - alertname: OrdersSubmitFailureRateHigh
        eval_time: 5m
        exp_alerts: []
      - alertname: OrdersSubmitFailureRateHigh
        eval_time: 6m
        exp_alerts:
          - exp_labels: {job: orders, severity: warning}
            exp_annotations: {summary: "订单提交失败占比连续超限"}
      - alertname: OrdersSubmitFailureRateHigh
        eval_time: 11m
        exp_alerts: []

  - name: 失败占比恰为百分之一
    input_series:
      - series: 'orders_submissions_total{job="orders",result="ok"}'
        values: '0+99x10'
      - series: 'orders_submissions_total{job="orders",result="error"}'
        values: '0+1x10'
    alert_rule_test:
      - alertname: OrdersSubmitFailureRateHigh
        eval_time: 10m
        exp_alerts: []

  - name: 五分钟估算量恰好一百且失败占比百分之五
    input_series:
      - series: 'orders_submissions_total{job="orders",result="ok"}'
        values: '0+19x10'
      - series: 'orders_submissions_total{job="orders",result="error"}'
        values: '0+1x10'
    alert_rule_test:
      - alertname: OrdersSubmitFailureRateHigh
        eval_time: 10m
        exp_alerts:
          - exp_labels: {job: orders, severity: warning}
            exp_annotations: {summary: "订单提交失败占比连续超限"}

  - name: 低流量下失败占比虽高但未达样本量门槛
    input_series:
      - series: 'orders_submissions_total{job="orders",result="ok"}'
        values: '0+2x10'
      - series: 'orders_submissions_total{job="orders",result="error"}'
        values: '0+1x10'
    alert_rule_test:
      - alertname: OrdersSubmitFailureRateHigh
        eval_time: 10m
        exp_alerts: []

  - name: 两个计数器都在采集但没有新提交
    input_series:
      - series: 'orders_submissions_total{job="orders",result="ok"}'
        values: '120x10'
      - series: 'orders_submissions_total{job="orders",result="error"}'
        values: '3x10'
    alert_rule_test:
      - alertname: OrdersSubmitFailureRateHigh
        eval_time: 10m
        exp_alerts: []
      - alertname: OrdersResultSeriesMissing
        eval_time: 10m
        exp_alerts: []

  - name: 成功序列停止上报
    input_series:
      - series: 'orders_submissions_total{job="orders",result="ok"}'
        values: '0+98x6 _x4'
      - series: 'orders_submissions_total{job="orders",result="error"}'
        values: '0+2x10'
    alert_rule_test:
      - alertname: OrdersResultSeriesMissing
        eval_time: 8m
        exp_alerts: []
      - alertname: OrdersResultSeriesMissing
        eval_time: 9m
        exp_alerts:
          - exp_labels: {job: orders, result: ok, severity: warning}
            exp_annotations: {summary: "订单提交结果序列缺失"}
      - alertname: OrdersSubmitFailureRateHigh
        eval_time: 9m
        exp_alerts: []

  - name: 两种结果均无历史样本
    input_series: []
    alert_rule_test:
      - alertname: OrdersResultSeriesMissing
        eval_time: 3m
        exp_alerts:
          - exp_labels: {job: orders, result: ok, severity: warning}
            exp_annotations: {summary: "订单提交结果序列缺失"}
          - exp_labels: {job: orders, result: error, severity: warning}
            exp_annotations: {summary: "订单提交结果序列缺失"}
      - alertname: OrdersSubmitFailureRateHigh
        eval_time: 3m
        exp_alerts: []

  - name: REL-01 分钟采样回放（第零分钟对应 09:55）
    input_series:
      - series: 'orders_submissions_total{job="orders",result="ok"}'
        values: '0+100x5 692+192x7 2236+200x14'
      - series: 'orders_submissions_total{job="orders",result="error"}'
        values: '0x5 8+8x7 64x14'
    alert_rule_test:
      - {alertname: OrdersSubmitFailureRateHigh, eval_time: 10m, exp_alerts: []}
      - alertname: OrdersSubmitFailureRateHigh
        eval_time: 11m
        exp_alerts: &high
          - exp_labels: {job: orders, severity: warning}
            exp_annotations: {summary: "订单提交失败占比连续超限"}
      - {alertname: OrdersSubmitFailureRateHigh, eval_time: 15m, exp_alerts: *high}
      - {alertname: OrdersSubmitFailureRateHigh, eval_time: 16m, exp_alerts: []}
    promql_expr_test:
      - expr: 'ALERTS{alertname="OrdersSubmitFailureRateHigh",alertstate="pending"}'
        eval_time: 6m
        exp_samples:
          - labels: 'ALERTS{alertname="OrdersSubmitFailureRateHigh",alertstate="pending",job="orders",severity="warning"}'
            value: 1
      - expr: 'sum(orders:submissions:increase5m{result="error"}) / sum(orders:submissions:increase5m)'
        eval_time: 16m
        exp_samples: [{labels: '{}', value: 0.01}]

  - name: 计数器重置后保持百分之二的失败占比
    input_series:
      - series: 'orders_submissions_total{job="orders",result="ok"}'
        values: '0+98x6 98+98x5'
      - series: 'orders_submissions_total{job="orders",result="error"}'
        values: '0+2x6 2+2x5'
    alert_rule_test:
      - {alertname: OrdersSubmitFailureRateHigh, eval_time: 8m, exp_alerts: *high}

  - name: 失败计数器中断再恢复
    input_series:
      - series: 'orders_submissions_total{job="orders",result="ok"}'
        values: '0+97x12'
      - series: 'orders_submissions_total{job="orders",result="error"}'
        values: '0+3x6 _x3 30+3x2'
    alert_rule_test:
      - alertname: OrdersResultSeriesMissing
        eval_time: 9m
        exp_alerts:
          - exp_labels: {job: orders, result: error, severity: warning}
            exp_annotations: {summary: "订单提交结果序列缺失"}
      - {alertname: OrdersSubmitFailureRateHigh, eval_time: 9m, exp_alerts: []}
      - {alertname: OrdersResultSeriesMissing, eval_time: 10m, exp_alerts: []}

  - name: 只有九成在八百毫秒内完成，随后恢复
    input_series:
      - series: 'orders_submit_duration_seconds_bucket{job="orders",le="0.8"}'
        values: '0+90x12 1180+100x5'
      - series: 'orders_submit_duration_seconds_bucket{job="orders",le="+Inf"}'
        values: '0+100x18'
    alert_rule_test:
      - {alertname: OrdersLatencyHigh, eval_time: 10m, exp_alerts: []}
      - alertname: OrdersLatencyHigh
        eval_time: 11m
        exp_alerts:
          - exp_labels: {job: orders, severity: warning}
            exp_annotations: {summary: "订单提交耗时超标"}
      - {alertname: OrdersLatencyHigh, eval_time: 16m, exp_alerts: []}
      - {alertname: OrdersLatencyBucketMissing, eval_time: 16m, exp_alerts: []}

  - name: 恰好百分之九十五在八百毫秒内完成
    input_series:
      - series: 'orders_submit_duration_seconds_bucket{job="orders",le="0.8"}'
        values: '0+95x15'
      - series: 'orders_submit_duration_seconds_bucket{job="orders",le="+Inf"}'
        values: '0+100x15'
    alert_rule_test:
      - {alertname: OrdersLatencyHigh, eval_time: 15m, exp_alerts: []}

  - name: 耗时关键桶缺失，不能判作低延迟
    input_series:
      - series: 'orders_submit_duration_seconds_bucket{job="orders",le="+Inf"}'
        values: '0+100x15'
    alert_rule_test:
      - alertname: OrdersLatencyBucketMissing
        eval_time: 15m
        exp_alerts:
          - exp_labels: {job: orders, le: "0.8", severity: warning}
            exp_annotations: {summary: "订单耗时关键桶缺失"}
      - {alertname: OrdersLatencyHigh, eval_time: 15m, exp_alerts: []}`,

  auditTests: `# audit.test.yml
rule_files: [audit.rules.yml]
evaluation_interval: 30s
tests:
  - name: 采集成功
    input_series:
      - series: 'up{job="shop-lab-audit",instance="sink-1"}'
        values: '1x13'
    alert_rule_test:
      - {alertname: AuditCollectorDown, eval_time: 6m, exp_alerts: []}
      - {alertname: AuditJobMissing, eval_time: 6m, exp_alerts: []}

  - name: 抓取连续失败后恢复
    input_series:
      - series: 'up{job="shop-lab-audit",instance="sink-1"}'
        values: '0x12 1'
    alert_rule_test:
      - {alertname: AuditCollectorDown, eval_time: 4m, exp_alerts: []}
      - alertname: AuditCollectorDown
        eval_time: 5m
        exp_alerts: &down
          - exp_labels: {job: shop-lab-audit, instance: sink-1, severity: warning}
            exp_annotations: {summary: "审计目标不可达 sink-1"}
      - {alertname: AuditCollectorDown, eval_time: 6m, exp_alerts: *down}
      - {alertname: AuditJobMissing, eval_time: 6m, exp_alerts: []}
      - {alertname: AuditCollectorDown, eval_time: 6m30s, exp_alerts: []}

  - name: 没有发现任何目标后恢复
    input_series:
      - series: 'up{job="shop-lab-audit",instance="sink-1"}'
        values: '_x13 1'
    alert_rule_test:
      - {alertname: AuditJobMissing, eval_time: 4m, exp_alerts: []}
      - alertname: AuditJobMissing
        eval_time: 5m
        exp_alerts: &missing
          - exp_labels: {job: shop-lab-audit, severity: critical}
            exp_annotations: {summary: "未发现审计采集作业的任何目标"}
      - {alertname: AuditJobMissing, eval_time: 6m, exp_alerts: *missing}
      - {alertname: AuditCollectorDown, eval_time: 6m, exp_alerts: []}
      - {alertname: AuditJobMissing, eval_time: 6m30s, exp_alerts: []}

  - name: 一个目标被移除，另一个仍在
    input_series:
      - series: 'up{job="shop-lab-audit",instance="sink-1"}'
        values: '1 stale _x12'
      - series: 'up{job="shop-lab-audit",instance="sink-2"}'
        values: '1x13'
    alert_rule_test:
      - {alertname: AuditCollectorDown, eval_time: 6m, exp_alerts: []}
      - {alertname: AuditJobMissing, eval_time: 6m, exp_alerts: []}`,

  usage: [
    '将 orders.rules.yml 和 orders.test.yml 保存到同一隔离目录，在该目录用与 Prometheus 同版本的 promtool 依次执行 promtool check rules orders.rules.yml 和 promtool test rules orders.test.yml。预期识别 6 条规则，13 组测试全部通过，两条命令退出码均为 0。',
    '假设一个模拟订单源每分钟上报。服务启动时就暴露 ok 和 error 两条累计计数器，初值为 0。每个幂等键按约定时限内的体验结果计一次，超时记 error，迟到成功单独对账，不再加 ok。耗时直方图也按此口径观测一次。另监测未决订单的数量、金额与最长等待时间。',
    '同组先计算近 5 分钟估算增量，再每分钟判断。提交量至少 100 且失败占比严格大于 1%，连续成立 5 分钟才触发。首个测试第 1 分钟首次满足，第 5 分钟仍在等待，第 6 分钟触发。第 11 分钟复查已解除。月度验收应从去重后的业务账本复算。',
    '近 5 分钟估算至少 100 笔时，若 800 毫秒内完成的占比连续 10 分钟低于 95%，触发延迟告警。任一结果或关键耗时桶近 3 分钟无样本就单独告警。冷启动无历史时可在首次评估即触发。数据缺失时业务告警消失也不能据此宣告恢复。零流量无成功率可算，低流量未到门槛时改看预期流量、入口请求与独立合成交易。',
    '示例仅监测单环境、单一逻辑数据源。按 job 聚合会掩盖局部断流。多实例要按环境、区域隔离并逐实例核对目标清单、最近抓取与桶完整性。数据不全时标为未知，切换到独立探针和人工核账。上线前验证测试接收器的触发与恢复消息，误报或采集异常时回退到旧规则并复核通知。'
  ],
  sources: [
    ['PromQL · 区间取样边界','https://prometheus.io/docs/prometheus/latest/querying/basics/#range-vector-selectors'],
    ['Prometheus · 记录规则与组内顺序','https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/'],
    ['Prometheus · 告警与等待时间','https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/'],
    ['PromQL · 增量与时序缺失函数','https://prometheus.io/docs/prometheus/latest/querying/functions/'],
    ['Alertmanager · Webhook 与恢复消息','https://prometheus.io/docs/alerting/latest/configuration/#webhook_config'],
    ['promtool · 规则单元测试格式','https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/']
  ]
};
