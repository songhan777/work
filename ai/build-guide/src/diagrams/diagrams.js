/* FDE 3.1 · Interactive SVG readings. The source SVG stays intact for search and print.
   A route names the original rectangle indices, then the corresponding incoming
   wire indices in that figure. A dash separates independent starting points. */
(() => {
'use strict';
const plans = new Map();
const snake = '0 1 2 3 7 6 5 4', inOrder = '- 0 1 2 3 4 5 6';
function plan(id, file, explanations, route = snake, wires = inOrder) {
  const ids = route.split(' ').map(Number);
  const via = wires.split(' ').map(s => s === '-' ? [] : s.split('+').map(Number));
  const messages = explanations.split('|');
  if (ids.length === via.length && ids.length === messages.length) {
    plans.set(id, {file, ids, via, messages});
  }
}
plan('life', 'README.md',
  '跟岗看一笔真实任务，记下等待、转交和返工。|定下可比较的基线、交付边界与签字人。|盘点原件、版本及使用授权，标记不能外发的字段。|优先评估高风险依赖、单位成本和失败代价。|把需求映射到检索、规则和人工处理路径。|用难例验证最不确定的假设，记录不通过的原因。|让试点用户独立走通一次可用的闭环。|根据峰值负载、数据边界和恢复目标选择服务。|对接接口并校验身份传递、重试和幂等。|把误答、越权与超时纳入发布前回归。|在预发布环境重演迁移、探针与回退步骤。|小范围放量，出现越权或严重错误就停下。|由业务方独立操作、确认结果并签字接管。|监控质量与成本，出现异常先控制影响。|按真实收益和反馈重新排序下一轮需求。',
  '0 1 2 3 7 6 5 4 8 9 10 11 14 13 12', '- 0 1 2 3 4 5 6 7 8 9 10 11 12 13+14');
plan('swim', 'README.md',
  '业务负责人带来典型任务与失败样本。|FDE 和业务方约定耗时、质量与验收样本。|演示一项完整任务，收集试点反馈。|研发团队用同一批问题核对检索依据。|按接口契约联调正常路径与失败出口。|安全团队检查账号、部门与数据边界。|运维团队在预发布环境执行一次回退。|研发团队修复问题并附上复验记录。|让目标用户在不依赖开发者的情况下完成任务。|FDE 跟踪灰度用户反馈、故障和成本。|连同回归、回退和反馈证据完成移交。',
  '4 5 6 7 8 9 10 11 12 13 14','- 0 1 2 3 4 5 6 7 8 9');
plan('gate', 'tests_v3/evaluate.py',
  '需求、数据使用范围和验收口径均需确认。|通过范围评审后，检查冻结题集上的证据与拒答。|确认回归、迁移、备份和恢复演练均已通过。|用灰度错误率与用户反馈决定能否扩大范围。|全部通过后开放流量，保留上一版产物。|业务方确认归属，约定下一次复评日期。|范围未通过时，先评估变更影响再重新签字。|检索未通过时，检查原文和版本，重跑固定题。|上线条件未达标时冻结当前版本，修复后复验。|灰度不稳时停止扩量，回滚后归档原因。',
  '0 1 2 3 9 8 4 5 6 7','- 0 1 2 8 7 3 4 5 6');
plan('arch','compose.yaml',
  '入口负责采集意图和展示结果。|会话由服务端校验，客户端不能自报身份。|在网关终止受控连接，执行认证、限流和路由。|记录策略判断依据与拒绝原因。|应用处理会话、检索和独立的审批请求。|用同一个请求标识串起各层记录。|编排层只选择被允许的工具与数据。|按用户权限和调用配额检查工具请求。|按授权策略选择推理服务，控制外发内容。|持久数据、缓存与原件按生命周期分开管理。|下游写入要能查回执，并防止重复建单。|底层资源需满足隔离与恢复目标。图中为目标架构。',
  '0 1 2 3 4 5 6 7 8 9 10 11','- 0 2 1 4 3 6 5 7 8 9 -');
plan('rag','backend/rag.py',
  '核实原始资料的类型、归属与修订号。|保留标题和出处，使每段都能回到原文。|索引和查询使用相同的编码空间。|连同文档版本和可见范围一起发布。|在线查询时用对应模型编码用户问题。|由后端根据登录主体推导数据范围。|仅在该范围内检索仍生效的片段。|调整候选顺序，减少相同材料的重复。|控制证据总长度，把资料与指令明确分开。|有足够证据时才生成答案并复核出处。|若上一步证据不足，走拒答或人工路径。',
  '0 1 2 3 9 10 7 6 5 4 8','- 0 1 2 - 8 3+9 4 5 6 7');
plan('agent','backend/business.py',
  '服务端把本次问题与当前主体绑定。|按允许清单区分查询和业务申请。|只读路径中先检查版本和可见范围。|有证据才作答，保留可供核验的出处。|写入路径由用户确认摘要并提交唯一键。|参数不合规时终止申请，记录原因。|结构合法后交给同部门另一人审核。|审批通过后在事务内完成决定与事件记录。|若被拒绝或已过期，则不继续写入。|调用结果不明时先核对下游记录，再决定补偿。',
  '0 1 2 3 5 4 6 7 8 9','- 0 1 2 3 4 5 6 7 8');
plan('sequence','src-app/api.py',
  '这是目标时序示例，员工端将问题交给受控入口。|网关附带经验证的身份和请求标识。|问答服务向数据层读取当前主体和会话。|数据层返回可见范围，后续检索必须沿用。|查询先限定租户、部门及有效版本。|取回候选片段并保留文档版本。|外送推理前先检查问题和依据是否适合发送。|增量文本仍需按协议验证完整性。|持久保存有效回答与关联的来源。|把经复核的内容和引用交给入口。|客户端在完整响应后结束本轮，断流需单独处理。',
  '5 6 7 8 9 10 11 12 13 14 15','5 6 7 8 9 10 11 12 13 14 15');
plan('access','backend/auth.py',
  '接收请求后先核对登录凭证。|读取当前账号归属，不能信任客户端自报的范围。|只在这个范围内选择仍有效的材料。|发回结果前重新核对来源和当前授权。|若令牌无效，直接拒绝本次请求。|若资源属于其他人，不向当前用户透露详情。|若本部门没有可用材料，返回没有依据的提示。|若资料换版或权限撤回，丢弃旧结果并重新核验。',
  '0 1 2 3 4 5 6 7','- 0 1 2 3 4 5 6');
plan('er','src-app/schema.sql',
  '旧版用户表记录身份范围及角色。|会话通过 owner 绑定到发起人。|同一会话可包含多次问答，保留引用。|用户可对具体回答反馈。|另一条关系从文档开始，保存归属和版本。|同一文档拆成多段，片段可能被回答引用。|申请人和审核人均关联用户，不能自审。|一项已批准申请至多对应一张本地工单。|发件箱按事件号投递，旧工单不必有对应事件。|审计动作与业务对象共同解释目标编号。|批准时，决定、工单、事件和审计一起提交。',
  '3 5 4 2 0 1 7 8 9 6 10','- 4 3 2 - 0+1 6 7 8 5 -');
plan('lab2rank','src-app/retrieval.py',
  '先确定当前身份可以读取的有效版本。|词项路径使用标题和正文的匹配情况。|稀疏路径依据正文双字频次计算相似度。|可选语义路径仅处理限定数量的授权片段。|按各路名次合并相同片段并截取前五。|逐一核对候选项，找不到依据时停止生成。|启用本机模型后才会额外得到草稿。|是否生成草稿都要复核范围和片段版本。|原文独立展示，便于逐项核对草稿。',
  '0 3 4 5 1 2 6 7 8','- 0 2 4 1+3+5 6 7 8+9 10');
plan('lab2ack','src-app/workflow.py',
  '批准和产生待投递事件一起提交。|旧版示例用 30 秒租约防止多个进程同时发送。|下游按相同事件号只保留一笔业务记录。|即使写入成功，回执也可能在返回时丢失。|首次失败退避后，原事件重新等待处理。|进程重启后沿用原编号重试。|命中已处理事件时，下游返回第一次的编号。|投递方持久化回执，再标记完成。|若尝试耗尽则转人工对账，暂不再自动投递。',
  '0 1 2 3 7 6 5 4 8','- 0 1 2 3 4 5 6 7');
plan('deploy','src-infra/k8s.yaml',
  '方案示范双区拓扑，终端从受控网络进入。|负载均衡决定流量进入哪个可用区。|A 区运行无状态应用，可按负载增减副本。|B 区保留相同服务能力，供切流使用。|两区的模型访问都经过受控出口。|告警路径应独立于被监控服务。|内部连接区分读写端点并限制连接数量。|可再生缓存与需长期保留的原件分开存放。|数据库主节点负责受控写入。|检查异区复制延迟，再按预案切换。|保留受保护的快照和恢复日志。|在隔离区验证备份可恢复且业务查询正确。',
  '0 1 2 5 3 4 6 7 10 11 9 8','- 0 1 3 2 7 4+5 6 8 9 10 11');
plan('cicd','.github/workflows/ci.yml',
  '在受保护分支审查变更。|回归、评测或扫描失败时停止晋级。|记录构建产物摘要，后续使用同一份镜像。|先在隔离环境验证升级和负载。|放行前确认回退责任人和可用备份。|仅对选定用户开放新版本。|对照旧版的延迟、错误和真实反馈。|指标满足要求后正式发布，归档本次版本。|若观察到异常，停止扩量并隔离故障版本。|先检查数据库与上版服务是否仍兼容。|回滚后复测固定样例，新修复重新走审批流程。',
  '0 1 2 3 7 6 5 4 8 9 10','- 0 1 2 3 4 5 6 7 8 9');
plan('recover','monitoring/alerts.yml',
  '在授权范围内对照日志、指标和追踪记录。|将同类事件合并，通知对应负责人。|标出起止时间、受影响租户和版本。|先隔离受影响功能，减少后续损失。|比对健康版本，定位配置或依赖的变化。|核对身份、授权引用和工单。失败时继续隔离。|小批恢复访问，观察是否再次触发告警。|技术方和业务方共同确认，留下改进任务。', snake, '- 0 1 2 3 4+7 5 6');
plan('industry-support','backend/business.py',
  '将问题与登录用户的会话绑定。|先确认订单是否属于当前主体。|依本轮需求区分查询、退款和人工处理。|物流查询只读当前授权范围内的快照。|核对来源与更新时间后才能回复。|退款、要求人工或依据不足时转交人工队列。|若网关发现归属不符，隐藏订单具体信息。|审计只保留处置线索，避免记录完整订单。', snake,'- 0 1 4 5 6+7 2 3');
plan('industry-maintenance','backend/rag.py',
  '从只读通道接收设备事件副本。|按事件号排重并检查时间。|把事件定位到对应型号及固件版本。|以匹配的版本和告警码查找资料。|仅在资料唯一匹配时展示诊断依据。|保留资料出处及相关维保历史。|有异常或多个候选时由维修人员核对，不向设备下发指令。|记录核验人和处置编号，供以后复查。', snake,'- 0 1 2 3 4 5+7 6');
plan('industry-contracts','backend/extract.py',
  '核实复核成员可读取两个待比较的版本。|保留页码，检查正文与附件是否完整。|依据段落编号定位同一条款。|分别标识新增、删减和文字改动。|指明每一处差异的版本和原页位置。|并排核读原文，避免只依赖摘要。|法务人员确认差异，附件缺失时先退回校正。|保留复核决定和对应版本，签署需另行办理。', snake,'- 0 1 2 4 5 3+6 7');
plan('industry-metrics','backend/auth.py',
  '收集问题、时间范围和组织上下文。|查找有版本的指标定义，判断是否有歧义。|仅从预审模板选择查询并绑定参数。|组织权限来自当前身份，查询设定资源上限。|结果要附上计量单位和数据截止时间。|记录指标版本、范围和耗时。|若目录中口径不唯一，先澄清笔数还是金额。|用户确认定义后才重新提交查询。',snake,'- 0 1 4 5 6 2 3');
plan('industry-office','backend/worker.py',
  '仅使用当前用户有权阅读的会议记录。|提取行动项，给出对应原句。|发起人补全负责人和日期，核对文本。|由独立审核员复核角色和记录版本。|确认授权未过期且原文没有被替换。|批准后按稳定业务键创建任务。|记录回执与任务版本，便于恢复时核查。|在回执可查后，通知具体经办人。');
plan('industry-integration','backend/worker.py',
  '每张订单带有稳定业务号和修订号。|在同一事务里保存订单和待发事件。|失败可重发，重发仍使用相同业务键。|按订单有序处理，避免旧状态覆盖新状态。|校验修订号和载荷，过滤已处理的消息。|用原始外部键请求下游写入。|结果未知时先查已有记录，无法确认就转人工。|按真实回执回填成功或待核对状态。');
plan('v3design','compose.yaml',
  '工作台展示授权的会话、资料与审批入口。|浏览器只连接 Nginx，静态资源与请求在这里分流。|FastAPI 重新校验账号和数据范围，编排服务调用。|业务数据与向量持久化在库中，返回结果受权限限制。|外部对话与编码服务只接收本次任务所需材料。|登录状态、限流和唤醒信号都具有时间边界。|Worker 从数据库领取任务，执行索引、编码和投递。|已批准且启用投递时，企业平台按事件号返回回执。',
  '4 8 5 6 7 10 9 11','- 0 1 2 3 4 6+5+8 7');
plan('v3business','backend/business.py',
  '审核员把本部门制度作为新版本上传。|索引完成后该版本才可被检索。|成员提交问题，逐一核对引用资料。|反馈可标记回答质量，需人工处理时另提交申请。|用户确认内容后，客户端为这次申请保留幂等键。|只有同部门其他有权审核的账号才能做决定。|批准后由独立进程读取投递事件并处理失败。|以真实回执区分已送达、未接入与需要核对的状态。');
plan('v3sequence','backend/chat.py',
  '浏览器携带登录凭证、问题及可选会话号。|接口确认登录有效，读取本人可见的最近问题。|查询使用匹配的编码模型生成向量。|只检索本租户、本部门当下有效的资料。|给候选片段编号，和本轮问题一并交给模型。|模型返回文本增量，并在结束时报告用量。|浏览器只把 delta 当作草稿，异常中断要撤销。|提交前再次检查登录和来源，验证通过才保存。|以 done 中的最终回答替换草稿。出现 error 则清空草稿。',
  '4 5 6 7 8 9 10 11 12','4 5 6 7 8 9 10 11 12');
plan('v3er','backend/001_initial.sql',
  '用户表描述主体以及所属租户和部门。|每段会话都有发起人，分属不同账号。|一个轮次保留来源、反馈及推理成本。|上传资料与用户、标题、版本和状态关联。|每段按顺序保存，并按编码空间检索。|提交人与审核人要区分，幂等键避免重复申请。|每笔申请只允许一条出站状态，重试沿用原事件。|审计按动作和目标编号定位业务行为。|导入指纹防止同批旧数据被重复迁入。|SQL 脚本和摘要记录在迁移表内。|展示历史前重验登录归属及来源版本，失效时遮蔽。',
  '0 1 2 4 8 5 6 3 7 9 10','- 0 1 3 4 5 2 - - - -');
plan('v3parse','backend/extract.py',
  '先检查受支持的文件类型和上传大小。|同名资料按顺序产生版本，初始等待处理。|Worker 领取限时租约后才可开始。|限制提取后字符数量，纯扫描件需先核对可用文本。|切成带重叠的片段，减少跨段内容损失。|检查每条向量的维度和有效性。|提交前确认仍是应当发布的版本。|新版原子发布，已过期任务不得顶替新版。');
plan('v3cache','backend/models.py',
  '同一批次内相同文本只需算一次。|把租户、部门和编码空间纳入摘要，键中不放正文。|批量取出候选缓存，减少来回请求。|检查向量长度和数值。全部有效时直接合并。|仅为缺失或不合规的项调用编码服务。|响应数量、维度和数值必须能与本批输入对应。|只缓存有效编码，过期后再计算。|恢复原始输入顺序，检索仍需单独核对权限。');
plan('v3model','backend/models.py',
  '先从登录主体读取问题可用的数据范围。|仅使用必要的历史问题补足语义，避免带入旧答案。|没有授权依据时在本地拒答，跳过生成。|将服务端指令和编号依据分开传入。|收到增量后按草稿展示，断流时撤销。|检查正常结束、引用编号和用量。缺少编号时改为原文复核。|确认用户和来源仍有效，再保存最终结果。|用户可回看本轮及引用，并提交反馈。');
plan('v3rag','backend/rag.py',
  '上传通过校验后在数据库留下待处理任务。|保留标题、顺序与版本，分段时留出重叠。|在同一租户、部门和编码空间内复用有效向量。|写入片段和切换版本在同一事务中完成。|在线检索从账号推导部门，过滤无权访问的资料。|给证据编号并发送到对话端点，增量暂作草稿。|若版本变化或授权撤回则不保存本轮。|成员可以标记回答是否有帮助，供后续抽验。');
plan('v3hybrid','backend/rag.py',
  '词项路径先统一中英文表示方式。|索引预选候选，先限定可见范围。|在候选集合内对词频和长度进行评分。|另一条路径把当前问题转成向量。|在相同编码空间内按距离检索，沿用同一权限范围。|截去明显无关的远距离候选。|按名次加权融合，两路对同一片段各贡献一次。|若启用重排，只外送获准候选，最后保留前五段。',
  '0 1 2 4 5 6 3 7','- 0 1 - 3 4 2+5 6');
plan('v3jobs','backend/worker.py',
  '把待处理业务记录先写入持久库。|事务成功后再唤醒。通知丢失仍可由轮询找回。|消费者跳过已锁定的记录，竞争不同任务。|写入限时租约并尽早结束领取事务。|在占用数据库行锁之外进行耗时操作。|区分有效回执、可重试失败和结果不明。|对照当前租约，避免过期任务覆盖新结果。|保存最终状态，达到重试上限后转人工核查。');
plan('v3tool','backend/business.py',
  '模型输出可供参考的依据，不能直接审批。|用户检查引用并编辑拟提交的摘要。|用户主动提交，服务端核对主体和幂等键。|审批人须有权审核，且不是申请人本人。|锁定申请并写入最终决定，重复操作不应改写结果。|批准时把决定与唯一出站记录一并提交。|若已接入下游，使用固定事件号执行投递。|接收端按同一个业务键核对唯一结果和回执。');
plan('v3compose','compose.yaml',
  '先等待数据库可接受连接，再允许迁移。|Redis 可并行启动，需要通过带密码的健康检查。|数据库就绪后以迁移角色初始化表和账号。|API 同时依赖迁移完成和缓存可用，检查就绪探针。|Worker 单独启动并验证心跳，不能凭网页状态判断。|API 就绪后由 Nginx 对本机开放工作台。|启用监控配置后，从内部采集指标。|在可选仪表盘查看结果，核对真实采集状态。',
  '0 4 1 2 5 3 6 7','- - 0 1 3+4 2 5 6');
plan('v3auth','backend/auth.py',
  '以租户和账号定位当前主体。|用密码摘要校验提交的凭据。|为会话签发有期限的访问令牌。|把令牌标识登记为可撤销的限时登录。|每次请求重新验证签名、受众和签发信息。|核实登录仍然有效，登出后旧令牌不再可用。|账号须保持启用，授权版本须与当前值一致。|结合角色、部门、所有权执行具体业务授权。');
plan('v3tenant','backend/db.py',
  '忽略客户端自报的数据边界，用账号恢复身份。|从数据库主体确定当前租户和部门。|在本次事务内绑定范围，避免复用连接时继承。|片段查询同时受应用筛选和数据库行策略约束。|只在可见候选中排序，不从其他部门补足。|把获准的依据交给模型，其他材料不得流出。|提交前再次读取状态，检查版本是否发生变化。|旧材料撤下后，历史页也应停止显示相关引文。');
plan('v3ops','monitoring/alerts.yml',
  '按模板路由记录状态和耗时，避免写入业务正文。|仅允许受控网络采集内部指标。|按规则聚合信号，并核实告警是否送达。|在图表中对比路由、错误变化和时间范围。|按追踪号查日志，判断依赖或版本变化。|在已确认影响范围内限流、重启或回退。|用合成账号核对正常与拒绝两条路径。|保留时间线，补充回归用例并指定负责人。');
plan('v3recover','backend/chat.py',
  '模型路径中，先分辨流式响应是否已开始。|已经流出的草稿不可作为最终结论，要在页面撤销。|检查连接、模型服务和响应格式。|恢复后用已知问题核对答案、引用和正常结束。|身份路径独立处理。登录状态不可校验时暂停受保护入口。|修复依赖，要求重新登录以建立有效会话。|分别测试同部门可读和跨部门拒绝。|按小范围逐步恢复，继续观察授权与错误率。',
  '0 1 2 3 4 5 6 7','- 0 1 2 - 3 4 5');
plan('v3ci','.github/workflows/ci.yml',
  '提交或合并请求进入自动检查流程。|先验证模型适配、文件解析与服务边界。|展开各环境的配置并检查所需变量。|只在隔离环境启动测试实例，等待关键服务就绪。|根据流水线和测试环境补齐接口及浏览器证据。|核对镜像摘要与实测记录，生产放行需独立审批。|获准后从目标环境小范围切流。|观察实际故障和成本变化，达到停止条件就回退。');
plan('v3backup','scripts/manage.py',
  '先约定最多可丢多少数据、允许停多久。|把 PostgreSQL 库导出为可恢复的独立备份。|核对归档清单和摘要，留存可验证的来源。|对副本加密并在独立位置保留。|在隔离环境核对数据库和向量扩展的版本。|只往新建的旁库恢复，保留当前库。|抽查部门隔离、引用、审批和已投递事件。|批准后切换，回退窗口内仍需保留旧库。');
const $ = (s, at = document) => at.querySelector(s);
const nodes = (s, at) => Array.from(at.querySelectorAll(s));
const dialog = $('#zoom'), stage = $('#plane');
if (!stage || !dialog || dialog.querySelector('.dg-board')) return;
const canMove = () => window.fdeMotion ? !!window.fdeMotion() : !matchMedia('(prefers-reduced-motion: reduce)').matches;
const icons = {
  play: 'M7 4l12 8-12 8z', pause: 'M8 5v14M16 5v14', restart: 'M3 10a9 9 0 1 1 2 9M3 4v6h6',
  next: 'M9 5l7 7-7 7', prev: 'M15 5l-7 7 7 7', expand: 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5',
  shrink: 'M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5', link:'M5 12h14m-6-6 6 6-6 6',
  file:'M8 5h-5v14h5m8 0h5V5h-5M14 8l-4 8'
};
const icon = n => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[n]+'"/></svg>';
const action = (name, title, symbol, withText = false) =>
  '<button type="button" class="dg-'+name+'" aria-label="'+title+'" title="'+title+'">'+
  icon(symbol)+(withText ? '<span>'+title+'</span>' : '')+'</button>';
const digits = n => String(n).padStart(2,'0');
dialog.classList.add('dg-player');
$('#zoom .modalbar .close').insertAdjacentHTML('beforebegin',action('full','全屏查看','expand'));
stage.setAttribute('tabindex','0');
stage.setAttribute('aria-label','图表画布，可拖动。用左右方向键切换解读步骤。');
dialog.insertAdjacentHTML('beforeend',
  '<div class="dg-board"><div class="dg-control">'+
    action('reset','从头重播','restart')+action('prev','上一步','prev')+action('play','播放','play',true)+action('next','下一步','next')+
    '<span class="dg-count"></span><input class="dg-progress" type="range" min="1" value="1" aria-label="解读进度">'+
    '<select class="dg-speed" aria-label="演示速度" title="演示速度"><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></div>'+
  '<div class="dg-foot"><div class="dg-explain" role="status" aria-atomic="true"><div class="dg-locator"><strong></strong><span></span></div><p></p></div>'+
  '<div class="dg-links"><div class="dg-legend"><i></i>当前节点 <i></i>关联路径<span>点选节点 · 拖动画布</span></div><div>'+
  '<a class="dg-file">'+icon('file')+'<span>关联源码</span></a><a class="dg-back"><span>返回章节</span>'+icon('link')+'</a></div></div></div></div>');
const playBtn = $('.dg-play',dialog), count = $('.dg-count',dialog), slide = $('.dg-progress',dialog);
const fullBtn = $('.dg-full',dialog), speed = $('.dg-speed',dialog);
const source = $('.dg-file',dialog), chapter = $('.dg-back',dialog);
const note = $('.dg-explain',dialog);
let active, playback, autoFit = true, drag, skipClick = false, zoomScale = 1;
let panTween, noteTween, traceTween, traces = [];
const illustrations = new Map();
const pathsIn = svg => nodes(':scope > path:not(.dg-trace)',svg);
const textAt = el => el.textContent.trim().replace(/\s+/g,' ');
function describe(svg, key, model) {
  const texts = nodes(':scope > text',svg);
  const rects = nodes(':scope > rect',svg);
  const sequence = key === 'sequence' || key === 'v3sequence';
  const wires = pathsIn(svg);
  const steps = model.ids.map((id,i) => {
    const labelOnly = key === 'sequence';
    const box = labelOnly ? texts[id] : rects[id];
    const labels = labelOnly ? [box] : texts.filter(t => {
      const x = t.x.baseVal[0].value - box.x.baseVal.value;
      const y = t.y.baseVal[0].value - box.y.baseVal.value;
      return x > 0 && x < box.width.baseVal.value && y > 0 && y < box.height.baseVal.value;
    });
    const parts = labels.map(textAt);
    const elements = labelOnly ? [box] : [box, ...labels];
    // Both the label and its backing shape respond without adding invisible layers to the artwork.
    const links = model.via[i].map(index => wires[index]).filter(Boolean);
    elements.forEach(el => el.setAttribute('data-dg-node',String(i)));
    return {box,elements,links,parts,summary:model.messages[i]};
  });
  if (sequence) {
    const heads = key === 'sequence' ? 5 : 4;
    const headers = rects.slice(0,heads);
    headers.forEach((r,h) => {
      const axis = r.x.baseVal.value + r.width.baseVal.value/2;
      const i = steps.findIndex(step => {
        const wire = step.links[0];
        return wire && Math.abs(wire.getPointAtLength(0).x - axis) < 2;
      });
      if (i >= 0) [r,texts[h]].forEach(el => el.setAttribute('data-dg-node',String(i)));
    });
  }
  return steps;
}
function clearEffects(){
  panTween?.kill(); noteTween?.kill(); traceTween?.kill();
  panTween = noteTween = traceTween = null;
  traces.forEach(el => el.remove());
  traces = [];
  note.style.removeProperty('transform');
  note.style.removeProperty('opacity');
}
function draw(links){
  if (!window.gsap || !canMove() || document.hidden || !links.length) return;
  traces = links.map(line => {
    const overlay = line.cloneNode(false);
    overlay.setAttribute('class','dg-trace');
    overlay.removeAttribute('marker-start');overlay.removeAttribute('marker-end');
    overlay.setAttribute('aria-hidden','true');
    overlay.setAttribute('pathLength','100');
    overlay.setAttribute('stroke-dasharray','19 105');
    overlay.setAttribute('stroke-dashoffset','19');
    line.after(overlay);
    return overlay;
  });
  const created = traces.slice();
  traceTween = window.gsap.to(created, {attr:{'stroke-dashoffset':-101}, duration:.85, stagger:.1, ease:'power1.inOut',
    onComplete(){created.forEach(el => el.remove());}
  });
}
function updatePlay(){
  const running = Boolean(playback);
  const label = running ? '暂停' : active && active.index === active.steps.length-1 ? '重播' : '播放';
  playBtn.title = label;
  playBtn.setAttribute('aria-label',label);
  playBtn.innerHTML = icon(running ? 'pause' : label==='重播' ? 'restart' : 'play')+'<span>'+label+'</span>';
}
function stop(){
  clearTimeout(playback);
  playback = null;
  updatePlay();
}
function nextTick(){
  if (!active || document.hidden || !dialog.open) return stop();
  clearTimeout(playback);
  if (active.index >= active.steps.length-1) return stop();
  playback = setTimeout(() => {
    if (!active || !dialog.open) return stop();
    show(active.index + 1);
    nextTick();
  },4600 / Number(speed.value));
  updatePlay();
}
function setSize(ratio, center = false){
  if (!active) return;
  const before = active.svg.getBoundingClientRect(), area = stage.getBoundingClientRect();
  const fx = before.width && (area.left+stage.clientWidth/2-before.left)/before.width;
  const fy = before.height && (area.top+stage.clientHeight/2-before.top)/before.height;
  zoomScale = Math.min(4, Math.max(.12,ratio));
  active.svg.style.width = active.svg.viewBox.baseVal.width*zoomScale+'px';
  const target = active.svg.getBoundingClientRect();
  if (center) {
    stage.scrollLeft += target.left-area.left + target.width*fx-stage.clientWidth/2;
    stage.scrollTop += target.top-area.top + target.height*fy-stage.clientHeight/2;
  }
  $('#fit').textContent = Math.round(100*zoomScale)+'% · 适应';
}
function fitView(){
  if (!active || !dialog.open) return;
  panTween?.kill();
  const {width,height} = active.svg.viewBox.baseVal;
  const padding = 2*parseFloat(getComputedStyle(stage).paddingLeft)+3;
  autoFit = true;
  setSize(Math.min((stage.clientWidth-padding)/width,(stage.clientHeight-padding)/height,1.64));
  stage.scrollTop=0;stage.scrollLeft=0;
}
function follow(snap = false){
  if (!active || autoFit || drag) return;
  const rect = active.steps[active.index].box.getBoundingClientRect(), frame = stage.getBoundingClientRect();
  if (rect.left >= frame.left+8 && rect.right <= frame.left+stage.clientWidth-8 &&
      rect.top >= frame.top+8 && rect.bottom <= frame.top+stage.clientHeight-8) return;
  const x = stage.scrollLeft + rect.left-frame.left + (rect.width-stage.clientWidth)/2;
  const y = stage.scrollTop + rect.top-frame.top + (rect.height-stage.clientHeight)/2;
  panTween?.kill();
  if (!snap && window.gsap && canMove()) panTween=window.gsap.to(stage,{scrollLeft:x,scrollTop:y,duration:.36,ease:'power2.out'});
  else stage.scrollTo(x,y);
}
function show(index, animate = true){
  if (!active) return;
  clearEffects();
  const {steps, svg} = active;
  const i = Math.max(0,Math.min(steps.length-1,index));
  active.index = i;
  const step = steps[i];
  nodes('.dg-current,.dg-edge',svg).forEach(el => el.classList.remove('dg-current','dg-edge'));
  step.elements.forEach(el => el.classList.add('dg-current'));
  step.links.forEach(el => el.classList.add('dg-edge'));
  const heading = step.parts[0] || '';
  const detail = step.parts.slice(1).join(' · ');
  $('.dg-locator strong',dialog).textContent = heading;
  $('.dg-locator span',dialog).textContent = detail;
  $('.dg-explain p',dialog).textContent = step.summary;
  count.textContent = digits(i+1)+' / '+digits(steps.length);
  slide.value = String(i+1);
  slide.setAttribute('aria-valuetext', '第 '+(i+1)+' 步，共 '+steps.length+' 步，'+heading);
  slide.style.setProperty('--dg-done',(100*i/(steps.length-1))+'%');
  $('.dg-prev',dialog).disabled = !i;
  $('.dg-next',dialog).disabled = i === steps.length-1;
  updatePlay();
  if (animate && canMove() && window.gsap) {
    noteTween = window.gsap.fromTo(note,{opacity:.62,y:5},{opacity:1,y:0,duration:.26,ease:'power2.out'});
    draw(step.links);
  }
  follow();
}
function choose(i){stop();show(i)}
function openFigure(fig, index, run){
  const config = illustrations.get(fig);
  if (!config || dialog.open) return;
  const {model,key,open} = config;
  stop();clearEffects();
  config.clear?.();
  open();
  const svg = $('svg.flow',stage);
  if (!svg) return;
  nodes('.dg-hover',svg).forEach(el => el.classList.remove('dg-hover'));
  const steps = describe(svg,key,model);
  active = {steps,svg,index:0};
  autoFit=true;
  skipClick=false;
  slide.max = String(steps.length);
  const section = fig.closest('section');
  const legacy = model.file.startsWith('src-');
  const file = legacy ? model.file.slice(4) : model.file;
  const target = document.getElementById((legacy?'src-':'v3src-')+file);
  source.hidden = !target;
  if (target) {
    source.href = '#'+target.id;
    source.title = (legacy?'V2 相关示例 · ':'V3 相关示例 · ')+file;
    $('span',source).textContent = (legacy?'V2 · ':'V3 · ')+file.split('/').at(-1);
  }
  chapter.href = '#'+section.id;
  $('span',chapter).textContent = '第 '+section.id.slice(2)+' 章';
  show(index,false);
  fitView();
  // Tiny fit-to-width lettering is unreadable on a phone. Open near the selected
  // step at a legible scale, while retaining the explicit whole-map Fit control.
  if (zoomScale < .78 && stage.clientWidth < 680 && stage.clientHeight >= 155) {
    autoFit = false;
    setSize(1);
    follow(true);
  }
  if (run && canMove()) nextTick();
}
function highlight(info,index,on) {
  const step = info[index];
  if (!step) return;
  [...step.elements, ...step.links].forEach(el => el.classList.toggle('dg-hover',on));
}
function hover(svg,steps){
  let current;
  const reset = () => {highlight(steps,current,false); current = null};
  svg.addEventListener('pointerover', e => {
    if (e.pointerType==='touch'||drag) return;
    const id = e.target.dataset.dgNode;
    if (id === current) return;
    reset();
    if (id != null) {current=id;highlight(steps,current,true)}
  });
  svg.addEventListener('pointerleave',reset);
  return reset;
}
const frames = new Map();
const observer = window.IntersectionObserver && new IntersectionObserver(entries => {
  for (const entry of entries) {
    const config = frames.get(entry.target);
    if (!config) continue;
    if (!entry.isIntersecting) {config.clear?.();continue;}
    if (!canMove() || !window.gsap || document.hidden || dialog.open || config.seen) continue;
    config.seen = true;
    const paths = pathsIn(entry.target).filter(p => p.hasAttribute('marker-end'));
    if (!paths.length) continue;
    // One finite sweep on entry. No autoplay of the instructional content in the article.
    const strips = paths.map(p => {
      const overlay = p.cloneNode(false);
      overlay.setAttribute('class','dg-trace');
      overlay.setAttribute('aria-hidden','true');
      overlay.setAttribute('pathLength','100');
      overlay.setAttribute('stroke-dasharray','24 105');
      overlay.removeAttribute('marker-start');overlay.removeAttribute('marker-end');
      p.after(overlay);
      return overlay;
    });
    const timeline = window.gsap.fromTo(strips, {attr:{'stroke-dashoffset':24}},
      {attr:{'stroke-dashoffset':-103},duration:.7,stagger:{amount:.65},ease:'power1.inOut',
        onComplete:() => strips.forEach(p => p.remove())});
    config.clear = () => {timeline.kill();strips.forEach(p => p.remove());config.clear=null};
  }
},{threshold:0});
nodes('figure.schematic',document).forEach(fig => {
  const svg=$('svg.flow',fig), magnify=$('.magnify',fig);
  const key=$('marker',svg)?.id?.slice(4);
  const model=plans.get(key);
  if (!model || !magnify?.onclick) return;
  const steps=describe(svg,key,model);
  const config={model,key,open:magnify.onclick};
  illustrations.set(fig,config);frames.set(svg,config);
  const bar=$('.figtop',fig);
  const group=document.createElement('div');
  group.className='dg-actions';
  group.innerHTML=action('open','演示','play',true);
  bar.append(group);group.append(magnify);
  const launch=$('.dg-open',group);
  launch.title='分步解读 · 共 '+steps.length+' 步';
  launch.setAttribute('aria-label','演示'+textAt($('b',bar)));
  launch.onclick=()=>openFigure(fig,0,true);
  magnify.onclick=()=>openFigure(fig,0,false);
  svg.dataset.dgId=key;
  svg.addEventListener('click',e=>{
    if (e.target.dataset.dgNode != null) openFigure(fig,Number(e.target.dataset.dgNode),false);
  });
  hover(svg,steps);
  observer?.observe(svg);
});
const adjust = factor => {
  if (!active) return;
  autoFit=false;
  panTween?.kill();
  setSize(zoomScale*factor,true);
  follow();
};
$('#zin').onclick=()=>adjust(1.28);
$('#zout').onclick=()=>adjust(1/1.28);
$('#fit').onclick=fitView;
function setFull(on) {
  dialog.classList.toggle('dg-fullscreen',on);
  fullBtn.innerHTML=icon(on?'shrink':'expand');
  fullBtn.title=on?'退出全屏':'全屏查看';
  fullBtn.setAttribute('aria-label',fullBtn.title);
  if (autoFit) fitView();
}
fullBtn.onclick=()=>setFull(!dialog.classList.contains('dg-fullscreen'));
playBtn.onclick=()=>{
  if (playback) return stop();
  if (active.index === active.steps.length-1) show(0);
  nextTick();
};
$('.dg-reset',dialog).onclick=()=>{stop();show(0);if(canMove())nextTick()};
$('.dg-next',dialog).onclick=()=>choose(active.index+1);
$('.dg-prev',dialog).onclick=()=>choose(active.index-1);
slide.oninput=()=>choose(Number(slide.value)-1);
speed.onchange=()=>{if(playback)nextTick()};
for (const link of [chapter,source]) {
  link.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    const target=document.getElementById(link.hash.slice(1));
    if (!target) return;
    dialog.close();
    if (target.tagName==='DETAILS')target.open=true;
    if (location.hash===link.hash)target.scrollIntoView({block:'start'});
  });
}
dialog.addEventListener('keydown',e=>{
  if (!active || e.defaultPrevented || e.target.matches('select,input') || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.key==='ArrowLeft'||e.key==='ArrowRight') {
    e.preventDefault();choose(active.index+(e.key==='ArrowRight'?1:-1));
  } else if (e.key===' '&&e.target===stage) {
    e.preventDefault();playBtn.click();
  }
});
stage.addEventListener('pointerdown',e=>{
  if(!e.isPrimary || e.button!==0) return;
  skipClick=false;
  panTween?.kill();
  drag={id:e.pointerId, x:e.clientX, y:e.clientY, top:stage.scrollTop, left:stage.scrollLeft};
});
stage.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId) return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if (!skipClick && Math.hypot(dx,dy)<5) return;
  if(!skipClick){
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('dg-panning');stop();skipClick=true;
  }
  stage.scrollTop = drag.top-dy;stage.scrollLeft = drag.left-dx;
});
const endDrag = e => {
  if (!drag || drag.id!==e.pointerId) return;
  stage.classList.remove('dg-panning');drag=null;
};
window.addEventListener('pointerup',endDrag);
window.addEventListener('pointercancel',endDrag);
stage.addEventListener('click',e=>{
  if(!active || skipClick) {skipClick=false;return;}
  if(e.target.dataset.dgNode != null) choose(Number(e.target.dataset.dgNode));
});
stage.addEventListener('pointerover',e=>{
  if(!active||drag||e.pointerType==='touch')return;
  nodes('.dg-hover',active.svg).forEach(el=>el.classList.remove('dg-hover'));
  if(e.target.dataset.dgNode != null)highlight(active.steps,e.target.dataset.dgNode,true);
});
stage.addEventListener('pointerleave',()=>{
  if(active)nodes('.dg-hover',active.svg).forEach(el=>el.classList.remove('dg-hover'));
});
dialog.addEventListener('close',()=>{
  stop();clearEffects();active=null;drag=null;skipClick=false;
  stage.classList.remove('dg-panning');setFull(false);
});
function suspend(){
  stop();clearEffects();
  frames.forEach(config=>config.clear?.());
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
document.addEventListener('fde:motion',()=>{if(!canMove())suspend()});
window.addEventListener('beforeprint',suspend);
if(window.ResizeObserver){
  new ResizeObserver(()=>{if (active && autoFit)fitView()}).observe(stage);
} else window.addEventListener('resize',()=>{if(active&&autoFit)fitView()});
})();
