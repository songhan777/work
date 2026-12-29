# 36 个仓库的适用性对比

2026 年 12 月 29 日以 GitHub 搜索、公开 REST API、Git 远端 HEAD 和固定提交文件交叉核对。检索词包括 forward deployed engineer、forward deployed engineering、FDE 前线部署工程师，另按组织和技术方向回查关联仓库。去掉同名转向和无关缩写，保留 13 个岗位与交付仓库、23 个工程项目，抽读 92 份文件。对其中 4 个方法型仓库和 11 个具备代码的仓库做重点分析。没有把第三方代码下载运行，也没有把外部样例的结果当成本项目实测。

维护主体采用仓库 owner。星标和分叉是采集时点快照。最近活动取 API 的 pushed_at（UTC），可能包括非主分支。源文件另以 HEAD 的完整提交号固定。内容型仓库重在任务、示例和证据，框架型仓库重在实际调用和异常路径。许可一栏保留 API 标识并结合已读原文标出例外，缺失许可不推定可复用。

相关性、生产适用、技术完整、可操作性、文档、维护、社区和许可依次占 20%、20%、15%、15%、10%、10%、5%、5%。每项 1～5 级，按权重乘以等级除以 5 求和。前五项由本手册评定，1 表示仅有线索，3 表示有可理解的方法或局部示例，5 表示能直接支撑该项任务并给出清楚边界，2 与 4 用于相邻档之间。文档项目的操作性看练习和复核步骤。

维护按近 30、90、180、365 日和更久依次记 5、4、3、2、1，归档统一记 1。社区从 1 起，每同时达到一组 Stars / Forks 加 1，四组为 50/10、300/50、2,000/200、10,000/1,000。许可明确记 5，原创与收录分离记 4，多种目录条款记 3，非商业限制记 2，未确认记 1。单项分值可在卡片或对比表复算。总分相同按清单编号排序。

推荐次序另看当前任务。先读用于建立岗位判断，精研用于复核具体实现，按需用于补工具短板，对照用于历史材料或证据较弱的入口。评分不构成供应商背书、安全认证或客户生产验收。每个深读的流程节点是编辑对证据的归纳，实操步骤按上游说明或本手册设计，运行前请检查依赖、数据权限和费用。

## 先按任务比较

需要中文现场方法时，范冰侧重激活，许良侧重责任交接，VanGong1999 便于组织评审。需要可复算练习时，yeasy 的输入和门槛更明确。需要故障实验时，Cookbook 26 更贴近丢失回执。

已有 PostgreSQL 时先量 pgvector，想独立扩缩容再对照 Qdrant。工作流有多轮人工等待时看 LangGraph，跨进程消息交错和重放时看 Temporal。单库原子操作可保留 SQLite。

## 全量评分（前八个数字列为各项原始等级）

| # | 仓库与快照 | 相关性 | 生产适用 | 技术完整 | 可操作性 | 文档 | 维护 | 社区 | 许可 | 综合 | Stars / Forks | 最近推送 UTC | 许可提示 | 方向与难度 | 取舍 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|---|---|---|
| 1 | [ollama/ollama](https://github.com/ollama/ollama/blob/58d821d7b20f41fdc3f53c5e80f0d0eb7f8c4258/README.md) | 4 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 96 | 191,771 / 19,972 | 2026-12-29 | MIT | 知识检索 · 进阶 | 把向量错误与草稿失败各自降级。安装服务不等于已有模型，网络出口和权重另核 |
| 2 | [langchain-ai/langgraph](https://github.com/langchain-ai/langgraph/blob/b792412387b682fae4e5468f39e197d6bafccd52/README.md) | 4 | 5 | 5 | 4 | 5 | 5 | 5 | 5 | 93 | 46,930 / 8,202 | 2026-12-29 | MIT | 智能体 · 深入 | 把等待用户决定和写入副作用分开。恢复会重新运行节点，外部写入应幂等 |
| 3 | [modelcontextprotocol/python-sdk](https://github.com/modelcontextprotocol/python-sdk/blob/528341bdd3b0a60b68823050865b18243e6c49ac/README.md) | 4 | 5 | 5 | 4 | 5 | 5 | 5 | 5 | 93 | 25,311 / 4,337 | 2026-12-23 | MIT | 智能体 · 进阶 | 先限制工具清单，再独立做业务授权。本项目锁定 1.x，默认分支的导入路径不同 |
| 4 | [openai/openai-agents-python](https://github.com/openai/openai-agents-python/blob/3507c80d4158f6bccab3db740eb330ed0e2fb3c8/README.md) | 4 | 5 | 5 | 4 | 5 | 5 | 5 | 5 | 93 | 31,641 / 5,323 | 2026-12-29 | MIT | 智能体 · 进阶 | 逐次绑定审批对象和工具参数。框架批准不能替代企业主体校验 |
| 5 | [pgvector/pgvector](https://github.com/pgvector/pgvector/blob/e0ad4e01eb0177d3f2506463f80a28d244bf8779/README.md) | 4 | 5 | 5 | 4 | 5 | 5 | 5 | 5 | 93 | 24,141 / 1,450 | 2026-12-26 | PostgreSQL 许可文本 | 知识检索 · 深入 | 对过滤后的候选测召回，再选索引。扫描上限与版本影响返回条数 |
| 6 | [suboss87/FDEOps](https://github.com/suboss87/FDEOps/blob/7ff62aaa8613fc88bed0bcb7a819c111381b49a0/README.md) | 5 | 4 | 5 | 5 | 4 | 5 | 3 | 5 | 92 | 788 / 93 | 2026-12-28 | MIT | 现场工具 · 进阶 | 区分已报告、已测量和已验收的结果。记录摘要本身不验证签字权限 |
| 7 | [Azure-Samples/azure-search-openai-demo](https://github.com/Azure-Samples/azure-search-openai-demo/blob/9e8fe4299478c9d9512028e8483581bc79ab577d/README.md) | 4 | 5 | 5 | 4 | 5 | 5 | 4 | 5 | 92 | 7,814 / 5,463 | 2026-12-24 | MIT | 企业应用 · 深入 | 分别验证分类过滤、检索权限和文件访问。依赖云资源，部署计费且授权需要另配 |
| 8 | [langfuse/langfuse](https://github.com/langfuse/langfuse/blob/1d348f0e0abb5664811c7a7120637848194901df/README.md) | 4 | 5 | 5 | 4 | 5 | 5 | 5 | 3 | 91 | 39,163 / 4,550 | 2026-12-29 | 主体 MIT Expat · EE 目录另约 | 评测运维 · 深入 | 用追踪号串联成本和失败样本。自建也要控制原文留存，企业目录另有许可 |
| 9 | [priyankavergadia/fde-cookbook](https://github.com/priyankavergadia/fde-cookbook/blob/c155398f0454a848bc5672d2ef97a9035a78e7a2/README.md) | 5 | 4 | 5 | 5 | 5 | 5 | 3 | 1 | 90 | 484 / 141 | 2026-12-28 | API 未识别许可，按阅读处理 | 交付实训 · 进阶 | 用丢回执实验解释重复写入的代价。教学用内存实现没有真实跨系统事务 |
| 10 | [temporalio/samples-python](https://github.com/temporalio/samples-python/blob/54c984d4dc8456d29ced8c65304a61e0e4e6b41d/README.md) | 4 | 4 | 5 | 5 | 5 | 5 | 3 | 5 | 90 | 384 / 133 | 2026-12-22 | MIT | 智能体 · 深入 | 分离状态变更、外部活动及恢复路径。单次调用不值得引入独立调度平台 |
| 11 | [yeasy/forward_deployed_engineering_guide](https://github.com/yeasy/forward_deployed_engineering_guide/blob/e5efd6e02d84db2c7f3a27f95d485c57e78df396/README.md) | 5 | 4 | 5 | 5 | 5 | 5 | 2 | 1 | 89 | 68 / 10 | 2026-12-28 | 未核到根许可，按阅读处理 | 交付实训 · 进阶 | 区分未观察、未通过和通过三种结论。试点分母和阈值只适用于对应练习 |
| 12 | [huggingface/sentence-transformers](https://github.com/huggingface/sentence-transformers/blob/4cb62d426e5d206b9d92fdaf5f330f85618da0d1/README.md) | 4 | 4 | 5 | 4 | 5 | 5 | 5 | 5 | 89 | 19,438 / 3,208 | 2026-12-28 | Apache-2.0 | 知识检索 · 进阶 | 对同一题集对比重排前后的前五证据。模型权重、语种和运行成本各自评估 |
| 13 | [langgenius/dify](https://github.com/langgenius/dify/blob/ead7dd517b80af90904a28d786d3d7d6d64bbb4f/README.md) | 4 | 4 | 5 | 4 | 5 | 5 | 5 | 5 | 89 | 163,893 / 26,034 | 2026-12-29 | Apache-2.0 | 企业应用 · 进阶 | 先用流程验证需求，再决定定制边界。需管理连接器权限和模型凭证，部署前重核所用版本许可 |
| 14 | [VanGong1999/FDE](https://github.com/VanGong1999/FDE/blob/5c802f73be61065f19d25ffd2cbd044bddf646e6/README.md) | 5 | 4 | 4 | 4 | 5 | 5 | 3 | 4 | 87 | 580 / 92 | 2026-12-28 | 原创 MIT · 收录材料另核 | 现场方法 · 入门 | 对每个放行条件指定证据和签字人。外部文章与原创内容的许可不同 |
| 15 | [vibrantlabsai/ragas](https://github.com/vibrantlabsai/ragas/blob/8c63f10d500c44efbf24fdb9e2920de2104c321c/README.md) | 4 | 4 | 5 | 4 | 5 | 4 | 5 | 5 | 87 | 16,717 / 1,996 | 2026-11-14 | Apache-2.0 | 评测运维 · 进阶 | 把证据覆盖与生成质量拆开打分。模型评审受提示、模型及空分类影响 |
| 16 | [qdrant/qdrant](https://github.com/qdrant/qdrant/blob/59dc45d1027ff33546093a6448b28a53d719544b/README.md) | 4 | 4 | 5 | 4 | 4 | 5 | 5 | 5 | 87 | 36,215 / 2,985 | 2026-12-29 | Apache-2.0 | 知识检索 · 深入 | 将租户字段和索引容量同时纳入设计。多一份数据需要同步更新和撤权 |
| 17 | [open-telemetry/opentelemetry-collector](https://github.com/open-telemetry/opentelemetry-collector/blob/f02144fe4c48417712f37d5659caa0ba657c249e/README.md) | 3 | 5 | 5 | 4 | 4 | 5 | 4 | 5 | 86 | 7,934 / 2,446 | 2026-12-29 | Apache-2.0 | 评测运维 · 深入 | 为请求耗时与模型调用统一追踪标识。组件成熟度各异，按数据类型校验脱敏和采样 |
| 18 | [openai/openai-cookbook](https://github.com/openai/openai-cookbook/blob/06910fa712c9149e231940f2225b228e4743ab72/README.md) | 4 | 3 | 4 | 5 | 5 | 5 | 5 | 5 | 85 | 78,808 / 13,255 | 2026-12-29 | MIT | 交付实训 · 进阶 | 抽出一条受控样例再补回归测试。归档配方可能已不适用，区分接口版本 |
| 19 | [promptfoo/promptfoo](https://github.com/promptfoo/promptfoo/blob/15b41af8dd509410adedaa17012ab16168fdcf3a/README.md) | 4 | 4 | 4 | 4 | 4 | 5 | 5 | 5 | 84 | 28,973 / 3,199 | 2026-12-28 | MIT | 评测运维 · 进阶 | 把关键引用与拒答行为写成通过条件。语义质量仍需业务复核，使用合成输入 |
| 20 | [anthropics/claude-cookbooks](https://github.com/anthropics/claude-cookbooks/blob/6456e20168a6041444f863c702f8b742497b27a1/README.md) | 4 | 3 | 4 | 4 | 5 | 5 | 5 | 5 | 82 | 56,967 / 7,015 | 2026-12-22 | MIT | 交付实训 · 进阶 | 相同输入对照模型适配层与业务规则。示例调用可能收费，缺少本项目的鉴权层 |
| 21 | [rpraharaj/forward-deployed-engineer](https://github.com/rpraharaj/forward-deployed-engineer/blob/1e0a2c4b8ba20a3f388fca79db970ae6fabd2344/README.md) | 5 | 3 | 4 | 4 | 4 | 5 | 2 | 5 | 81 | 53 / 16 | 2026-12-23 | MIT | 现场工具 · 进阶 | 先交出可验证的模块关系，再提出改动。需人工检查运行权限和可见数据 |
| 22 | [microsoft/ai-agents-for-beginners](https://github.com/microsoft/ai-agents-for-beginners/blob/f0de570ad689264df1af32b379bc1c1fce498363/README.md) | 3 | 3 | 4 | 5 | 5 | 5 | 5 | 5 | 81 | 84,304 / 27,629 | 2026-12-19 | MIT | 交付实训 · 入门 | 用固定题对比单工具与多步协作的效果。部分示例使用外部服务，版本与费用要确认 |
| 23 | [DataTalksClub/llm-zoomcamp](https://github.com/DataTalksClub/llm-zoomcamp/blob/7388cc29ebdc4a44132b9248d107138c8be32fe4/README.md) | 4 | 3 | 4 | 5 | 5 | 5 | 4 | 1 | 80 | 8,010 / 1,487 | 2026-12-27 | 未确认许可，按阅读处理 | 交付实训 · 进阶 | 先做脱机评测再做在线反馈面板。各期课程目录不同，需固定学习版本 |
| 24 | [amitshekhariitbhu/forward-deployed-engineer-roadmap](https://github.com/amitshekhariitbhu/forward-deployed-engineer-roadmap/blob/c2a15a55aff62b8c7e73fc4caa486d5a85790eed/README.md) | 5 | 3 | 3 | 3 | 5 | 5 | 3 | 5 | 78 | 1,933 / 294 | 2026-12-29 | Apache-2.0 | 岗位路线 · 入门 | 从验收动作倒推需要先补的能力。跨度较大，须另做真实集成练习 |
| 25 | [GoogleCloudPlatform/generative-ai](https://github.com/GoogleCloudPlatform/generative-ai/blob/69017b795d60521d5e404b2c2d87efc7726e3bce/README.md) | 3 | 3 | 4 | 4 | 4 | 5 | 5 | 5 | 76 | 18,190 / 4,575 | 2026-12-28 | Apache-2.0 | 企业应用 · 进阶 | 把可复现的最小调用作为接入验收。先查地区、配额、认证和模型生命周期 |
| 26 | [NVIDIA/GenerativeAIExamples](https://github.com/NVIDIA/GenerativeAIExamples/blob/20729c2b259be8f6b5425f800528c7a96fa1ccb1/README.md) | 3 | 4 | 4 | 3 | 4 | 5 | 4 | 5 | 76 | 4,262 / 1,110 | 2026-12-07 | Apache-2.0 | 企业应用 · 深入 | 把 GPU 规格、模型配额写入实施清单。先检查硬件、镜像和模型使用条件 |
| 27 | [pierpaolo28/Awesome-FDE-Roadmap](https://github.com/pierpaolo28/Awesome-FDE-Roadmap/blob/24d652e6fb63b71a418276b91e755161d5c0debf/README.md) | 5 | 3 | 4 | 3 | 4 | 3 | 3 | 5 | 75 | 1,860 / 304 | 2026-09-13 | MIT | 岗位路线 · 进阶 | 围绕离线资源清单写一页管理层简报。清单里的工具版本要逐一重核 |
| 28 | [RichardXu001/the-fde-handbook](https://github.com/RichardXu001/the-fde-handbook/blob/c6da668830478423bcd7880383dcfebb1b9816fd/README.md) | 5 | 4 | 4 | 3 | 4 | 3 | 2 | 2 | 75 | 159 / 24 | 2026-09-10 | 许良著作权 · 有商业限制 | 现场方法 · 入门 | 把移交改成客户独立操作的复验。作者经验需现场验证，商业使用须另获许可 |
| 29 | [palantir/osdk-ts](https://github.com/palantir/osdk-ts/blob/3f6fba6e59e0660ea1af0c59f2183c85b83453af/README.md) | 4 | 4 | 4 | 3 | 4 | 5 | 2 | 1 | 74 | 132 / 105 | 2026-12-19 | 未确认许可，按阅读处理 | 企业应用 · 深入 | 先画对象、动作与身份的关系。具体使用依赖平台授权，不能据此推断内部岗位流程 |
| 30 | [xdash/FDE-the-Guidance-Book-of-Forward-Deployed-Engineer](https://github.com/xdash/FDE-the-Guidance-Book-of-Forward-Deployed-Engineer/blob/d733312218653dff819a8c9e1fad49ced2f53266/README.md) | 5 | 3 | 3 | 3 | 4 | 4 | 4 | 2 | 72 | 5,959 / 715 | 2026-11-02 | 范冰著作权 · 非商业分享限制 | 现场方法 · 入门 | 把首日使用行为写成验证任务。经验叙事不能替代客户数据或授权 |
| 31 | [goday-org/FDE-Handbook](https://github.com/goday-org/FDE-Handbook/blob/229db7b57e3362f3a66c3b757b1cb0c264e69535/README.md) | 5 | 3 | 3 | 3 | 4 | 2 | 2 | 3 | 67 | 62 / 20 | 2026-05-20 | 编译器 MIT · 正文 CC BY-NC-SA 4.0 | 现场方法 · 入门 | 对照双语术语，整理交付评审议程。正文和编译脚本许可分开，不能混用 |
| 32 | [the-full-stack/fsdl-text-recognizer-2022-labs](https://github.com/the-full-stack/fsdl-text-recognizer-2022-labs/blob/485b963cb41d4df178ef6539c97233fed9e14085/readme.md) | 3 | 3 | 4 | 4 | 4 | 1 | 3 | 5 | 66 | 533 / 267 | 2024-01-17 | MIT | 交付实训 · 进阶 | 沿数据、训练、服务梳理工程边界。历史课程，依赖和云服务接口须复核 |
| 33 | [global-fde/awesome-fde-resources](https://github.com/global-fde/awesome-fde-resources/blob/27e98772e8e5f28c75c1abf5f508c869fb27740d/README.md) | 5 | 2 | 3 | 2 | 4 | 3 | 3 | 5 | 65 | 394 / 67 | 2026-08-04 | CC-BY-4.0 | 岗位路线 · 入门 | 按行业找到原始出处后再记录结论。外链质量不一，避免把收藏当成验收 |
| 34 | [aws-samples/aws-genai-llm-chatbot](https://github.com/aws-samples/aws-genai-llm-chatbot/blob/b7283c59ecf95dd3f0e7e2f9041b7cac26353ec0/README.md) | 3 | 4 | 3 | 3 | 3 | 1 | 3 | 5 | 62 | 1,396 / 432 | 2026-06-30 | MIT-0 | 企业应用 · 深入 | 把身份、检索与资源部署拆开检查。已归档，仅用于结构对照，勿作为新服务基线 |
| 35 | [libaice/Awesome-FDE](https://github.com/libaice/Awesome-FDE/blob/b9135a9fbc61ef9bdf3faf31dc8dda4a692fa8c7/README.md) | 4 | 2 | 2 | 2 | 3 | 2 | 2 | 5 | 53 | 135 / 22 | 2026-06-08 | MIT | 岗位路线 · 入门 | 抽取目标岗位的交付物和合作方。岗位随时变化，招聘情况以原始职位页为准 |
| 36 | [adityatandon15/Forward-Deployed-Engineer-Full-Course](https://github.com/adityatandon15/Forward-Deployed-Engineer-Full-Course/blob/ba60fb84eff535e29457076b74b65a3eab8a800a/README.md) | 4 | 1 | 1 | 1 | 1 | 5 | 2 | 1 | 41 | 260 / 155 | 2026-12-17 | 未确认许可，按阅读处理 | 交付实训 · 入门 | 适合配合播放顺序搭建学习清单。仓库首页缺独立运行和验收说明，低优先级 |
