"""阅读记录只保留指针和自己的分析。每章四个节点表示对该材料的解读。"""
focus = {}
def entry(i,chain,analysis,trial,deploy,action,*links):
    focus[i]=dict(chain=chain.split('>'),analysis=analysis,trial=trial,deployment=deploy,exercise=action,links=links)
entry(0,'跟岗记录>选最小任务>进入真实入口>看二次使用',
'范冰在第 2 章讨论如何让验证接触真实工作，在第 4 章把上线后的使用、质量评估与组织支持分开。把这两章放在一起读，能发现一个容易丢掉的分母。参加过演示的人数和之后自己完成工作的用户数不能混算。',
'文档型资料。先画出员工找制度的旧路径，再标出助手替代的步骤。列出仍需打开其他系统的操作。',
'没有软件服务要部署。落地时先选一个部门，在原有工作入口放置试点，并指定能撤回错误条文的负责人。',
'以 lin 连续两周的合成使用记录为例，分开报告受邀、首次有效咨询、再次使用与通过人工复核的人数。给出未复用的三种可能原因。',
('02-第2章-解决正确的问题.md',107,126,'部署范围'),('04-第4章-激活部署.md',9,20,'首次有效使用'),('04-第4章-激活部署.md',41,68,'部署后评估'))
entry(1,'识别需求>选技术>验证效果>验证运维',
'Amit Shekhar 的阶段表把调研和系统设计放在不同位置。沿第 5、8、12 步跳读，可把检索质量、签收证据和资源限制串在一起。技术学习次序不等于项目执行顺序，例如预算和驻留区域必须在原型前确认。',
'这是单页路线图，先打开阶段表，针对一个目标回读对应小节，无需安装软件。外部课程需要单独验证。',
'转成团队能力清单时，按客户数据可用性和部署网络重新排课。保留会影响方案选择的约束及来源。',
'写一张“报销材料问答”任务卡。把可答题、无依据题、跨部门题各给一例，标明谁复核、何时停止试点。',
('README.md',69,84,'交付阶段表'),('README.md',194,215,'检索学习入口'),('README.md',279,289,'评测与观察'),('README.md',343,361,'系统设计'))
entry(4,'缩小试点>明确条件>检查证明>作出决定',
'《从 POC 到生产》把演示可行、试点可用、有人接管拆成不同承诺。配套表单把证据列放到检查项旁，便于会前识别“通过标准写了、材料还没人交”的项目。',
'浏览 Markdown 即可。若需在本地查看站点，先核对 package.json 和依赖脚本，仓库给出的开发入口为 npm ci 与 npm run dev。',
'知识站点与客户数据应分开发布。客户姓名、样本和正式签收单存放在受控系统，公开手册只保留空表。',
'把第 6 章 W8 的每条放行条件映射到版本、证据编号、责任人和失效时间。让另一位同事只依靠表单复述决议。',
('docs/02-交付方法论/POC到生产.md',36,69,'两道放行条件'),('docs/02-交付方法论/POC到生产.md',98,112,'交接责任'),('docs/08-工具箱与清单/POC验收表.md',14,40,'验收表与会议'))
entry(8,'效果达标>运行就绪>具名接管>复查采用',
'许良在第 8 章分别处理效果、运行和责任，第 15 章继续追问上线后为何没人用。工程评审可以由此形成两条独立结论。技术负责人签署故障恢复能力，业务负责人在观察期后评估采用和收益。',
'直接按链接读中文章节。用两张不同颜色的便签标出“能可靠使用”和“有人持续使用”的证据。',
'手册无需安装。在值班表安排主备人员，在签收单注明完整统计月的补验日期。商业场景引用原作前核对作者条款。',
'设计一次反向演示，要求客户独立发布新制度、撤回错误版并解释旧链接为何不可用。记录所有必须由开发者代办的步骤。',
('zh/二部-从发现到生产/第08章-什么时候可以上线.md',27,79,'上线责任'),('zh/四部-采用与移交/第15章-上线了为什么没人用.md',101,155,'采用与度量'))
entry(10,'原始事件>业务去重>切分观测窗>计算放行状态',
'baseline.py 的 deduplicate 以业务事实识别换号重发，字段不足时收紧合并规则。local_day 负责属地日期。gates 比较原始分子分母，缺少必要观测时保留 INSUFFICIENT。若把缺失写为 0，审批人会把没有测试过的负例误认成零泄露。',
'Python 3.10+，在核对源码及合成数据后，从仓库根目录运行 python3 examples/capstone/baseline.py --json。先对照订单和事件字段，手工复算一个窗口。',
'离线计算脚本可在受控评审任务执行。冻结输入哈希、脚本版本和观察时间，禁止用其他工厂或旧策略的结果替代试点范围。',
'删除一个业务类型的所有已复核样本，推演哪一项无法判定。给北辰的跨部门负例也设“没有样本即不放行”的规则。',
('examples/capstone/baseline.py',101,155,'local_day 与 deduplicate'),('examples/capstone/baseline.py',329,370,'gates 的三态判定'),('examples/capstone/README.md',14,33,'窗口与分母'),('appendix/templates.md',1,30,'证据包'))
entry(3,'脱敏记录>过滤旧条目>列出缺口>交接待办',
'deliverySummary 对业务切片归一化，跳过被更晚记录取代的成果。它分别标示证据不全、尚未度量和等待确认，返回第一个建议动作。这个函数的输入已经过整理，输出只是跟进行动，不具备签字鉴权能力。测试还检查私密原文没有混入交接摘要。',
'先看测试如何在临时 HOME 中隔离样本。在独立工作副本检查 package.json 和测试代码后，可用 node --test test/handoff-open-work.test.js 观察预期行为。不要自动安装仓库中的技能。',
'将项目记录按客户隔离，导出前剥离内部备注和凭证。正式验收决定另存于能验证签字人的系统，不让摘要代替审批。',
'用同一试点的旧版与新版成果测试重复计数。将“已报告但未签收”放入本周遗留项，再核对交接材料无隐私内容。',
('bin/lib/delivery-gaps.js',6,37,'deliverySummary'),('test/handoff-open-work.test.js',19,34,'交接测试'),('package.json',5,16,'命令与测试入口'))
entry(5,'解析采购单>业务员批准>核对副本>确认或等待',
'应用 26 中 Workflow.pull 只交出可写或待确认的订单，Connector.write 先按键查询副本。已发出但副本还没追上的订单暂缓重试。收到明确拒绝则退回处理。把“结果未知”和“下游拒绝”分开，是防止重复采购的关键。',
'进入 apps/26-legacy-erp 后，示例说明给出 python3 app.py 和 python3 -m unittest -v。默认模拟模型与 ERP，可先阅读丢回执测试。不要填入真实采购数据。',
'部署到客户网络前，确认副本的同步水位、业务唯一键、月结冻结规则和对账权限。仅靠等待副本追平不能证明真实 ERP 必然只写一次。',
'运行本包 python -B -m app.workflow。对照本地发件箱和接收端唯一键，解释已产生回执但发送端崩溃时由谁消重。',
('apps/26-legacy-erp/step4_request_path.py',77,94,'Workflow.approve / pull'),('apps/26-legacy-erp/step4_request_path.py',121,146,'Connector.write'),('apps/26-legacy-erp/test_app.py',53,90,'丢回执与冻结测试'),('apps/26-legacy-erp/README.md',7,19,'运行入口'))
entry(14,'身份声明>附带授权检索>整理引用>核对原文访问',
'run_search_approach 从身份声明取出访问令牌。Approach.build_filter 负责类别，search 另传 query_source_authorization。下载时 check_path_auth 再区分共享文件与用户文件。只把类别当访问控制，会丢失主体和文件路径的关系。',
'先读 docs/login_and_acl.md。上游本地开发仍依赖已配置的 Azure 资源，按 README 完成环境配置后可用 app/start.ps1 或 app/start.sh。azd up 会创建云资源并产生费用。',
'先在独立订阅验证登录、文档级访问控制及存储身份映射。查清索引与原件的权限更新延迟，默认设置不能直接充当生产保证。',
'让两个部门拥有同名不同内容的文件。逐个核对检索结果、引用和原件，若原件权限发生变化应立即停止展示。第 5 章本地演示不提供外部下载地址。',
('app/backend/approaches/chatreadretrieveread.py',318,375,'run_search_approach'),('app/backend/approaches/approach.py',277,326,'类别与请求授权'),('app/backend/core/authentication.py',192,233,'check_path_auth'),('docs/login_and_acl.md',1,25,'授权指南'))
entry(31,'向量查询>近似搜索>候选耗尽>续扫或停止',
'hnswgettuple 在候选耗尽后检查迭代开关、可继续搜索的候选、扫描规模与内存预算。预算允许时调用 ResumeScanItems，否则只能消耗已保留的结果。加上严格元数据过滤后，LIMIT 5 并不保证一定填满五条。',
'在隔离 PostgreSQL 安装兼容扩展，再由迁移角色执行 CREATE EXTENSION vector。先用精确检索建立真值，再在同一份数据上试验 HNSW。具体默认值按安装版核对。',
'由应用角色执行带租户和部门限制的查询。上线前按部门大小分组，比较召回、尾延迟和内存，保留精确路径作对照。随包 SQL 使用独立实验表，未默认建立 HNSW。',
'挑选可见文档占比很低的部门，比较精确与近似检索的缺额。候选不足时应记录缺额或改选查询计划，不应放宽权限。',
('src/hnswscan.c',26,91,'GetScanItems 与 ResumeScanItems'),('src/hnswscan.c',254,293,'继续扫描条件'),('README.md',884,914,'结果数量与版本差异'),('LICENSE',1,20,'许可原文'))
entry(16,'参考答案>上下文拼接>逐条归因>汇总或缺测',
'ContextRecall.ascore 检查输入，拼接检索文本，让评审模型判断参考答案中的陈述能否得到支持，再取归因结果的比例。没有分类时返回 NaN。这个分数和按文档 ID 计算的 Recall@5 回答不同问题，不能合并成一项指标。',
'核过依赖后在隔离环境安装 ragas，运行 ragas quickstart rag_eval 生成实验骨架。接评审模型前，用两条合成证据手算下面的反例。',
'把评审作为异步离线任务，保留评审模板、版本、成本和人工对照。将缺测率独立输出，未许可资料不要发往外部评审模型。',
'假设两条标准证据只召回一条，但该条覆盖参考答案中三条断言里的两条。证据召回为 1/2，断言覆盖为 2/3。为缺测再加一列。',
('src/ragas/metrics/collections/context_recall/metric.py',82,129,'ContextRecall.ascore'),('src/ragas/metrics/collections/context_precision/metric.py',81,140,'排序敏感的精确度'))
entry(26,'编码请求>上下文检查>返回向量>单独生成草稿',
'客户端的 EmbedRequest 能携带批量输入，EmbedResponse 的 embeddings 是二维数组。EmbedHandler 对关闭截断的请求检查上下文。生成接口有独立的负载与结果类型。编码失败时可以保留词法搜索，生成失败时仍可返回有权限的原文。',
'先在本包执行 python -B -m app.local_model 的离线路径。真实模式需事先取得获准的本机编码和生成模型，按示例 README 配置变量后再测。不要把云端模型别名误当成离线权重。',
'限制模型服务只在受控主机可见，核对模型来源、语种、维度、截断与出口策略。模型切换应与向量索引版本一起管理。',
'对照测试中的环回服务，模拟无向量和模型不可用。核验候选篡改或权限改变后不会回显旧草稿。',
('api/types.go',787,825,'EmbedRequest / EmbedResponse'),('server/routes.go',1320,1344,'输入长度处理'),('server/routes.go',2502,2505,'接口注册'),('api/types.go',1148,1169,'GenerateResponse'))
entry(28,'工具提议>决定是否审批>按调用号关联>批准或拒绝',
'function_needs_approval 把工具、上下文、原始参数和调用 ID 交给审批判定。approvals_from_step 从步骤提取待审项。批准是一条具体调用的状态，不能把同名工具的下一次调用一并放行。这里阅读的是 SDK，随包单步示例直接使用 Responses 接口或合成输入。',
'在隔离环境按 README 安装 openai-agents。仅学习审批边界可以先运行本包 python -B -m app.agent，默认不发出网络请求。',
'将待审项与业务操作键、主体和参数快照绑定。恢复时重查权限和签字人，失败时不将模型文字显示成业务回执。',
'交换两个摘要的确认记录，检查旧确认不能生成新申请。再验证审批员不得处理本人申请。',
('src/agents/run_internal/tool_execution.py',1434,1445,'function_needs_approval'),('src/agents/run_internal/approvals.py',46,60,'approvals_from_step'),('src/agents/run_internal/tool_execution.py',1640,1662,'按调用号关联'))
entry(24,'会话初始化>发现工具>发送请求>校验返回',
'ClientSession.call_tool 描述了结构化工具结果校验，服务端 MCPServer.call_tool 把操作交给工具管理器。当前快照保留的 fastmcp.py 是旧接口的迁移提示，直接导入会抛错。不能因为源文件还在，就认定旧接口仍可用。',
'本包锁定 mcp 1.30.0，在安装扩展依赖的虚拟环境里执行 python -B -m app.mcp_demo。核对 approved 和工单号 1。主线 2.x 另开迁移分支验证。',
'按用户绑定服务端身份。把可调用工具限制在只读查询，验证结构化响应、超时和超出可见范围的返回。迁移要同时核对导入路径、工具签名、异常及清理逻辑。',
'对照旧版 app/mcp_server.py 和主线 MCPServer。列出身份由谁提供、模型能改哪些参数、工具拒绝后界面显示什么。',
('src/mcp/server/fastmcp.py',1,16,'旧接口迁移提示'),('src/mcp/client/session.py',1167,1196,'ClientSession.call_tool'),('src/mcp/server/mcpserver/server.py',597,613,'服务端委派'))
entry(20,'编译状态图>保存检查点>中断等人>同一线程恢复',
'StateGraph.compile 接收检查点存储。interrupt 内部按调用顺序读取恢复值，缺少恢复输入则抛出 GraphInterrupt。恢复时节点可能从开头再执行，不能把不可重复的业务写入放在等待动作前面。',
'阅读 types.py 的最小图例，使用隔离环境安装与快照相配的 langgraph。用测试检查点启动一个图，第一次停在人工选择，第二次对同一 thread_id 传入 Command(resume=...)。',
'生产环境将状态持久化并按主体限制 thread_id 访问，给外部写入独立的幂等键。图状态存储无法保证下游系统只写一次。',
'模拟服务在人工确认后立即重启，分别核验缺少恢复值、重复恢复以及用错会话三条路径。不要改变已有检查点对应的中断顺序。',
('libs/langgraph/langgraph/graph/state.py',1181,1209,'StateGraph.compile'),('libs/langgraph/langgraph/types.py',976,1021,'中断示例'),('libs/langgraph/langgraph/types.py',1094,1117,'恢复值读取'))
entry(34,'消息进入>等待就绪>加锁并去重>完成后换代',
'ClusterManager 的 assign_nodes_to_job 在锁内先查已分配任务，再检查剩余节点并异步分配。await 处会把控制权交还运行时，其他消息可交错。进入下一段执行历史或退出前，示例等待所有处理器结束。',
'准备隔离的 Temporal 开发服务和 uv。从仓库根目录分别运行 uv run message_passing/safe_message_handlers/worker.py 与同目录的 starter.py。观察重复作业名的处理。',
'工作进程和编排服务分开管理。活动重试必须与接收端唯一键配套，保留任务历史和失败补偿渠道。只有一个本地事务时，可以先用轻量发件箱。',
'把作业名替换成租户内的申请编号。画出两个并发审批请求的交错过程，再用本包并发测试和发件箱演练验证只出现一个业务结果。',
('message_passing/safe_message_handlers/workflow.py',100,134,'锁内幂等检查'),('message_passing/safe_message_handlers/workflow.py',228,252,'处理器退出与换代'),('message_passing/safe_message_handlers/README.md',1,21,'运行说明'))
