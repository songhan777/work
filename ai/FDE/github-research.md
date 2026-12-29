# GitHub 调研与源码分析 · FDE V2

## 阅读顺序

先选一个客户任务，用范冰、许良两份中文手册找出用户行为和移交责任，再用 yeasy 的合成订单复算基线。需要动手时优先看 ERP 样例和 FDEOps。技术选型从权限、证据、审批和回执这些失败点出发。第 11 章可以离线筛选、对照，完整量表见 [项目对比](project-comparison.md)。

## 样本与评分

2026 年 12 月 29 日以 GitHub 搜索、公开 REST API、Git 远端 HEAD 和固定提交文件交叉核对。检索词包括 forward deployed engineer、forward deployed engineering、FDE 前线部署工程师，另按组织和技术方向回查关联仓库。去掉同名转向和无关缩写，保留 13 个岗位与交付仓库、23 个工程项目，抽读 92 份文件。对其中 4 个方法型仓库和 11 个具备代码的仓库做重点分析。没有把第三方代码下载运行，也没有把外部样例的结果当成本项目实测。

维护主体采用仓库 owner。星标和分叉是采集时点快照。最近活动取 API 的 pushed_at（UTC），可能包括非主分支。源文件另以 HEAD 的完整提交号固定。内容型仓库重在任务、示例和证据，框架型仓库重在实际调用和异常路径。许可一栏保留 API 标识并结合已读原文标出例外，缺失许可不推定可复用。

相关性、生产适用、技术完整、可操作性、文档、维护、社区和许可依次占 20%、20%、15%、15%、10%、10%、5%、5%。每项 1～5 级，按权重乘以等级除以 5 求和。前五项由本手册评定，1 表示仅有线索，3 表示有可理解的方法或局部示例，5 表示能直接支撑该项任务并给出清楚边界，2 与 4 用于相邻档之间。文档项目的操作性看练习和复核步骤。

维护按近 30、90、180、365 日和更久依次记 5、4、3、2、1，归档统一记 1。社区从 1 起，每同时达到一组 Stars / Forks 加 1，四组为 50/10、300/50、2,000/200、10,000/1,000。许可明确记 5，原创与收录分离记 4，多种目录条款记 3，非商业限制记 2，未确认记 1。单项分值可在卡片或对比表复算。总分相同按清单编号排序。

推荐次序另看当前任务。先读用于建立岗位判断，精研用于复核具体实现，按需用于补工具短板，对照用于历史材料或证据较弱的入口。评分不构成供应商背书、安全认证或客户生产验收。每个深读的流程节点是编辑对证据的归纳，实操步骤按上游说明或本手册设计，运行前请检查依赖、数据权限和费用。

## 发布与现场反馈

[Qdrant · Discussion 322](https://github.com/orgs/qdrant/discussions/322)　维护者就载荷过滤与检索计划解释了不同策略。该讨论是历史线索，试点要用本部门可见比例、索引配置和目标版本重新测试。

[OpenAI 团队公开文章](https://openai.com/index/forward-deployed-engineering-means/)　从实际工作成果出发，交付后把重复问题反馈给产品和研究团队。把这一点落实为复盘会上的复用清单。不能据此推断其他公司的内部流程。

[MCP Python SDK · v1.30.0](https://github.com/modelcontextprotocol/python-sdk/releases/tag/v1.30.0)　示例项目固定这一发行版。将其与当前主线的迁移文件对照，防止只看默认分支就更换旧接口。

[pgvector · v0.8.0](https://github.com/pgvector/pgvector/releases/tag/v0.8.0)　按目标数据库实际安装版本核查迭代扫描，旧版设置和新主线行为分开验证。

[Azure 样例 · Issue 2278](https://github.com/Azure-Samples/azure-search-openai-demo/issues/2278)　有使用者报告文档访问范围与预期不一致。把跨账号查询和原件访问列入回归，不据此断定某个版本存在相同问题。

[LangGraph · Issue 10177](https://github.com/langchain-ai/langgraph/issues/10177)　用户报告子图在特定父图配置下的恢复问题。自行测试父图与子图的检查点组合，重启后逐步核对状态。

[Ollama · Issue 20028](https://github.com/ollama/ollama/issues/20028)　来自特定后端和输入的截断反馈。用接近窗口边界的中文样本对比长度和召回，不能外推到全部后端。

## 深读记录

### 01　[xdash/FDE-the-Guidance-Book-of-Forward-Deployed-Engineer](https://github.com/xdash/FDE-the-Guidance-Book-of-Forward-Deployed-Engineer) · 发现能落地的问题

作者或维护组织 xdash　|　Markdown · 部署案例　|　范冰著作权 · 非商业分享限制　|　72 分　|　[提交 d733312218](https://github.com/xdash/FDE-the-Guidance-Book-of-Forward-Deployed-Engineer/commit/d733312218653dff819a8c9e1fad49ced2f53266)

范冰按客户价值与采用过程讲述从选题到扩张的路径

跟岗记录 → 选最小任务 → 进入真实入口 → 看二次使用

范冰在第 2 章讨论如何让验证接触真实工作，在第 4 章把上线后的使用、质量评估与组织支持分开。把这两章放在一起读，能发现一个容易丢掉的分母。参加过演示的人数和之后自己完成工作的用户数不能混算。

- [02-第2章-解决正确的问题.md · L107-L126](https://github.com/xdash/FDE-the-Guidance-Book-of-Forward-Deployed-Engineer/blob/d733312218653dff819a8c9e1fad49ced2f53266/02-%E7%AC%AC2%E7%AB%A0-%E8%A7%A3%E5%86%B3%E6%AD%A3%E7%A1%AE%E7%9A%84%E9%97%AE%E9%A2%98.md#L107-L126)　部署范围
- [04-第4章-激活部署.md · L9-L20](https://github.com/xdash/FDE-the-Guidance-Book-of-Forward-Deployed-Engineer/blob/d733312218653dff819a8c9e1fad49ced2f53266/04-%E7%AC%AC4%E7%AB%A0-%E6%BF%80%E6%B4%BB%E9%83%A8%E7%BD%B2.md#L9-L20)　首次有效使用
- [04-第4章-激活部署.md · L41-L68](https://github.com/xdash/FDE-the-Guidance-Book-of-Forward-Deployed-Engineer/blob/d733312218653dff819a8c9e1fad49ced2f53266/04-%E7%AC%AC4%E7%AB%A0-%E6%BF%80%E6%B4%BB%E9%83%A8%E7%BD%B2.md#L41-L68)　部署后评估

**阅读与运行**　文档型资料。先画出员工找制度的旧路径，再标出助手替代的步骤。列出仍需打开其他系统的操作。

**部署边界**　没有软件服务要部署。落地时先选一个部门，在原有工作入口放置试点，并指定能撤回错误条文的负责人。

**北辰练习**　以 lin 连续两周的合成使用记录为例，分开报告受邀、首次有效咨询、再次使用与通过人工复核的人数。给出未复用的三种可能原因。

**局限**　经验叙事不能替代客户数据或授权

### 02　[amitshekhariitbhu/forward-deployed-engineer-roadmap](https://github.com/amitshekhariitbhu/forward-deployed-engineer-roadmap) · 交付阶段怎么学

作者或维护组织 amitshekhariitbhu　|　Markdown · AI 基础　|　Apache-2.0　|　78 分　|　[提交 c2a15a55af](https://github.com/amitshekhariitbhu/forward-deployed-engineer-roadmap/commit/c2a15a55aff62b8c7e73fc4caa486d5a85790eed)

Amit Shekhar 用一张阶段对照表连接客户问题、原型、验收和系统设计

识别需求 → 选技术 → 验证效果 → 验证运维

Amit Shekhar 的阶段表把调研和系统设计放在不同位置。沿第 5、8、12 步跳读，可把检索质量、签收证据和资源限制串在一起。技术学习次序不等于项目执行顺序，例如预算和驻留区域必须在原型前确认。

- [README.md · L69-L84](https://github.com/amitshekhariitbhu/forward-deployed-engineer-roadmap/blob/c2a15a55aff62b8c7e73fc4caa486d5a85790eed/README.md#L69-L84)　交付阶段表
- [README.md · L194-L215](https://github.com/amitshekhariitbhu/forward-deployed-engineer-roadmap/blob/c2a15a55aff62b8c7e73fc4caa486d5a85790eed/README.md#L194-L215)　检索学习入口
- [README.md · L279-L289](https://github.com/amitshekhariitbhu/forward-deployed-engineer-roadmap/blob/c2a15a55aff62b8c7e73fc4caa486d5a85790eed/README.md#L279-L289)　评测与观察
- [README.md · L343-L361](https://github.com/amitshekhariitbhu/forward-deployed-engineer-roadmap/blob/c2a15a55aff62b8c7e73fc4caa486d5a85790eed/README.md#L343-L361)　系统设计

**阅读与运行**　这是单页路线图，先打开阶段表，针对一个目标回读对应小节，无需安装软件。外部课程需要单独验证。

**部署边界**　转成团队能力清单时，按客户数据可用性和部署网络重新排课。保留会影响方案选择的约束及来源。

**北辰练习**　写一张“报销材料问答”任务卡。把可答题、无依据题、跨部门题各给一例，标明谁复核、何时停止试点。

**局限**　跨度较大，须另做真实集成练习

### 03　[VanGong1999/FDE](https://github.com/VanGong1999/FDE) · 从验证进入试点

作者或维护组织 VanGong1999　|　Markdown · TypeScript　|　原创 MIT · 收录材料另核　|　87 分　|　[提交 5c802f73be](https://github.com/VanGong1999/FDE/commit/5c802f73be61065f19d25ffd2cbd044bddf646e6)

中文知识库按试点范围、生产准入和沟通阻力组织可复用表单

缩小试点 → 明确条件 → 检查证明 → 作出决定

《从 POC 到生产》把演示可行、试点可用、有人接管拆成不同承诺。配套表单把证据列放到检查项旁，便于会前识别“通过标准写了、材料还没人交”的项目。

- [docs/02-交付方法论/POC到生产.md · L36-L69](https://github.com/VanGong1999/FDE/blob/5c802f73be61065f19d25ffd2cbd044bddf646e6/docs/02-%E4%BA%A4%E4%BB%98%E6%96%B9%E6%B3%95%E8%AE%BA/POC%E5%88%B0%E7%94%9F%E4%BA%A7.md#L36-L69)　两道放行条件
- [docs/02-交付方法论/POC到生产.md · L98-L112](https://github.com/VanGong1999/FDE/blob/5c802f73be61065f19d25ffd2cbd044bddf646e6/docs/02-%E4%BA%A4%E4%BB%98%E6%96%B9%E6%B3%95%E8%AE%BA/POC%E5%88%B0%E7%94%9F%E4%BA%A7.md#L98-L112)　交接责任
- [docs/08-工具箱与清单/POC验收表.md · L14-L40](https://github.com/VanGong1999/FDE/blob/5c802f73be61065f19d25ffd2cbd044bddf646e6/docs/08-%E5%B7%A5%E5%85%B7%E7%AE%B1%E4%B8%8E%E6%B8%85%E5%8D%95/POC%E9%AA%8C%E6%94%B6%E8%A1%A8.md#L14-L40)　验收表与会议

**阅读与运行**　浏览 Markdown 即可。若需在本地查看站点，先核对 package.json 和依赖脚本，仓库给出的开发入口为 npm ci 与 npm run dev。

**部署边界**　知识站点与客户数据应分开发布。客户姓名、样本和正式签收单存放在受控系统，公开手册只保留空表。

**北辰练习**　把第 6 章 W8 的每条放行条件映射到版本、证据编号、责任人和失效时间。让另一位同事只依靠表单复述决议。

**局限**　外部文章与原创内容的许可不同

### 04　[RichardXu001/the-fde-handbook](https://github.com/RichardXu001/the-fde-handbook) · 谁来承担上线后的责任

作者或维护组织 RichardXu001　|　Markdown · PDF　|　许良著作权 · 有商业限制　|　75 分　|　[提交 c6da668830](https://github.com/RichardXu001/the-fde-handbook/commit/c6da668830478423bcd7880383dcfebb1b9816fd)

许良的双语手册拆开效果验收、运行就绪和组织采用

效果达标 → 运行就绪 → 具名接管 → 复查采用

许良在第 8 章分别处理效果、运行和责任，第 15 章继续追问上线后为何没人用。工程评审可以由此形成两条独立结论。技术负责人签署故障恢复能力，业务负责人在观察期后评估采用和收益。

- [zh/二部-从发现到生产/第08章-什么时候可以上线.md · L27-L79](https://github.com/RichardXu001/the-fde-handbook/blob/c6da668830478423bcd7880383dcfebb1b9816fd/zh/%E4%BA%8C%E9%83%A8-%E4%BB%8E%E5%8F%91%E7%8E%B0%E5%88%B0%E7%94%9F%E4%BA%A7/%E7%AC%AC08%E7%AB%A0-%E4%BB%80%E4%B9%88%E6%97%B6%E5%80%99%E5%8F%AF%E4%BB%A5%E4%B8%8A%E7%BA%BF.md#L27-L79)　上线责任
- [zh/四部-采用与移交/第15章-上线了为什么没人用.md · L101-L155](https://github.com/RichardXu001/the-fde-handbook/blob/c6da668830478423bcd7880383dcfebb1b9816fd/zh/%E5%9B%9B%E9%83%A8-%E9%87%87%E7%94%A8%E4%B8%8E%E7%A7%BB%E4%BA%A4/%E7%AC%AC15%E7%AB%A0-%E4%B8%8A%E7%BA%BF%E4%BA%86%E4%B8%BA%E4%BB%80%E4%B9%88%E6%B2%A1%E4%BA%BA%E7%94%A8.md#L101-L155)　采用与度量

**阅读与运行**　直接按链接读中文章节。用两张不同颜色的便签标出“能可靠使用”和“有人持续使用”的证据。

**部署边界**　手册无需安装。在值班表安排主备人员，在签收单注明完整统计月的补验日期。商业场景引用原作前核对作者条款。

**北辰练习**　设计一次反向演示，要求客户独立发布新制度、撤回错误版并解释旧链接为何不可用。记录所有必须由开发者代办的步骤。

**局限**　作者经验需现场验证，商业使用须另获许可

### 05　[yeasy/forward_deployed_engineering_guide](https://github.com/yeasy/forward_deployed_engineering_guide) · 用合成订单核验试点

作者或维护组织 yeasy　|　Python · CSV · Markdown　|　未核到根许可，按阅读处理　|　89 分　|　[提交 e5efd6e02d](https://github.com/yeasy/forward_deployed_engineering_guide/commit/e5efd6e02d84db2c7f3a27f95d485c57e78df396)

yeasy 的实践指南含三地工厂订单案例、计算脚本和证据包

原始事件 → 业务去重 → 切分观测窗 → 计算放行状态

baseline.py 的 deduplicate 以业务事实识别换号重发，字段不足时收紧合并规则。local_day 负责属地日期。gates 比较原始分子分母，缺少必要观测时保留 INSUFFICIENT。若把缺失写为 0，审批人会把没有测试过的负例误认成零泄露。

- [examples/capstone/baseline.py · L101-L155](https://github.com/yeasy/forward_deployed_engineering_guide/blob/e5efd6e02d84db2c7f3a27f95d485c57e78df396/examples/capstone/baseline.py#L101-L155)　local_day 与 deduplicate
- [examples/capstone/baseline.py · L329-L370](https://github.com/yeasy/forward_deployed_engineering_guide/blob/e5efd6e02d84db2c7f3a27f95d485c57e78df396/examples/capstone/baseline.py#L329-L370)　gates 的三态判定
- [examples/capstone/README.md · L14-L33](https://github.com/yeasy/forward_deployed_engineering_guide/blob/e5efd6e02d84db2c7f3a27f95d485c57e78df396/examples/capstone/README.md#L14-L33)　窗口与分母
- [appendix/templates.md · L1-L30](https://github.com/yeasy/forward_deployed_engineering_guide/blob/e5efd6e02d84db2c7f3a27f95d485c57e78df396/appendix/templates.md#L1-L30)　证据包

**阅读与运行**　Python 3.10+，在核对源码及合成数据后，从仓库根目录运行 python3 examples/capstone/baseline.py --json。先对照订单和事件字段，手工复算一个窗口。

**部署边界**　离线计算脚本可在受控评审任务执行。冻结输入哈希、脚本版本和观察时间，禁止用其他工厂或旧策略的结果替代试点范围。

**北辰练习**　删除一个业务类型的所有已复核样本，推演哪一项无法判定。给北辰的跨部门负例也设“没有样本即不放行”的规则。

**局限**　试点分母和阈值只适用于对应练习

### 06　[suboss87/FDEOps](https://github.com/suboss87/FDEOps) · 交接还有什么没完成

作者或维护组织 suboss87　|　Node.js · CLI · 技能文件　|　MIT　|　92 分　|　[提交 7ff62aaa86](https://github.com/suboss87/FDEOps/commit/7ff62aaa8613fc88bed0bcb7a819c111381b49a0)

把客户工作记录、成果证明、承诺和待办组织成可检查的交接材料

脱敏记录 → 过滤旧条目 → 列出缺口 → 交接待办

deliverySummary 对业务切片归一化，跳过被更晚记录取代的成果。它分别标示证据不全、尚未度量和等待确认，返回第一个建议动作。这个函数的输入已经过整理，输出只是跟进行动，不具备签字鉴权能力。测试还检查私密原文没有混入交接摘要。

- [bin/lib/delivery-gaps.js · L6-L37](https://github.com/suboss87/FDEOps/blob/7ff62aaa8613fc88bed0bcb7a819c111381b49a0/bin/lib/delivery-gaps.js#L6-L37)　deliverySummary
- [test/handoff-open-work.test.js · L19-L34](https://github.com/suboss87/FDEOps/blob/7ff62aaa8613fc88bed0bcb7a819c111381b49a0/test/handoff-open-work.test.js#L19-L34)　交接测试
- [package.json · L5-L16](https://github.com/suboss87/FDEOps/blob/7ff62aaa8613fc88bed0bcb7a819c111381b49a0/package.json#L5-L16)　命令与测试入口

**阅读与运行**　先看测试如何在临时 HOME 中隔离样本。在独立工作副本检查 package.json 和测试代码后，可用 node --test test/handoff-open-work.test.js 观察预期行为。不要自动安装仓库中的技能。

**部署边界**　将项目记录按客户隔离，导出前剥离内部备注和凭证。正式验收决定另存于能验证签字人的系统，不让摘要代替审批。

**北辰练习**　用同一试点的旧版与新版成果测试重复计数。将“已报告但未签收”放入本周遗留项，再核对交接材料无隐私内容。

**局限**　记录摘要本身不验证签字权限

### 07　[priyankavergadia/fde-cookbook](https://github.com/priyankavergadia/fde-cookbook) · 把旧 ERP 接入审批流

作者或维护组织 priyankavergadia　|　Python · 模拟 ERP　|　API 未识别许可，按阅读处理　|　90 分　|　[提交 c155398f04](https://github.com/priyankavergadia/fde-cookbook/commit/c155398f0454a848bc5672d2ef97a9035a78e7a2)

用场景配套的 Python 小应用练习业务约束、调用链和故障处理

解析采购单 → 业务员批准 → 核对副本 → 确认或等待

应用 26 中 Workflow.pull 只交出可写或待确认的订单，Connector.write 先按键查询副本。已发出但副本还没追上的订单暂缓重试。收到明确拒绝则退回处理。把“结果未知”和“下游拒绝”分开，是防止重复采购的关键。

- [apps/26-legacy-erp/step4_request_path.py · L77-L94](https://github.com/priyankavergadia/fde-cookbook/blob/c155398f0454a848bc5672d2ef97a9035a78e7a2/apps/26-legacy-erp/step4_request_path.py#L77-L94)　Workflow.approve / pull
- [apps/26-legacy-erp/step4_request_path.py · L121-L146](https://github.com/priyankavergadia/fde-cookbook/blob/c155398f0454a848bc5672d2ef97a9035a78e7a2/apps/26-legacy-erp/step4_request_path.py#L121-L146)　Connector.write
- [apps/26-legacy-erp/test_app.py · L53-L90](https://github.com/priyankavergadia/fde-cookbook/blob/c155398f0454a848bc5672d2ef97a9035a78e7a2/apps/26-legacy-erp/test_app.py#L53-L90)　丢回执与冻结测试
- [apps/26-legacy-erp/README.md · L7-L19](https://github.com/priyankavergadia/fde-cookbook/blob/c155398f0454a848bc5672d2ef97a9035a78e7a2/apps/26-legacy-erp/README.md#L7-L19)　运行入口

**阅读与运行**　进入 apps/26-legacy-erp 后，示例说明给出 python3 app.py 和 python3 -m unittest -v。默认模拟模型与 ERP，可先阅读丢回执测试。不要填入真实采购数据。

**部署边界**　部署到客户网络前，确认副本的同步水位、业务唯一键、月结冻结规则和对账权限。仅靠等待副本追平不能证明真实 ERP 必然只写一次。

**北辰练习**　运行本包 python -B -m app.workflow。对照本地发件箱和接收端唯一键，解释已产生回执但发送端崩溃时由谁消重。

**局限**　教学用内存实现没有真实跨系统事务

### 08　[Azure-Samples/azure-search-openai-demo](https://github.com/Azure-Samples/azure-search-openai-demo) · 带身份的检索应用

作者或维护组织 Azure-Samples　|　Python · Azure AI Search · azd　|　MIT　|　92 分　|　[提交 9e8fe42994](https://github.com/Azure-Samples/azure-search-openai-demo/commit/9e8fe4299478c9d9512028e8483581bc79ab577d)

Azure 样例把聊天、查询改写、混合检索、引用和可选授权串在一起

身份声明 → 附带授权检索 → 整理引用 → 核对原文访问

run_search_approach 从身份声明取出访问令牌。Approach.build_filter 负责类别，search 另传 query_source_authorization。下载时 check_path_auth 再区分共享文件与用户文件。只把类别当访问控制，会丢失主体和文件路径的关系。

- [app/backend/approaches/chatreadretrieveread.py · L318-L375](https://github.com/Azure-Samples/azure-search-openai-demo/blob/9e8fe4299478c9d9512028e8483581bc79ab577d/app/backend/approaches/chatreadretrieveread.py#L318-L375)　run_search_approach
- [app/backend/approaches/approach.py · L277-L326](https://github.com/Azure-Samples/azure-search-openai-demo/blob/9e8fe4299478c9d9512028e8483581bc79ab577d/app/backend/approaches/approach.py#L277-L326)　类别与请求授权
- [app/backend/core/authentication.py · L192-L233](https://github.com/Azure-Samples/azure-search-openai-demo/blob/9e8fe4299478c9d9512028e8483581bc79ab577d/app/backend/core/authentication.py#L192-L233)　check_path_auth
- [docs/login_and_acl.md · L1-L25](https://github.com/Azure-Samples/azure-search-openai-demo/blob/9e8fe4299478c9d9512028e8483581bc79ab577d/docs/login_and_acl.md#L1-L25)　授权指南

**阅读与运行**　先读 docs/login_and_acl.md。上游本地开发仍依赖已配置的 Azure 资源，按 README 完成环境配置后可用 app/start.ps1 或 app/start.sh。azd up 会创建云资源并产生费用。

**部署边界**　先在独立订阅验证登录、文档级访问控制及存储身份映射。查清索引与原件的权限更新延迟，默认设置不能直接充当生产保证。

**北辰练习**　让两个部门拥有同名不同内容的文件。逐个核对检索结果、引用和原件，若原件权限发生变化应立即停止展示。第 5 章本地演示不提供外部下载地址。

**局限**　依赖云资源，部署计费且授权需要另配

### 09　[pgvector/pgvector](https://github.com/pgvector/pgvector) · 在事务库内做向量检索

作者或维护组织 pgvector　|　C · SQL · HNSW　|　PostgreSQL 许可文本　|　93 分　|　[提交 e0ad4e01eb](https://github.com/pgvector/pgvector/commit/e0ad4e01eb0177d3f2506463f80a28d244bf8779)

pgvector 在 PostgreSQL 内实现精确和近似向量搜索

向量查询 → 近似搜索 → 候选耗尽 → 续扫或停止

hnswgettuple 在候选耗尽后检查迭代开关、可继续搜索的候选、扫描规模与内存预算。预算允许时调用 ResumeScanItems，否则只能消耗已保留的结果。加上严格元数据过滤后，LIMIT 5 并不保证一定填满五条。

- [src/hnswscan.c · L26-L91](https://github.com/pgvector/pgvector/blob/e0ad4e01eb0177d3f2506463f80a28d244bf8779/src/hnswscan.c#L26-L91)　GetScanItems 与 ResumeScanItems
- [src/hnswscan.c · L254-L293](https://github.com/pgvector/pgvector/blob/e0ad4e01eb0177d3f2506463f80a28d244bf8779/src/hnswscan.c#L254-L293)　继续扫描条件
- [README.md · L884-L914](https://github.com/pgvector/pgvector/blob/e0ad4e01eb0177d3f2506463f80a28d244bf8779/README.md#L884-L914)　结果数量与版本差异
- [LICENSE · L1-L20](https://github.com/pgvector/pgvector/blob/e0ad4e01eb0177d3f2506463f80a28d244bf8779/LICENSE#L1-L20)　许可原文

**阅读与运行**　在隔离 PostgreSQL 安装兼容扩展，再由迁移角色执行 CREATE EXTENSION vector。先用精确检索建立真值，再在同一份数据上试验 HNSW。具体默认值按安装版核对。

**部署边界**　由应用角色执行带租户和部门限制的查询。上线前按部门大小分组，比较召回、尾延迟和内存，保留精确路径作对照。随包 SQL 使用独立实验表，未默认建立 HNSW。

**北辰练习**　挑选可见文档占比很低的部门，比较精确与近似检索的缺额。候选不足时应记录缺额或改选查询计划，不应放宽权限。

**局限**　扫描上限与版本影响返回条数

### 10　[vibrantlabsai/ragas](https://github.com/vibrantlabsai/ragas) · 判断参考答案是否被召回

作者或维护组织 vibrantlabsai　|　Python · LLM 评审　|　Apache-2.0　|　87 分　|　[提交 8c63f10d50](https://github.com/vibrantlabsai/ragas/commit/8c63f10d500c44efbf24fdb9e2920de2104c321c)

Ragas 用结构化评审判断检索上下文对参考断言的支持程度

参考答案 → 上下文拼接 → 逐条归因 → 汇总或缺测

ContextRecall.ascore 检查输入，拼接检索文本，让评审模型判断参考答案中的陈述能否得到支持，再取归因结果的比例。没有分类时返回 NaN。这个分数和按文档 ID 计算的 Recall@5 回答不同问题，不能合并成一项指标。

- [src/ragas/metrics/collections/context_recall/metric.py · L82-L129](https://github.com/vibrantlabsai/ragas/blob/8c63f10d500c44efbf24fdb9e2920de2104c321c/src/ragas/metrics/collections/context_recall/metric.py#L82-L129)　ContextRecall.ascore
- [src/ragas/metrics/collections/context_precision/metric.py · L81-L140](https://github.com/vibrantlabsai/ragas/blob/8c63f10d500c44efbf24fdb9e2920de2104c321c/src/ragas/metrics/collections/context_precision/metric.py#L81-L140)　排序敏感的精确度

**阅读与运行**　核过依赖后在隔离环境安装 ragas，运行 ragas quickstart rag_eval 生成实验骨架。接评审模型前，用两条合成证据手算下面的反例。

**部署边界**　把评审作为异步离线任务，保留评审模板、版本、成本和人工对照。将缺测率独立输出，未许可资料不要发往外部评审模型。

**北辰练习**　假设两条标准证据只召回一条，但该条覆盖参考答案中三条断言里的两条。证据召回为 1/2，断言覆盖为 2/3。为缺测再加一列。

**局限**　模型评审受提示、模型及空分类影响

### 11　[ollama/ollama](https://github.com/ollama/ollama) · 在本机调用编码和生成

作者或维护组织 ollama　|　Go · 模型 HTTP 服务　|　MIT　|　96 分　|　[提交 58d821d7b2](https://github.com/ollama/ollama/commit/58d821d7b20f41fdc3f53c5e80f0d0eb7f8c4258)

Ollama 用本地服务暴露编码与生成接口，适合受控的小型实验

编码请求 → 上下文检查 → 返回向量 → 单独生成草稿

客户端的 EmbedRequest 能携带批量输入，EmbedResponse 的 embeddings 是二维数组。EmbedHandler 对关闭截断的请求检查上下文。生成接口有独立的负载与结果类型。编码失败时可以保留词法搜索，生成失败时仍可返回有权限的原文。

- [api/types.go · L787-L825](https://github.com/ollama/ollama/blob/58d821d7b20f41fdc3f53c5e80f0d0eb7f8c4258/api/types.go#L787-L825)　EmbedRequest / EmbedResponse
- [server/routes.go · L1320-L1344](https://github.com/ollama/ollama/blob/58d821d7b20f41fdc3f53c5e80f0d0eb7f8c4258/server/routes.go#L1320-L1344)　输入长度处理
- [server/routes.go · L2502-L2505](https://github.com/ollama/ollama/blob/58d821d7b20f41fdc3f53c5e80f0d0eb7f8c4258/server/routes.go#L2502-L2505)　接口注册
- [api/types.go · L1148-L1169](https://github.com/ollama/ollama/blob/58d821d7b20f41fdc3f53c5e80f0d0eb7f8c4258/api/types.go#L1148-L1169)　GenerateResponse

**阅读与运行**　先在本包执行 python -B -m app.local_model 的离线路径。真实模式需事先取得获准的本机编码和生成模型，按示例 README 配置变量后再测。不要把云端模型别名误当成离线权重。

**部署边界**　限制模型服务只在受控主机可见，核对模型来源、语种、维度、截断与出口策略。模型切换应与向量索引版本一起管理。

**北辰练习**　对照测试中的环回服务，模拟无向量和模型不可用。核验候选篡改或权限改变后不会回显旧草稿。

**局限**　安装服务不等于已有模型，网络出口和权重另核

### 12　[openai/openai-agents-python](https://github.com/openai/openai-agents-python) · 工具授权与执行分离

作者或维护组织 openai　|　Python · Agents SDK　|　MIT　|　93 分　|　[提交 3507c80d41](https://github.com/openai/openai-agents-python/commit/3507c80d4158f6bccab3db740eb330ed0e2fb3c8)

OpenAI Agents SDK 将代理、工具、追踪和人工批准放在运行循环中

工具提议 → 决定是否审批 → 按调用号关联 → 批准或拒绝

function_needs_approval 把工具、上下文、原始参数和调用 ID 交给审批判定。approvals_from_step 从步骤提取待审项。批准是一条具体调用的状态，不能把同名工具的下一次调用一并放行。这里阅读的是 SDK，随包单步示例直接使用 Responses 接口或合成输入。

- [src/agents/run_internal/tool_execution.py · L1434-L1445](https://github.com/openai/openai-agents-python/blob/3507c80d4158f6bccab3db740eb330ed0e2fb3c8/src/agents/run_internal/tool_execution.py#L1434-L1445)　function_needs_approval
- [src/agents/run_internal/approvals.py · L46-L60](https://github.com/openai/openai-agents-python/blob/3507c80d4158f6bccab3db740eb330ed0e2fb3c8/src/agents/run_internal/approvals.py#L46-L60)　approvals_from_step
- [src/agents/run_internal/tool_execution.py · L1640-L1662](https://github.com/openai/openai-agents-python/blob/3507c80d4158f6bccab3db740eb330ed0e2fb3c8/src/agents/run_internal/tool_execution.py#L1640-L1662)　按调用号关联

**阅读与运行**　在隔离环境按 README 安装 openai-agents。仅学习审批边界可以先运行本包 python -B -m app.agent，默认不发出网络请求。

**部署边界**　将待审项与业务操作键、主体和参数快照绑定。恢复时重查权限和签字人，失败时不将模型文字显示成业务回执。

**北辰练习**　交换两个摘要的确认记录，检查旧确认不能生成新申请。再验证审批员不得处理本人申请。

**局限**　框架批准不能替代企业主体校验

### 13　[modelcontextprotocol/python-sdk](https://github.com/modelcontextprotocol/python-sdk) · 工具协议与版本边界

作者或维护组织 modelcontextprotocol　|　Python · stdio · HTTP　|　MIT　|　93 分　|　[提交 528341bdd3](https://github.com/modelcontextprotocol/python-sdk/commit/528341bdd3b0a60b68823050865b18243e6c49ac)

官方 Python SDK 实现工具注册、能力协商、会话与传输

会话初始化 → 发现工具 → 发送请求 → 校验返回

ClientSession.call_tool 描述了结构化工具结果校验，服务端 MCPServer.call_tool 把操作交给工具管理器。当前快照保留的 fastmcp.py 是旧接口的迁移提示，直接导入会抛错。不能因为源文件还在，就认定旧接口仍可用。

- [src/mcp/server/fastmcp.py · L1-L16](https://github.com/modelcontextprotocol/python-sdk/blob/528341bdd3b0a60b68823050865b18243e6c49ac/src/mcp/server/fastmcp.py#L1-L16)　旧接口迁移提示
- [src/mcp/client/session.py · L1167-L1196](https://github.com/modelcontextprotocol/python-sdk/blob/528341bdd3b0a60b68823050865b18243e6c49ac/src/mcp/client/session.py#L1167-L1196)　ClientSession.call_tool
- [src/mcp/server/mcpserver/server.py · L597-L613](https://github.com/modelcontextprotocol/python-sdk/blob/528341bdd3b0a60b68823050865b18243e6c49ac/src/mcp/server/mcpserver/server.py#L597-L613)　服务端委派

**阅读与运行**　本包锁定 mcp 1.30.0，在安装扩展依赖的虚拟环境里执行 python -B -m app.mcp_demo。核对 approved 和工单号 1。主线 2.x 另开迁移分支验证。

**部署边界**　按用户绑定服务端身份。把可调用工具限制在只读查询，验证结构化响应、超时和超出可见范围的返回。迁移要同时核对导入路径、工具签名、异常及清理逻辑。

**北辰练习**　对照旧版 app/mcp_server.py 和主线 MCPServer。列出身份由谁提供、模型能改哪些参数、工具拒绝后界面显示什么。

**局限**　本项目锁定 1.x，默认分支的导入路径不同

### 14　[langchain-ai/langgraph](https://github.com/langchain-ai/langgraph) · 暂停并安全地恢复工作流

作者或维护组织 langchain-ai　|　Python · StateGraph　|　MIT　|　93 分　|　[提交 b792412387](https://github.com/langchain-ai/langgraph/commit/b792412387b682fae4e5468f39e197d6bafccd52)

LangGraph 拆分状态图、检查点和人工中断，支持长时间任务

编译状态图 → 保存检查点 → 中断等人 → 同一线程恢复

StateGraph.compile 接收检查点存储。interrupt 内部按调用顺序读取恢复值，缺少恢复输入则抛出 GraphInterrupt。恢复时节点可能从开头再执行，不能把不可重复的业务写入放在等待动作前面。

- [libs/langgraph/langgraph/graph/state.py · L1181-L1209](https://github.com/langchain-ai/langgraph/blob/b792412387b682fae4e5468f39e197d6bafccd52/libs/langgraph/langgraph/graph/state.py#L1181-L1209)　StateGraph.compile
- [libs/langgraph/langgraph/types.py · L976-L1021](https://github.com/langchain-ai/langgraph/blob/b792412387b682fae4e5468f39e197d6bafccd52/libs/langgraph/langgraph/types.py#L976-L1021)　中断示例
- [libs/langgraph/langgraph/types.py · L1094-L1117](https://github.com/langchain-ai/langgraph/blob/b792412387b682fae4e5468f39e197d6bafccd52/libs/langgraph/langgraph/types.py#L1094-L1117)　恢复值读取

**阅读与运行**　阅读 types.py 的最小图例，使用隔离环境安装与快照相配的 langgraph。用测试检查点启动一个图，第一次停在人工选择，第二次对同一 thread_id 传入 Command(resume=...)。

**部署边界**　生产环境将状态持久化并按主体限制 thread_id 访问，给外部写入独立的幂等键。图状态存储无法保证下游系统只写一次。

**北辰练习**　模拟服务在人工确认后立即重启，分别核验缺少恢复值、重复恢复以及用错会话三条路径。不要改变已有检查点对应的中断顺序。

**局限**　恢复会重新运行节点，外部写入应幂等

### 15　[temporalio/samples-python](https://github.com/temporalio/samples-python) · 跨等待点维护一致性

作者或维护组织 temporalio　|　Python · Temporal · uv　|　MIT　|　90 分　|　[提交 54c984d4dc](https://github.com/temporalio/samples-python/commit/54c984d4dc8456d29ced8c65304a61e0e4e6b41d)

Temporal 的 Python 样例展示消息处理、工作流状态与异步活动

消息进入 → 等待就绪 → 加锁并去重 → 完成后换代

ClusterManager 的 assign_nodes_to_job 在锁内先查已分配任务，再检查剩余节点并异步分配。await 处会把控制权交还运行时，其他消息可交错。进入下一段执行历史或退出前，示例等待所有处理器结束。

- [message_passing/safe_message_handlers/workflow.py · L100-L134](https://github.com/temporalio/samples-python/blob/54c984d4dc8456d29ced8c65304a61e0e4e6b41d/message_passing/safe_message_handlers/workflow.py#L100-L134)　锁内幂等检查
- [message_passing/safe_message_handlers/workflow.py · L228-L252](https://github.com/temporalio/samples-python/blob/54c984d4dc8456d29ced8c65304a61e0e4e6b41d/message_passing/safe_message_handlers/workflow.py#L228-L252)　处理器退出与换代
- [message_passing/safe_message_handlers/README.md · L1-L21](https://github.com/temporalio/samples-python/blob/54c984d4dc8456d29ced8c65304a61e0e4e6b41d/message_passing/safe_message_handlers/README.md#L1-L21)　运行说明

**阅读与运行**　准备隔离的 Temporal 开发服务和 uv。从仓库根目录分别运行 uv run message_passing/safe_message_handlers/worker.py 与同目录的 starter.py。观察重复作业名的处理。

**部署边界**　工作进程和编排服务分开管理。活动重试必须与接收端唯一键配套，保留任务历史和失败补偿渠道。只有一个本地事务时，可以先用轻量发件箱。

**北辰练习**　把作业名替换成租户内的申请编号。画出两个并发审批请求的交错过程，再用本包并发测试和发件箱演练验证只出现一个业务结果。

**局限**　单次调用不值得引入独立调度平台

## 其余仓库的筛选结论

- [pierpaolo28/Awesome-FDE-Roadmap](https://github.com/pierpaolo28/Awesome-FDE-Roadmap/blob/24d652e6fb63b71a418276b91e755161d5c0debf/README.md)　将应用工程、隔离环境部署及咨询沟通放进同一课程表。可借鉴之处为围绕离线资源清单写一页管理层简报。清单里的工具版本要逐一重核。

- [global-fde/awesome-fde-resources](https://github.com/global-fde/awesome-fde-resources/blob/27e98772e8e5f28c75c1abf5f508c869fb27740d/README.md)　社区按入门、实践、案例及工具整理二级索引。可借鉴之处为按行业找到原始出处后再记录结论。外链质量不一，避免把收藏当成验收。

- [adityatandon15/Forward-Deployed-Engineer-Full-Course](https://github.com/adityatandon15/Forward-Deployed-Engineer-Full-Course/blob/ba60fb84eff535e29457076b74b65a3eab8a800a/README.md)　Coder Army 课程的笔记与代码入口，首页主要指向视频列表。可借鉴之处为适合配合播放顺序搭建学习清单。仓库首页缺独立运行和验收说明，低优先级。

- [libaice/Awesome-FDE](https://github.com/libaice/Awesome-FDE/blob/b9135a9fbc61ef9bdf3faf31dc8dda4a692fa8c7/README.md)　按公司、行业和能力整理职业资料，便于比较不同岗位侧重点。可借鉴之处为抽取目标岗位的交付物和合作方。岗位随时变化，招聘情况以原始职位页为准。

- [goday-org/FDE-Handbook](https://github.com/goday-org/FDE-Handbook/blob/229db7b57e3362f3a66c3b757b1cb0c264e69535/README.md)　提供双语手册、章节源文件和编排为 PDF 的脚本说明。可借鉴之处为对照双语术语，整理交付评审议程。正文和编译脚本许可分开，不能混用。

- [rpraharaj/forward-deployed-engineer](https://github.com/rpraharaj/forward-deployed-engineer/blob/1e0a2c4b8ba20a3f388fca79db970ae6fabd2344/README.md)　角色任务包覆盖代码地图、需求、运行观察和复盘。可借鉴之处为先交出可验证的模块关系，再提出改动。需人工检查运行权限和可见数据。

- [aws-samples/aws-genai-llm-chatbot](https://github.com/aws-samples/aws-genai-llm-chatbot/blob/b7283c59ecf95dd3f0e7e2f9041b7cac26353ec0/README.md)　AWS 样例展示多模型问答、文档检索和基础设施的组合。可借鉴之处为把身份、检索与资源部署拆开检查。已归档，仅用于结构对照，勿作为新服务基线。

- [DataTalksClub/llm-zoomcamp](https://github.com/DataTalksClub/llm-zoomcamp/blob/7388cc29ebdc4a44132b9248d107138c8be32fe4/README.md)　课程把向量搜索、编排、评测、用户反馈与监控编成连续实验。可借鉴之处为先做脱机评测再做在线反馈面板。各期课程目录不同，需固定学习版本。

- [the-full-stack/fsdl-text-recognizer-2022-labs](https://github.com/the-full-stack/fsdl-text-recognizer-2022-labs/blob/485b963cb41d4df178ef6539c97233fed9e14085/readme.md)　2022 年 Full Stack Deep Learning 的手写段落识别实验覆盖模型和交付。可借鉴之处为沿数据、训练、服务梳理工程边界。历史课程，依赖和云服务接口须复核。

- [GoogleCloudPlatform/generative-ai](https://github.com/GoogleCloudPlatform/generative-ai/blob/69017b795d60521d5e404b2c2d87efc7726e3bce/README.md)　Google Cloud 的示例集合按任务提供模型和应用实验。可借鉴之处为把可复现的最小调用作为接入验收。先查地区、配额、认证和模型生命周期。

- [huggingface/sentence-transformers](https://github.com/huggingface/sentence-transformers/blob/4cb62d426e5d206b9d92fdaf5f330f85618da0d1/README.md)　Sentence Transformers 提供向量编码、稀疏表示和交叉编码排序能力。可借鉴之处为对同一题集对比重排前后的前五证据。模型权重、语种和运行成本各自评估。

- [langfuse/langfuse](https://github.com/langfuse/langfuse/blob/1d348f0e0abb5664811c7a7120637848194901df/README.md)　Langfuse 将追踪、评测与提示词版本关联，支持自建部署。可借鉴之处为用追踪号串联成本和失败样本。自建也要控制原文留存，企业目录另有许可。

- [langgenius/dify](https://github.com/langgenius/dify/blob/ead7dd517b80af90904a28d786d3d7d6d64bbb4f/README.md)　Dify 将工作流、工具、知识检索和会话应用组织到同一平台。可借鉴之处为先用流程验证需求，再决定定制边界。需管理连接器权限和模型凭证，部署前重核所用版本许可。

- [microsoft/ai-agents-for-beginners](https://github.com/microsoft/ai-agents-for-beginners/blob/f0de570ad689264df1af32b379bc1c1fce498363/README.md)　微软基础课程用多语言材料与笔记本讲解智能体设计。可借鉴之处为用固定题对比单工具与多步协作的效果。部分示例使用外部服务，版本与费用要确认。

- [NVIDIA/GenerativeAIExamples](https://github.com/NVIDIA/GenerativeAIExamples/blob/20729c2b259be8f6b5425f800528c7a96fa1ccb1/README.md)　NVIDIA 汇集本地推理、知识图谱检索、视觉及数据反馈工作流。可借鉴之处为把 GPU 规格、模型配额写入实施清单。先检查硬件、镜像和模型使用条件。

- [open-telemetry/opentelemetry-collector](https://github.com/open-telemetry/opentelemetry-collector/blob/f02144fe4c48417712f37d5659caa0ba657c249e/README.md)　Collector 接收、处理并导出多类运行信号。可借鉴之处为为请求耗时与模型调用统一追踪标识。组件成熟度各异，按数据类型校验脱敏和采样。

- [openai/openai-cookbook](https://github.com/openai/openai-cookbook/blob/06910fa712c9149e231940f2225b228e4743ab72/README.md)　OpenAI Cookbook 按任务提供示例和归档入口，含客户请求分流练习。可借鉴之处为抽出一条受控样例再补回归测试。归档配方可能已不适用，区分接口版本。

- [palantir/osdk-ts](https://github.com/palantir/osdk-ts/blob/3f6fba6e59e0660ea1af0c59f2183c85b83453af/README.md)　Palantir 的 TypeScript OSDK 说明客户端创建、授权和对象访问。可借鉴之处为先画对象、动作与身份的关系。具体使用依赖平台授权，不能据此推断内部岗位流程。

- [promptfoo/promptfoo](https://github.com/promptfoo/promptfoo/blob/15b41af8dd509410adedaa17012ab16168fdcf3a/README.md)　Promptfoo 用样例、模型配置和断言组织输出对比。可借鉴之处为把关键引用与拒答行为写成通过条件。语义质量仍需业务复核，使用合成输入。

- [qdrant/qdrant](https://github.com/qdrant/qdrant/blob/59dc45d1027ff33546093a6448b28a53d719544b/README.md)　Qdrant 使用独立服务管理向量、载荷和过滤。可借鉴之处为将租户字段和索引容量同时纳入设计。多一份数据需要同步更新和撤权。

- [anthropics/claude-cookbooks](https://github.com/anthropics/claude-cookbooks/blob/6456e20168a6041444f863c702f8b742497b27a1/README.md)　Claude Cookbooks 汇集工具接入、多模态与进阶调用示例。可借鉴之处为相同输入对照模型适配层与业务规则。示例调用可能收费，缺少本项目的鉴权层。
