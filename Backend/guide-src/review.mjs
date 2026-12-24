import * as assets from './review-assets.mjs'

const section=(title,...blocks)=>({title,blocks})
const table=(heads,...rows)=>({type:'table',heads,rows})
const code=(lang,file,text)=>({type:'code',lang,file,text})
const note=(title,text,tone='tip')=>({type:'note',title,text,tone})
const steps=(...items)=>({type:'list',ordered:true,items})

const exercise=section('评审实验 · 两件商品，一条事件',
 '假设有人整理[下单服务](#s6-5)的事件构造逻辑。买家订两件茶，订单总额 5 000 分，库存从 3 变为 1。订单表里有一行，发件箱里也有一行。你会批准下面这次改动吗？',
 code('diff','orders.service.ts · 事件写入',`- payload: { orderId: order.id, sku, qty }
+ payload: { orderId: order.id, sku, qty: 1 }`),
 {type:'reviewDemo'},
 '**为什么旧测试会漏掉？** 原冒烟测试用同一幂等键并发提交两次购买两件商品的请求。它核对了订单金额和库存，但对事件只检查条数。把事件内的数量固定为 1，不会改变这些结果。权限回归和库存竞争用的又都是一件。这里写的是待支付订单的创建事件，示例没有发货进程。如果下游保留了错误数量，后续即使满足支付和履约条件，也可能少发一件。',
 '**可以直接写进 PR 的意见**　阻止合并。`OrdersService.create` 写入的 `OrderCreated.payload.qty` 与两件订单不一致。请保留原来的 `qty`，并用购买时的预期数量独立校验事件。',
 '**下载包已包含以下断言。** 在旧版 `scripts/smoke.test.cjs` 中，用它替换 `try` 末尾的 `outbox.count` 断言。数组深比较同时要求只有一条事件、类型正确、内容完整。',
 code('js','scripts/smoke.test.cjs · 同时验证条数和字段',`const events = await db.outbox.findMany({
  where: { orderId: a.id },
  select: { kind: true, payload: true }
});
assert.deepEqual(events, [{
  kind: 'OrderCreated',
  payload: { orderId: a.id, sku, qty: 2 }
}]);`),
 '**再看一个已有测试能拦住的改动**　如果为了简化异常处理，改成只在唯一键冲突时查询原单，会发生什么？',
 code('diff','orders.service.ts · 异常处理',`- if (!duplicate && !(e instanceof NotFoundException)) throw e;
+ if (!duplicate) throw e;`),
 '同一用户先买到商品，再用原键换成不存在的 SKU。查询商品会先抛出异常，简化后直接返回 404，跳过了原单比较。已有测试要求此时返回 409。如果该用户在这个键下没有已提交的订单，查无商品才返回 404。比如第一次请求因库存不足回滚，重用该键仍按新请求处理。见[重复提交约定](#s8-3)。',
 table(['每次只改一处','旧版冒烟测试','新版应如何处理'],
  ['事件里的 qty 固定为 1，实际买两件','通过，事件仍是一条','新版断言应失败，恢复变量后应通过。还要核实消费方契约。'],
  ['删掉查无商品时的原单检查','失败，预期 409，得到 404','恢复原判断，保留新键 404 和旧键 409 两条断言，防止一律改为 409。']),
 note('如何复现','网页模拟第一例，默认展示旧断言。切换到“核对条数与事件内容”即可查看新版结果。下载包保留正确的服务实现。按[本机初始化](#s3-1)准备独立副本和实验库，先运行 `npm test`，再分别在 `src/orders.service.ts` 中引入上面的单行改动。每次改动后重新构建并重启 API，在另一终端重新测试。每轮结束先恢复原实现并复验，再试另一个反例。')
)

const route=section('从本地提交到灰度发布',
 '先把需求写成能推翻实现的例子。作者说明改变了什么、哪些结果必须保持不变。自动化检查重复验证这些结果，AI 帮忙找遗漏的路径，评审人结合业务和运行证据决定是否接受风险。',
 {type:'fig',id:'review'},
 assets.flow,
 table(['阶段与负责人','做什么，留下什么','何时停下'],
  ['编码 · 作者或 AI 编码助手','IDE 显示类型、异步和导入问题。写一条能暴露错误的测试，先在旧实现确认失败。','修复类型错误。测试始终通过时，检查它是否真的覆盖了行为变化。'],
  ['提交前 · 作者','pre-commit 跑 lint，人工核对暂存差异、生成文件与凭据。','规则报错或发现疑似密钥，暂停提交并核实。'],
  ['推送前 · 作者','pre-push 检查类型与格式，按改动运行相关测试。','失败先处理。钩子可以跳过，CI 要独立重跑。'],
  ['PR / MR · 作者与审阅人','附需求、反例、影响面、测试和回退方案。按风险让 AI 交叉阅读变化的调用链。','缺少验收条件，或高影响疑点还没有证据，先补材料。'],
  ['持续集成 · CI','从锁文件安装、生成客户端、检查、构建。在空库迁移和写入种子，启动本次 API，验证订单。','必检任务失败、缺失、取消或跑在旧提交上，都不能据此批准。'],
  ['合并前 · 模块负责人','检查当前提交的报告、人工批准和所有阻断意见的复验结果。','存在未解决的阻断问题、过期例外或未复核的新提交，暂缓合并。'],
  ['发布前 · 发布人','用待发布的镜像摘要在预发布环境做升级与回退演练，检查旧服务能否读写新表。','数据迁移不可恢复、未通过[发布验收](#s12-4)或无人值守，暂停发布。'],
  ['发布后 · 值班人','先放小部分流量，对比同时间对照组的错误率、尾延迟、订单和事件。','错单或越权立即停止放量。超出约定阈值按[回退预案](#s12-5)恢复，再对账。'],
  ['定期审计 · 技术负责人','每周复查全量依赖、密钥扫描、循环依赖和不稳定测试。每月抽查漏检与历史例外。','把确认的高风险问题交给负责人，写入回归库并跟踪到复验。']),
 '**合并与上线分开决定。** 合并按候选提交验收，发布按实际构建的镜像、迁移和运行环境验收。切换回旧镜像后，还要检查已提交的错单和已发出的消息，按业务凭证逐笔补偿。'
)

const manual=section('人工评审清单与问题分级',
 '做 Code Review 时，先从验收条件推演一个失败场景，再看代码和 AI 意见。凡是涉及授权、价格、库存或不可逆数据变更的 PR，请熟悉该业务的人复核。下表的分级用于评审意见，线上事件另按[值班分级](#s16-4)处理。',
 table(['问题','确定性检查','AI 辅助','人工决定'],
  ['调用与类型','编译、lint、导入约束','找遗漏调用方和异常分支','模块边界是否合适，兼容多久'],
  ['交易正确性','数据库约束与前后状态断言','推演并发、重放、宕机次序','金额、归属、补偿规则是否正确'],
  ['安全与隐私','双账号矩阵、依赖与密钥扫描','比较不同入口的校验差异','谁有权做什么，暴露哪些字段'],
  ['发布与恢复','构建、探针、指标及对账','找旧版本与新契约冲突','是否放量，谁负责止损与恢复']),
 {type:'check',items:[
  '我能用一个输入和期望结果讲清需求，并指出一条改错后一定会失败的断言。',
  '我追过请求入口、服务、数据库和事件使用方，确认身份来源、数据归属、价格与返回字段。',
  '我验证过并发、回滚和超时重试。每次购买只扣一次库存，库内只有一条创建事件。接入投递后，消费者能识别重复消息。',
  '我检查了新增异步操作的失败去向、超时、并发上限和资源释放。慢查询及事件循环阻塞有验证方法。',
  '我核对了日志脱敏、依赖变化和 CI 权限。改动没有绕开原有门禁、弱化断言或删除必要的拒绝路径。',
  '我确认旧版服务和消费者能处理新结构，已写明灰度期间的停止条件、回退步骤和数据修复责任人。',
  '我核对的是本次候选提交。每条阻断意见都有复验结果，未运行项、例外和跟踪人已写进报告。'
 ]},
 table(['分级','判断依据','处理方式'],
  ['阻断','确认越权、错账、错发、丢数据、必检失败或无法安全恢复。','合并前清零。修复后重跑失败用例和相关回归，由负责人复核。'],
  ['待核实','怀疑影响交易或隐私，但缺失契约、数据或复现证据。','要求明确的反例或反证。高影响疑点由人决定暂缓，不能只凭模型打分判错。'],
  ['一般','影响有限且有替代路径的可维护性或性能问题。','写明责任人、预计修复日和跟踪单。接受延期由模块负责人记录理由。'],
  ['建议','可读性偏好、非必要重命名。','不阻止合并。反复出现的风格意见交给格式化工具。']),
 '清单保存在当前浏览器，同一本手册的不同 PR 会共用勾选状态。每次评审请将下面的记录附在对应 PR 中，换一笔变更时重新核对。',
 assets.report
)

const ai=section('AI 评审提示词 · 增量与复审',
 '做增量评审时，将第一段交给能读取项目差异的 Codex 或 Claude Code。指定目标分支和候选提交，附脱敏需求、接口契约与本次 CI 摘要。通常先查变更文件和直接调用方，发现共享模型、鉴权或事件契约变化时再扩大范围。',
 assets.prompt,
 '**如何拆给专项审阅人？** 在支持[子代理](https://developers.openai.com/codex/subagents)的环境里，只选与本次改动有关的行，追加到上面的任务中。每个子代理看同一版本，独立交付证据。主审按根因去重并核对分歧。',
 table(['专项','可以直接追加的指令'],
  ['安全','从当前身份跟到数据库筛选与响应字段。对照两名买家访问同一订单的结果，检查缓存和日志是否同样隔离。'],
  ['业务','列出首次购买、同键重试、同键改参和并发争抢时的状态变化，核对订单、库存、事件及失败补偿。'],
  ['性能','按单请求估算 SQL 次数、并发度和最大载荷，找随列表长度增长的开销。给出可证伪的测量方案，禁止编造耗时。'],
  ['架构','对照调用方、数据模型和事件使用方，指出反向依赖、事务边界变化及新旧版本混跑时的具体不兼容。'],
  ['测试','选一个最小错误实现，说明现有哪条断言会失败。若整套测试仍能通过，请给出最短补充断言。']),
 assets.recheck,
 '**判断误报也需要证据。** 如果 AI 说“详情查询没校验身份”，先看 [AuthGuard](#s4-3) 如何写入 `req.userId`，再查 `getMine` 的 `where: { id, userId }` 和[跨账号回归](#s18-3)。登录校验与订单归属缺一不可。用调用链和测试驳回误报，记录未覆盖的入口。',
 note('限制评审权限','只提供批准使用的代码范围与脱敏样本。用可信基线中的规则，隔离 PR 可修改的提示词和工作流。不给只读评审环境发布凭据或写权限。模型不能替代权限控制，参阅 [OWASP 提示注入防护](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)。','warn')
)

const nodeChecks=section('Node.js 静态检查与安全边界',
 '随包项目使用 Node.js 24、NestJS 11、TypeScript 5.9、Prisma 6.19.3 和 PostgreSQL 17。`tsconfig.json` 开启 `strict`，只包含 `src/**/*.ts`。`npm run typecheck` 不会检查 `scripts/` 里的 JS 脚本，也不会证明 SQL、权限和重试语义正确。',
 table(['检查点','自动化能发现什么','还要怎么验证'],
  ['代码与分层','ESLint 报未使用变量、遗漏的 Promise 和超过约定的复杂度。按导入规则限制跨层引用，依赖图识别循环。','导出后没人调用的函数、重复的业务分支需要全仓引用和相似度检查。确认动态注册和入口后再删除，抽取重复逻辑前先比对失败语义。'],
  ['异步与资源','类型感知规则识别悬空 Promise 和不合适的异步回调。失败路径测试可检查错误传播。','给外部调用设置总超时与取消，重试限定次数并检查幂等。检查 finally 是否释放连接、定时器、文件句柄和监听器。'],
  ['吞吐与内存','基准测试记录事件循环延迟、进程内存、SQL 次数和连接池等待。','大 JSON、同步计算或无上限的 Promise.all 可能耗尽资源。用同等流量比较变更前后及停压后的恢复，见[定位方法](#s13-4)。'],
  ['事务与数据库','约束和并发回归能发现超卖、重复键和部分不一致。','检查读后写竞态、隔离级别、死锁重试和事务内网络调用。用[锁等待演练](#s16-7)观察阻塞，另模拟响应丢失并用[原键重试](#s8-3)，核对库存和事件。'],
  ['身份与输入','检测缺失校验和危险调用。自动回归比较 400、401、404、409 与数据库副作用。','按资源和动作核权。SQL 值参数化，动态列使用固定映射。优先用库函数代替拼接系统命令，见 [SQL 注入](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)和[命令注入防护](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html)。'],
  ['出站访问与供应链','扫描源码、锁文件、镜像和提交中的密钥模式，检查依赖公告。','防范 [SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html) 要限制目的地址、重定向和网络出口。核对安装脚本及令牌权限，泄露后撤销并轮换。'],
  ['可观测性','测试失败时是否带请求 ID，指标能否按路由区分成功、冲突与依赖错误。','核对日志不含令牌和请求原文，演练[告警触发与恢复](#s16-3)，检查慢请求能否关联到版本和具体依赖。']),
 '采用[第 3 章的类型感知配置](#s3-4)后，在 `defineConfig(...)` 末尾的 `);` 前插入下列两个对象。确保上一项末尾有逗号。异步与复杂度规则覆盖所有源代码 TS 文件，复杂度 12 是起始警告值。第二条规则只检查 `src` 直属服务文件中列出的入口路径。新增子目录或别名时要扩展规则，完整循环另用依赖图检查。',
 code('js','eslint.config.mjs · 追加的配置对象',`{
  files: ['src/**/*.ts'],
  rules: {
    '@typescript-eslint/no-floating-promises': 'error',
    '@typescript-eslint/no-misused-promises': 'error',
    complexity: ['warn', 12]
  }
},
{
  files: ['src/*.service.ts'],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [{ group: ['./main', './main.js'],
        message: '共享定义应放在独立模块，避免反向引用启动入口' }]
    }]
  }
}`)
)

const tests=section('怎样证明测试真的有效',
 '按[第 3 章](#s3-1)完成安装、生成 Prisma Client、迁移和种子初始化。运行下面第一段后等待 API 就绪。实验会写入数据，使用同一独立本机库，关闭真实支付、邮件与发货出口。',
 code('bash','终端 A · 停止旧实验进程后重新构建',`npm run typecheck && npm run build && npm start`),
 code('bash','终端 B · 当前构建就绪后执行',`npm test && npm run test:security && npm run race`),
 '上面三条测试命令分别运行冒烟、双账号权限和库存竞争测试。计价单元测试要单独安装并运行 Jest。预发布环境、消费端、负载与故障演练也需要另外安排。',
 table(['层次与频率','选什么反例','应留下的证据'],
  ['单元 · 每次修改','[计价扩展](#s10-2)覆盖购买 1 件与 50 件、数量越界、非整数和超限单价。','单价 4 000 万分、购买 50 件应为 20 亿分。输入与预期分值独立列出，不能用待测函数生成期望值。'],
  ['集成与并发 · 每个 PR','真实 PostgreSQL 中两个不同键抢一件，再检查失败事务。','[竞争脚本](#s15-2)验证一个 201、一个 409、最终库存 0、一单一事件。单次通过无法穷尽所有交错。'],
  ['API 与 E2E · 每个 PR','从 HTTP 进入守卫、校验、事务和持久层，测重放、越权、缺字段和异常。','冒烟与双账号矩阵核对状态码、字段、头和库内状态。另在隔离预发布环境验证网关到消费端的完整链路。'],
  ['动态安全测试（DAST）· 预发布','用专用测试身份验证匿名、本人、他人和已失效身份。只用合成记录，核对拒绝后无写入。','保留脱敏的权限矩阵与差异。静态安全分析找可疑代码路径，运行时验证确认实际返回和副作用。'],
  ['负载与故障 · 高风险变更','分别回放重复请求与新请求，模拟慢依赖、失联、超时后恢复和重复投递。','对比错误率、P95/P99、事件循环延迟、积压与恢复时间。兼顾[业务对账](#s16-3)，不只看吞吐。']),
 '**覆盖率先看范围。** [Jest 示例](#s10-2)的行 90%、分支 75% 仅覆盖 `src/amount.ts`。基础脚本使用 `node:test`，没有全库覆盖率门槛。新项目可先要求变更行覆盖率 80% 并逐项核对关键分支，存量项目先记录基线，阻止同口径覆盖率继续下降。没有采集的数据标为未知。',
 '**变异测试看断言能否识别错误。** 在临时副本把购买数量写死，或把允许的上限改小一位。若测试仍通过，区分未覆盖、断言太弱和行为等价三种情况。先对金额、权限等小范围逻辑做，按周复查存活的变异。修复缺陷时保留能稳定复现的回归用例。'
)

const tools=section('工具选型与维护成本',
 '优先复用项目里的 TypeScript、锁文件、Node 测试脚本和数据库。成本按接入与日常维护的相对工作量估计，不含购买服务、模型调用或 CI 机器的实际费用。',
 table(['工具与优先级','适用范围与边界','成本与接入条件'],
  ['TypeScript + [node:test](https://nodejs.org/docs/latest-v24.x/api/test.html) · 首选','严格类型和已有接口回归。无法靠类型判断库存和金额语义。','低，基础项目已用。以 [Node.js 24 LTS](https://nodejs.org/en/about/previous-releases) 为准。'],
  ['[ESLint 10](https://eslint.org/docs/latest/use/getting-started) + [typescript-eslint 8](https://typescript-eslint.io/users/dependency-versions/) · 首选','覆盖异步误用、复杂度和导入规则。误报需按项目约束调整。','中，官方兼容范围涵盖 Node 24、TS 5.9。类型感知规则会增加检查时间。'],
  ['[Prettier 3](https://prettier.io/docs/cli) + [Husky 9](https://typicode.github.io/husky/get-started.html) · 建议','统一格式，在本机提前反馈。已有 [Git Hooks](https://git-scm.com/docs/githooks) 可直接复用。','低，先处理格式基线。参考上游版本 [3.10.3](https://github.com/prettier/prettier/releases/tag/3.10.3) 与 [9.1.7](https://github.com/typicode/husky/releases/tag/v9.1.7)，安装时复核维护状态。'],
  ['[npm audit](https://docs.npmjs.com/cli/v11/commands/npm-audit/) + [Gitleaks](https://github.com/gitleaks/gitleaks/releases) · 建议','前者匹配依赖公告，后者扫描疑似密钥。不能证明漏洞可达或凭据仍有效。','低到中，核对仓库服务和扫描范围。Gitleaks 8 用独立程序，先用合成样本验收。'],
  ['[CodeQL](https://docs.github.com/en/code-security/concepts/code-scanning/codeql/codeql-code-scanning) · 按需','静态应用安全测试（SAST）分析 JS 与 TS 的数据流。不能单独判定用户有权查看哪些订单。','中，适合已在 GitHub 使用代码扫描的团队。核对仓库类型、Code Security 授权和运行费用。'],
  ['[dependency-cruiser](https://github.com/sverweij/dependency-cruiser/releases) · 多模块再加','按依赖图查循环与跨层引用。运行时依赖注入仍需人工核对。','中，18.9.1 的 [Node 范围](https://github.com/sverweij/dependency-cruiser/blob/v18.9.1/package.json)含 24。先建立允许的方向。'],
  ['[StrykerJS](https://stryker-mutator.io/docs/stryker-js/introduction/) · 按需','对计价等纯逻辑引入变异，发现无效断言。不能代替真实并发实验。','高，[10.2.0](https://github.com/stryker-mutator/stryker-js/releases/tag/v10.2.0) 核心包要求 Node 22 及以上。先选单模块验证编译和测试运行器适配。'],
  ['Codex / Claude Code · 按风险使用','梳理跨文件影响、找反例、复核修复。可能误读规则或漏掉未提供的路径。','按授权与用量计费。按目录选一个任务，敏感变更只用批准的环境。']),
 '**如何复核版本？** 本章按官方支持范围和项目发布记录选型，示例包仅锁定基础依赖。采用可选工具前查看目标版本、弃用信息、运行时与同伴依赖，再在干净副本验证安装、检查和故意失败的样例。将通过的版本写进锁文件，每月复查维护状态。下面的查询需要访问配置的 npm 仓库。',
 code('bash','核对目标版本 · 不安装依赖',`npm view eslint@10 version engines deprecated
npm view typescript-eslint@8 version engines peerDependencies deprecated
npm view husky@9 version engines deprecated
npm view @stryker-mutator/core@10 version engines deprecated`)
)

const ci=section('Git Hooks 与 CI 质量门禁',
 '**先选一条接入路线。** 已有[第 12 章工作流](#s12-3)的项目，保留 `verify` 和后续发布任务，把 `npm run lint --if-present` 换成必跑的 `npm run lint`，再加入 `npm run format:check` 和 `npm audit --omit=dev --audit-level=high`。新仓库只需合并检查时，可使用下方独立模板。两套都装会重复启动数据库和运行测试。',
 '先按[工程化配置](#s3-4)安装工具、复制 ESLint 配置并在 Git 仓库根目录初始化 Husky。基础包没有 `lint` 和 `format:check`，需先补齐脚本。以下命令检查整个 `src` 工作树，包含尚未暂存的修改。',
 code('bash','项目根目录 · 首次设置',`npm pkg set "scripts.format:check=prettier --check src"
npm run lint
npm run format:check
npm run typecheck`),
 '基础示例首次运行格式检查会报告差异。先保存本地工作，在独立变更中用 `npm run format` 统一格式，审阅差异后重跑 `npm run format:check && npm run lint && npm run typecheck`。将脚本和锁文件一并提交。下面两个钩子替换第 3 章的单个钩子，避免重复运行。已有自定义检查请保留并去重，使用 LF 换行，确保失败时返回非零退出码。',
 assets.preCommit,assets.prePush,
 '**独立 CI 模板**　适用于 `shop-api` 位于仓库根目录的项目。把 `examples/review/.github/workflows/quality.yml` 放到根目录对应路径。PR 和合并队列使用一次性数据库与测试密钥，只执行检查。项目若使用 Jest 扩展，另将[第 12 章](#s12-3)的令牌生成和 Jest 命令接在同一 API 进程下。',
 assets.ci,
 '模板按 [GitHub 安全建议](https://docs.github.com/en/actions/reference/security/secure-use)固定 [checkout](https://github.com/actions/checkout/releases/tag/v6.1.0) 与 [setup-node](https://github.com/actions/setup-node/releases/tag/v6.5.0) 的提交。生产采用前还要核准 PostgreSQL 镜像摘要和升级周期。来自 PR 的代码仅在隔离执行器中运行，不传入发布密钥。变更工作流和检查脚本时由维护者复核。',
 '模板中 `npm audit --omit=dev --audit-level=high` 对生产依赖的高危及以上公告返回失败，仓库不可达等执行错误也会中断任务。它不分析业务可达性。每周另跑包含开发依赖的全量审计。现有告警先逐项分诊，禁止静默忽略命令失败或自动强制升级。',
 steps('在临时 PR 引入可恢复的错误。独立模板应看到 `order-checks` 失败，发布模板应看到 `verify` 失败。修复后确认同一任务通过。','在[受保护分支](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)启用对应状态检查与评审要求。两份模板均监听 [merge_group](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#merge_group)，使用合并队列时也要验证队列提交。','检查必跑项没有条件跳过。平台可能接受 skipped 或 neutral，关键任务应实际执行。推送新提交后更新证据并重新复核。部署权限和生产审批单独设置。')
)

const reuse=section('复用项目规则、技能与案例库',
 '下载示例项目，在 `examples/review/` 中按需选取以下文件。路径以该目录为起点。把选中的文件放到目标仓库同名相对位置，保留并合并已有规则。下方模板不会自动启用工作流，也不会把任何源码交给模型。',
 {type:'download'},
 code('text','examples/review/ · 模板索引',`review.mmd                              流程图源码
review-report.md                        单次评审记录
prompts/review.md                       增量审查
prompts/recheck.md                      修复复核
AGENTS.md                               项目约定
.agents/skills/order-review/SKILL.md    可复用评审步骤
docs/order-rules.md                     业务验收条件
docs/defects.md                         历史反例与回归链接
.husky/pre-commit                       提交前检查
.husky/pre-push                         推送前检查
.github/workflows/quality.yml           独立 PR 检查`),
 '**项目约定**　Codex 的 [AGENTS.md](https://developers.openai.com/codex/guides/agents-md) 记录长期有效的编写与验证要求。使用 Claude Code 时，按其[项目记忆说明](https://code.claude.com/docs/en/memory)在 `CLAUDE.md` 中引用同一份业务规则，避免维护两份冲突的标准。',
 assets.rules,
 '**业务与历史**　给每条关键规则一个固定编号，关联服务函数、最小反例和测试文件。事故复盘后由当事模块的负责人添加脱敏案例，并在修复 PR 中补齐回归。',
 assets.business,assets.history,
 '**可复用的评审技能**　将 [Codex Skill](https://developers.openai.com/codex/skills) 连同它引用的规则、提示词和报告一起放到项目里。在项目根目录请求“使用 $order-review 只读评审这次订单改动，按 ORD-03 核对事件数量和内容”。缺少文件时先补充上下文。',
 assets.skill,
 note('让每次 AI 改动都可验证','把检查命令写入项目约定，让编码助手在交付前报告结果。真正强制执行靠 Git 与 CI。纯评审任务只读，验证任务在隔离环境运行。将报告与候选提交绑定，避免把旧结果当成新证据。')
)

const adoption=section('按团队规模落地与复盘',
 '**给 shop-api 的起步建议**　先用两件商品的反例验证事件断言，保留现有三组订单检查，再接类型、lint 与格式门禁。让人工负责金额、授权和恢复方案，AI 优先复核跨模块变更。先把一笔真实风险验证清楚，再决定要不要增加工具。',
 table(['规模','第一步','何时再增加投入'],
  ['个人开发者','类型检查、真实订单回归、只检查不发布的 CI。用反例自审，保留结论。','涉及资金或隐私时请同行复核。没有第二人时记录实际自审范围，不伪造批准。'],
  ['小型团队','共享 PR 模板，至少一名非作者复核。指定订单和权限责任人，高风险变更增加对应负责人审批。','相同漏检再次出现时转成回归规则。每周复盘超时、误报和例外。'],
  ['中大型团队','按目录设责任人，分离合并和生产审批。共享 CI 模板，跨服务维护契约与兼容窗口。','服务增多时接入依赖图、按影响选测和合并队列。关键链路仍保留跨服务回归。']),
 table(['阶段与投入估计','产出','验收方式'],
  ['第 1 天 · 约半到一天','建立基线，记录旧告警与耗时，选一个错单反例。','错误实现可稳定失败，恢复后通过。每条遗留风险有责任人。'],
  ['第 1 周 · 约 1 至 2 人日','统一脚本与分支门禁，接入独立数据库、人工清单和报告。','在试验 PR 中分别验证缺少脚本、失败测试和未获批准不能合并。'],
  ['第 2 至 4 周 · 约 2 至 4 人日','选择一类高风险 PR 试用 AI，复核历史漏检，逐步收紧基线。','比较接入前后的有效发现、评审等待和 CI 时长。低价值规则移出必跑项。'],
  ['持续维护 · 每月约半天起','检查过期例外、重复告警及回归缺口，演练一次恢复。','同类缺陷有可重放用例。失效规则有修订记录，未完成项有下一次复查日期。']),
 '**先用四周建立基线。** 以下是试行目标和统计口径，需按团队实际样本量调整。不要把模拟结果或估算当成生产改进数据。',
 table(['指标','起始标准与计算方法','触发的动作'],
  ['合并质量','必检全部成功，未解决阻断项 0。每个关键行为变化至少有一个失败反例。','缺少证据就停止合并，例外单写清范围、补偿措施、责任人及到期日。'],
  ['反馈速度','统计 PR 从提交到必检完成的 P95，初始目标 10 分钟内。','先分清排队、安装和测试耗时，消除重复任务。长压测和全量变异移到定期任务。'],
  ['测试稳定性','同一提交无代码变更、首次失败后重跑成功的次数 ÷ 首次运行总数，按周观察。','区分环境故障与用例不稳定。禁止只靠重跑放行，给隔离的测试指定修复人和期限。'],
  ['AI 有效性','去重后确认的问题数 ÷ 已人工裁定的 AI 意见数，另记每个 PR 的调用成本。','抽样复审无发现的 PR，回放历史缺陷估计漏检。无裁定样本时标记暂无数据。'],
  ['发布效果','按月记录引发回退、热修或事故的发布数 ÷ 总发布数，同次发布只计一次。','追查漏检来自缺少规则、无效断言还是跳过检查。更新[案例库](#s19-9)，下次从[反例](#s19-1)开始复验。'])
)

export default [{
 id:19,title:'代码检查与 AI 评审',
 lead:'一张订单买了两件，订单创建事件却只写了一件。为什么旧测试还能通过？用这个例子练习找反例、补断言和决定能否合并。也可以直接使用[人工清单](#s19-3)、[AI 评审提示词](#s19-4)、[合并门禁](#s19-8)或[下载模板](#s19-9)。',
 sections:[exercise,route,manual,ai,nodeChecks,tests,tools,ci,reuse,adoption]
}]
