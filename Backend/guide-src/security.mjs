import securityOps from './security-ops.mjs'
const section=(title,...blocks)=>({title,blocks})
const table=(heads,...rows)=>({type:'table',heads,rows})
const code=(lang,file,text)=>({type:'code',lang,file,text})
const note=(title,text,tone='tip')=>({type:'note',title,text,tone})
const first=section('从公网入口到数据存储，逐层检查',
 '假设买家乙已经登录，客服却收到了“乙看到了甲的订单”的反馈。登录验证只能确认访问者是谁。每次读写还必须确认他能执行这个动作、能操作这条记录、可以得到哪些字段。把同样的判断落实到详情、列表、导出、后台、异步任务和缓存命中路径。参见 [OWASP 授权指南](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)。',
 note('先确认示例覆盖了哪些能力','下载包直接实现下单与本人查单的身份校验、输入约束、按用户隔离、响应字段筛选和回归测试。网关、真实登录、密钥服务、支付、告警通知和审计存储需要按环境接入。下表列出上线前需要完成的工作。'),
 table(['位置与风险','控制措施','验收证据'],
  ['公网入口 · 数据被截取、接口被滥用','[网关](#s11-4) 强制 HTTPS，限制请求大小、总耗时与并发。只信任已配置的代理。对登录和高成本操作按账号、来源和接口分别限速。','从外网验证证书、允许路径和拒绝结果。用隔离环境的配额测试验证 429 与恢复时间，核实应用端口无法绕过网关。'],
  ['身份 · 账号被冒用','[密码登录](#s6-1) 用专用慢哈希和独立盐。后台和高风险变更要求[多因素认证](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html)或重新验证。短期访问令牌与可撤销的刷新会话分开管理。','在停用账号、退出、改密和降权后复验敏感操作。对跨源请求严格列出允许的源。Cookie 自动携带时验证来源与 CSRF 令牌，详见[浏览器边界](#s9-1)。'],
  ['接口 · 看错订单、改变价格','路由默认要求认证。按角色、租户、资源和动作核权。只接收声明字段并限制范围，金额由服务器计算。SQL 值使用参数，动态列名和排序取自固定映射。','[双账号回归](#s18-3)同时查看响应、库存与事件。多租户再补跨租户同角色、后台批量导出、缓存命中和更新的拒绝测试。'],
  ['外部输入 · 伪造通知、访问内部资源','[支付回调](#s6-7)按渠道规范验签，核对商户、订单、币种和金额，事件唯一且只允许合法状态迁移。[上传](#s6-9)限制内容、大小与下载权限。','回调重复投递只生效一次，核对失败不改状态。如需服务器代取文件，优先用已登记的资源 ID，限制目的地和出口网络，禁用自动跳转或每跳重新验证。见 [OWASP SSRF 防护](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)。'],
  ['数据 · 数据库、缓存或备份泄露','数据库与 Redis 使用私网、访问控制和加密传输。拆分迁移与业务账号，限制表和命令权限。敏感详情默认不进入共享缓存。备份加密，恢复权限独立授权。','用权限清单核对允许读写范围。核对缓存分区和失效策略，按[恢复演练](#s7-4)在隔离库还原并对账，记录耗时与丢失窗口。'],
  ['发布 · 凭据和依赖风险','密钥由受控服务按环境注入，访问可审计。限制构建脚本与发布身份的权限，使用锁文件、受信镜像和[依赖检查](#s9-5)。','核对构建产物与日志未带入密钥、真实数据、测试签发脚本或个人配置。验证轮换后每个副本都使用预期版本。']),
 '**哪些入口不受应用守卫保护？** 本例的 Nest 控制器只为两条健康检查免登录。直接注册在 HTTP 适配器上的 `/metrics` 以及后续添加的文档页面和 JSON、YAML 描述文件需单独隔离。公网仅转发已审批的业务路径。就绪与存活探针只允许内部探测，指标可用专用监听端口或受认证的内部代理。禁止公网直连容器、数据库或缓存。',
 '在 Kubernetes 中确认网络插件实际执行 [NetworkPolicy](https://kubernetes.io/docs/concepts/services-networking/network-policies/)。同一端口上的 `/orders` 和 `/metrics` 不能只靠按地址和端口的规则区分。应同时检查公网网关和集群内部可达性，避免其他工作负载绕开代理。'
)
const access=section('查单权限实验 · 乙能看到甲的订单吗？',
 '在下面切换买家和订单。先选甲的订单，换为买家乙，再切换到不存在的订单。比较两次返回。最后选择失效身份和格式错误的编号，看看服务先执行哪一步。',
 {type:'authDemo'},
 {type:'fig',id:'secauth'},
 table(['前提与请求','预期响应','代码中的判断'],
  ['未登录、凭据失效或账号已不存在','401','[全局守卫](#s4-3) 只允许指定算法，验证签名、签发方、受众、过期时间、主体格式及账号存在性。账号查询依赖异常按服务错误处理。'],
  ['有效身份，路径中的编号不是 UUID','400','守卫通过后执行 ParseUUIDPipe。示例假定请求已匹配 GET /orders/:id 且成功到达控制器处理链。'],
  ['编号合法，记录属于别人或不存在','404 · 订单不存在','`where: { id, userId }` 同时筛选。userId 只取已验证的身份，不允许请求体指定。无匹配时返回相同错误消息。'],
  ['编号合法且属于本人','200 · 六个字段','数据库只选择 id、sku、qty、totalCents、status、createdAt。创建和幂等重放的回执另含 idempotencyKey。两类成功响应都不返回 userId。']),
 '**代码在哪？** 查看[控制器和守卫](#s4-3)与[订单服务](#s6-5)的 getMine。这里用 [Nest 全局守卫](https://docs.nestjs.com/security/authentication)保护控制器，用 [Prisma select](https://www.prisma.io/docs/orm/v6/prisma-client/queries/select-fields)明确响应字段。以后给数据库表增加内部备注时，接口不会自动将它带出。更新与删除也要把归属条件写入同一条修改语句，再检查影响行数。',
 '在进入守卫前，订单路径中间件就设置 `Cache-Control: no-store`，同时保护成功和错误响应。身份验证失败时按 [HTTP 401 规范](https://www.rfc-editor.org/rfc/rfc9110.html#section-15.5.2) 返回 `WWW-Authenticate: Bearer`。生产入口还应让所有订单响应（含错误）绕过共享缓存，并检查服务内部缓存。多商户应用还要从已验证的成员关系确定商户范围。管理员查询使用单独的权限和审计，见[角色扩展](#s6-2)。',
 note('账号仍存在，不代表权限仍然有效','实验库只检查账号是否存在。真实系统需检查停用状态和当前成员权限。若要求立即撤销，校验服务端会话或令牌版本，并让所有副本及时获得撤销状态。无法确认高风险操作权限时拒绝办理。','warn')
)
const regression=section('把双账号隔离写进发布测试',
 '先完成[第 3 章](#s3-1)的本机初始化、迁移和 API 启动。另开终端进入 shop-api 根目录。只使用同一套独立实验数据库、端口和实验密钥。脚本会创建两名临时账号和一种库存为 4 的商品，结束时在 finally 中清理本轮数据。清理需要实验账号的额外权限，勿授予线上 API。禁止通过本地隧道连接其他环境。',
 code('bash','终端 · 本机安全回归','npm run test:security'),
 table(['子测试','通过标准'],
  ['身份和输入','无凭据、过期、缺少到期时间、主体格式错误、账号不存在、签发方或受众错误均返回 401。多传用户、总金额或使用非法数量返回 400。库存仍为 4，订单和创建事件都是 0。'],
  ['写入隔离','甲乙共用同一幂等键，各创建一张不同的订单。两人再次提交都拿到各自原单，甲改数量返回 409。'],
  ['读取隔离','用甲、乙、未登录、已过期四种身份分别读取甲单、乙单、不存在及格式错误的编号。在本机 API 验证全部 16 个组合。对比本人订单字段与数据库，要求跨账号和不存在的 404 响应正文完全相同，检查每个响应的缓存头。'],
  ['持久化结果','两张订单均为一件，单价 2500 分，各一条 OrderCreated。最终库存为 2。']),
 '应看到四个子测试全部通过，Node 测试报告还会计入外层测试。任一断言失败，停止发布，按失败步骤检查身份配置、数据库筛选、字段选择与事务。不要把访问令牌、账号详情或原始请求放进报告。[第 12 章 CI](#s12-3) 在冒烟测试后执行相同命令。',
 {type:'lab',file:'scripts/security.test.cjs'}
)

// 让页面和下载包共用同一份告警条件。
const [monitor,incident]=securityOps
const slot=monitor.blocks.findIndex(b=>b.lang==='promql')
if (slot<0) throw Error('缺少下单 401 条件')
const expr=monitor.blocks[slot].text.split('\n').map(l=>'          '+l).join('\n')
const message='下单认证失败比例超过 10%'
const missingMessage='下单 401 计数缺失'
const rule=code('yaml','ops/auth-alert.yml',`groups:
  - name: shop-auth
    rules:
      - alert: ShopOrdersAuthMetricsMissing
        expr: |
          (up{job="shop-api"} == 1)
          unless on (job, instance)
          shop_http_duration_seconds_count{
            job="shop-api",method="POST",route="/orders",status="401"
          }
        for: 2m
        labels: { severity: warning }
        annotations:
          summary: "${missingMessage}"

      - alert: ShopOrdersHigh401
        expr: |
${expr}
        for: 2m
        labels: { severity: warning }
        annotations:
          summary: "${message}"`)
const series=(status,values)=>`      - series: 'shop_http_duration_seconds_count{job="shop-api",method="POST",route="/orders",status="${status}",instance="api-a"}'
        values: '${values}'`
const alert=(time,fires)=>`      - eval_time: ${time}
        alertname: ShopOrdersHigh401
        exp_alerts:${fires?`
          - exp_labels: { job: shop-api, severity: warning }
            exp_annotations:
              summary: "${message}"`:' []'}`
const scenario=(name,n401,n201,checks,interval='1m')=>`  - name: ${name}
    interval: ${interval}
    input_series:
${series(401,n401)}
${series(201,n201)}
    alert_rule_test:
${checks.map(p=>alert(...p)).join('\n')}`
const test=code('yaml','ops/auth-alert.test.yml',`rule_files: [auth-alert.yml]
evaluation_interval: 15s
tests:
${scenario('above-threshold','0+3x8','0+17x8',[['8m',true]])}
${scenario('exact-ten-percent','0+2x8','0+18x8',[['8m',false]])}
${scenario('too-few-orders','0+3x8','0+16x8',[['8m',false]])}
${scenario('pending-then-firing','0+12x12','0+88x12',[['2m',false],['2m15s',true]],'15s')}
  - name: missing-counter-vs-zero
    interval: 15s
    input_series:
      - series: 'up{job="shop-api",instance="api-a"}'
        values: '1+0x32'
      - series: 'up{job="shop-api",instance="api-b"}'
        values: '1+0x32'
      - series: 'up{job="shop-api",instance="api-c"}'
        values: '0+0x32'
${series(401,'0+0x32')}
    alert_rule_test:
      - eval_time: 3m
        alertname: ShopOrdersAuthMetricsMissing
        exp_alerts:
          - exp_labels: { job: shop-api, instance: api-b, severity: warning }
            exp_annotations:
              summary: "${missingMessage}"
${alert('3m',false)}
  - name: recovery-after-burst
    interval: 15s
    input_series:
${series(401,'0+12x12 144+0x28')}
${series(201,'0+88x12 1156+100x28')}
    alert_rule_test:
${alert('3m',true)}
${alert('10m',false)}`)
monitor.blocks[slot]=rule
monitor.blocks.splice(slot+3,0,
 '**先在本机验证。** 下载包已包含规则和[规则单元测试](https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/)。前三组分别模拟 15 / 100、10 / 100 和 15 / 95。第四组从第 15 秒开始满足条件，第 2 分钟仍在等待，第 2 分 15 秒触发。第五组对比零值、计数缺失、抓取失败，仅第二个实例应报计数缺失。最后一组检查异常消退后告警恢复。',
 test,
 code('bash','终端 · 在示例项目根目录校验','promtool check rules examples/ops/auth-alert.yml\npromtool test rules examples/ops/auth-alert.test.yml'),
 '要在第 13 章实验环境启用，复制 auth-alert.yml 到已有的 ops 目录，在 ops/prometheus.yml 将规则列表改为 `rule_files: [shop-alerts.yml, auth-alert.yml]`。运行 `promtool check config ops/prometheus.yml`，通过后重载并核对规则已加载、通知路由和恢复消息。单元测试只计算合成序列，不会通知值班人。')
const release=section('安全上线清单与责任人',
 '每次交付都记录版本、负责人、证据位置和复验时间。按已启用的业务选取检查项。出现越权、有效凭据泄露、交易核对失败或关键权限验证缺失时，先停止发布。以下勾选只保存在当前浏览器，正式记录放在团队审批系统。',
 {type:'check',items:[
  '开发负责人已列出公开、内部、普通用户和管理入口。默认拒绝未授权操作，已复核代理、控制器外的路由和后台任务。',
  '测试负责人已留存双账号回归和交易对账结果。已启用的停用账号、跨租户、导出、缓存和回调路径也有正反例。',
  '平台负责人已验证 TLS、入口配额、探针和监控隔离，核对工作负载的网络与数据库权限，并完成备份恢复演练。',
  '发布负责人已核对锁文件、依赖审计、镜像来源和密钥扫描结果。高风险问题已有修复及复验记录。',
  '安全负责人已演练密钥轮换、撤销与故障回退。所有副本和扩容模板均已验证，回退不会恢复已泄露密钥。',
  '值班人已验证采集缺失、认证异常和错误放行的通知路径。排查证据可追溯，未记录令牌、Cookie、密码或原始支付数据。'
 ]},
 note('下一次变更要重新验证什么','新增业务接口时，同步更新权限矩阵、失败断言和指标。处理事故后，把当时漏掉的检查加入发布流程，并复核[交付清单](#s15-4)。')
)
export default [{id:18,title:'后端安全实战',
 lead:'以一张订单为例，先确认谁可以读写，再用两个账号证明隔离有效。接着验证告警如何触发，以及凭据泄露或用户看到他人订单时，谁来止损、怎样恢复。',
 sections:[first,access,regression,monitor,incident,release]}]
