const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pad=n=>('0'+n).slice(-2);
const A=(id,label,cls='')=>`<a class="${cls}" href="#${id}">${label}</a>`;
const ext=(url,label)=>`<a class="ext" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon('link',14)}</a>`;
const link=(id,label)=>A(id,label+icon('arrow',16),'more');
const ordered=arr=>'<ol>'+arr.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>';
const fields=pairs=>'<dl>'+pairs.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')+'</dl>';
const note=(label,html,cls='')=>`<div class="note ${cls}"><b>${label}</b><div>${html}</div></div>`;
const info=(id,title,html,open=false,no='')=>`<details class="entry" id="${id}" data-label="${esc(title)}" ${open?'open':''}><summary>${no?`<span class="idx">${no}</span>`:''}<h3>${esc(title)}</h3>${icon('down')}</summary><div class="inside">${html}</div></details>`;
const part=(id,title,html)=>`<section id="${id}" data-label="${esc(title)}"><h3 class="sub">${title}</h3>${html}</section>`;
const task=(id,lead,tasks)=>`<section class="tasks" id="${id}-check" data-label="总结与检查"><h3>${icon('clipboard',20)}本章检查清单 <small></small></h3><p>${lead}</p>${tasks.map((t,i)=>`<label><input type="checkbox" id="${id}-task-${i}"><span>${t}</span></label>`).join('')}</section>`;
let tno=0;
function table(title,headers,rows,widths=[],html=[]){
 const keys=headers.split('|');tno++;
 return `<div class="table"><div class="bar"><b>${title}</b><input type="search" aria-label="筛选${title}" placeholder="筛选表格…"></div><div class="scroller" tabindex="0"><table aria-label="${title}" style="min-width:${Math.max(470,keys.length*134)}px"><thead><tr>${keys.map((k,j)=>`<th style="width:${widths[j]||'auto'}" scope="col"><button>${k}<span>↕</span></button></th>`).join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map((v,i)=>`<td>${html.includes(i)?v:esc(v)}</td>`).join('')+'</tr>').join('')}</tbody></table></div><p hidden>未找到匹配行，请尝试其他关键词。</p></div>`
}
const highlight=(s,lang)=>lang==='txt'?esc(s):s.split('\n').map(l=>{
 const re=/(#[^\n]*|\/\/[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b(?:def|as|in|elif|if|return|then|fi|do|done|else|for|while|try|except|from|import|with|exit|resource|variable|provider|server|location|GET|POST|set|echo|print|true|false|null|None|True|False|include|allow|deny)\b)|(\b[\w.-]+(?=:\s|:$|\s*=))|(\b\d+\.?\d*\b)/g;
 let i=0,t='';
 for(const m of l.matchAll(re)){t+=esc(l.slice(i,m.index))+`<span class="syn${m.findIndex((v,j)=>j&&v!==undefined)}">${esc(m[0])}</span>`; i=m.index+m[0].length}return t+esc(l.slice(i))
}).join('\n');
function block(s,lang,id,file=''){return `<div class="source ${lang==='txt'?'formcode':''}"><div><b>${lang==='txt'?'工作模板 · TXT':esc(file||lang.toUpperCase())}</b><button data-download="${esc(file||id+'.txt')}" title="下载${file?' '+esc(file):'纯文本'}">${icon('download',15)}下载</button><button data-copy>${icon('copy',15)}复制</button></div><pre tabindex="0"><code>${highlight(s,lang)}</code></pre></div>`}
const codeLink=n=>link('code-'+n,'示例 '+pad(n)+' · '+esc(examples[n-1][0]));
const stageLink=n=>link('step-'+n,'阶段 '+pad(n)+' · '+esc(stages[n-1][0]));
const formLink=n=>link('form-'+n,'模板 · '+esc(forms[n-1][0]));
function practiceLinks(k){
 const form=[3,1,1,2,4,4,5,5,6,7,5,11,11,6,4,6,8,9,9,13,14][k-1];
 const src=[7,8,8,0,9,6,6,2,8,10,11,12,13,14,16,16,17,17,7,5,0][k-1];
 const [title,url]=[...sources,...practiceRefs][src];
 return formLink(form)+ext(url,title);
}
const chapters=[
['home','手册总览','home',''],
['role','岗位与日常工作','people','先明确谁可以做决定，再看团队怎样组织一天、一周和一年的工作。'],
['year','入职到稳定运营','clock','沿着订单服务的变化，了解安全负责人在七个时间节点需要做出的决定。'],
['arch','生产环境技术架构','layers','跟随一次下单请求，识别各层的防护措施、跨区访问路径和失效后的处理方式。'],
['stability','稳定性保障与监控','pulse','用订单服务演练一次发布故障。先看用户受到了什么影响，再从监控、回退、对账和复盘四个环节判断服务是否恢复。'],
['workflow','安全工作流程','flow','21 个阶段按任务分组。每个阶段提供输入、执行步骤、交付物、验收标准与相关代码。'],
['tools','安全工具选型','tool','比较 14 类开源与商业方案的部署位置、维护投入和适用边界。'],
['cases','企业实战案例','case','10 个独立演练均基于澄川科技。文中事件、数字与结果仅用于教学，未发生真实事故。'],
['code','代码与配置示例','code','本章收录 15 份防御性示例。展开隔离实测记录可按工具查找结果，其中 11 份附 Linux 测试输出。另有 4 份监控示例见第 4 章。'],
['plan','年度项目规划','calendar','从立项到验收的 12 个月。按工作分解结构检查依赖、预算、风险与责任分工。'],
['metrics','安全运营指标','chart','首年验收时的模拟快照。每个指标取其最近一个完整统计周期，目标值由案例团队自行约定。'],
['forms','工作文档模板','file','14 份纯文本模板，可直接复制或下载。先替换示例值，再交由责任人复核。'],
['refs','术语与参考资料','book','快速查找缩写、标准和技术指南。正文与图表可离线阅读，外部来源需要联网访问。']
];
const phaseList=phases.map(([title,ic,b,e,desc,out],j)=>`<div class="phasebody" ${j?'hidden':''}><div><b>${title}</b>${desc}</div><div class="pills">${stages.slice(b-1,e).map(([name],k)=>A('step-'+(k+b),pad(k+b)+' '+name)).join('')}</div></div>`).join('');
function home(){
 return `<div class="hero"><div class="hero-txt"><div class="eyebrow"><i></i>企业级网络安全专家</div><h1>生产环境工作流程<br>与技术架构全景指南</h1><p>跟随澄川科技安全团队，从入职到首年验收。</p>
<div class="actions">${A('role','开始阅读 '+icon('arrow'),'btn primary')}${A('plan',icon('calendar',17)+' 项目规划','btn')}${A('stability',icon('pulse',17)+' 稳定性与监控','btn reliability-btn')}</div></div>${heroArt()}</div>
<div class="stats">${[['workflow','flow','工作阶段',21],['cases','case','实战案例',10],['code','code','代码示例',19],['forms','file','文档模板',14]].map(([id,ic,t,n],i)=>A(id,`<span class="sq color${i}">${icon(ic,24)}</span><span><b>${n}</b>${t}</span>${icon('next',16)}`)).join('')}</div>
<div class="panel"><div class="panel-title"><h2>工作流程总览</h2>${link('workflow','查看全部阶段')}</div><div class="phasebuttons" aria-label="工作流程分组">${phases.map(([t,ic,b,e],j)=>`<button data-phase="${j}" aria-pressed="${!j}">${icon(ic,25)}<span>${t}<small>阶段 ${pad(b)} – ${pad(e)}</small></span></button>`).join(icon('next',18))}</div>${phaseList}</div>
<div class="halves"><div class="panel"><div class="panel-title"><h2>模拟企业档案</h2>${link('arch','架构图')}</div><p>澄川科技是一家混合云电商企业。订单链路涉及支付回执、库存与退款，现有资产归属、授权和告警记录不完整。</p>
<div class="countgrid">${[['员工','3,000 人'],['服务器','500 台'],['微服务','200 个'],['K8s 集群','3 个']].map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('')}</div></div>
<div class="panel"><div class="panel-title"><h2>首年建设路线</h2>${link('year','完整时间线')}</div><div class="route">${[['第 1 周','核对资产和关键责任人',2],['第 3 个月','验证订单服务安全基线',4],['第 6 个月','打通告警与工单',5],['第 12 个月','复核恢复记录并验收',6]].map(([k,v,n])=>A('moment-'+n,`<span>${k}</span>${v}${icon('next',15)}`)).join('')}</div></div></div>
<div class="panel"><h2>按任务阅读</h2><div class="rpaths">${[['新同事入职','role','year','workflow'],['工程师实施','arch','tools','code'],['值班与排障','stability','workflow','cases'],['负责人验收','plan','metrics','forms']].map(([k,...ids])=>`<div><b>${k}</b>${ids.map(id=>A(id,chapters.find(c=>c[0]===id)[1])).join(icon('arrow',14))}</div>`).join('')}</div></div>
<div class="printindex"><h2>全书目录</h2>${chapters.slice(1).map(([id,t],i)=>A(id,pad(i+1)+'　'+t)).join('')}</div>
<p class="footnote">全篇采用虚构场景与模拟数据。示例预算和阈值仅用于演练。浏览进度与勾选状态由本机浏览器保存。移动文件或清理本地数据后可能无法恢复。</p>`
}
function role(){
return part('team','岗位边界与协作机制',`<p>安全负责人给出风险判断和可验证的控制要求。业务负责人决定可接受的剩余风险，变更经理批准生产窗口，平台团队实施发布与回滚。发生紧急事件时，由当班指挥按预案协调，记录每个决定和授权人。</p>`+
hierarchy('安全团队组织架构','安全负责人 · 1 人',[['架构与云 · 2 人','分区、身份、容器'],['应用安全 · 2 人','需求、代码、流水线'],['运营响应 · 2 人','检测、处置、恢复'],['治理 · 1 人','风险、合规、证据']],'8 人核心团队。运营两人负责专业研判，夜间由公司统一运维值班席先接警，再按主备表升级。')+
table('跨部门协作','协作方|共同处理|交接条件',[
['产品与业务','梳理交易后果和可接受停机时间','签认服务等级和数据范围，指定业务验收人。'],
['研发与测试','将安全要求写进验收用例','提交修复版本、正反用例与复测结果。'],
['平台与运维','审核变更窗口和停止条件','提交配置差异、监控截图与回退记录。'],
['客服、法务与隐私团队','核实受影响人群、适用义务及沟通口径','保全事实清单，由授权发言人按审定范围沟通。'],
['管理层与内审','决策预算和剩余风险，独立抽样','对延期项记录批准人、补偿措施和失效日期。']]))+
part('ability','能力模型与学习路径',hierarchy('网络安全知识体系思维导图','能够对业务风险作出判断',[['理解业务','交易流 · 影响分析'],['掌握工程','网络 · 身份 · 代码'],['运营响应','日志 · 取证 · 恢复'],['管理沟通','预算 · 证据 · 汇报']],'学习顺序可从左向右。每项能力都用一个可检查的成果证明。')+
`<p>学习时先画出退款链路，在每次跨区访问旁写明身份和权限。再选一次授权变更，提交测试报告，最后用三句话向业务说明影响范围、可选方案及决策期限。</p>`)+
part('day','安全专家的一天',flow('日常工作流程','09:00 交接/高优先级事件与变更|09:30 研判/服务与客户影响|10:30 评审/版本与例外|14:00 实施/灰度和回退验证|16:00 复核/查看告警与业务指标|17:30 交班/挂账并指定下一人','按箭头从左上读到左下。若确认交易中断或敏感数据异常，应立即切换到事件响应流程。')+
note('交班样例','订单网关规则已在试点实例生效。合成下单与退款成功。观察期到 18:30，晚班平台工程师复核拒绝率。发现合法回调受阻，立即停止扩量并恢复上一版。')+stageLink(18))+
part('routine','周期性工作计划',table('例行任务','周期|执行内容|验收依据',[
['每日','核对高优先级告警、日志心跳、备份作业和当日窗口。','值班簿有接手人、时限和待办。'],
['每周','复核高危修复、失联资产和到期例外，抽测一条通知。','周报能区分新增、存量和逾期。'],
['每月','重算运营指标，复核特权变更和供应商账号。','存档指标分母和撤权回执。'],
['每季度','异地演练、风险复评、容量与培训评审。','对账通过，遗留缺口有整改计划。'],
['每年','独立抽样，更新制度、预算和服务恢复目标。','管理层签认评审结论及次年优先级。']]))+
task('role','先用一次模拟交班测试职责分配。',['确认事件指挥与替补','明确变更审批人与执行人','约定跨部门的交接证据'])
}

function yearPage(){
 return trend()+part('evolution','架构怎样随项目演进',strip('从分散记录到可复核的运营流程','分散台账与告警|统一身份及基线|集中审计与派单|恢复演练与复核','第 1 月核实范围，第 2 至 4 月打好基础，第 5 至 8 月联通平台与运营，第 9 至 12 月验证自动化和容灾。')+link('gantt','对照 12 个月项目计划'))+
 months.map(([t,h,why,who,what,out,next,stage,n],i)=>info('moment-'+(i+1),t+' · '+h,fields([['当前优先级',why],['协作与输入',who],['工作与系统',what],['问题与验收',out],['管理层汇报',next]])+`<div class="related">${stageLink(stage)}${codeLink(n)}</div>`,i===0,pad(i+1))).join('')+
 task('year','每次汇报都应回答交易受什么影响、谁来决策、何时复查。',['核对四份清单中的责任人、权限、日志和恢复目标','在时间线上标记各项控制的验收日期','对未达标项保留期限和复查人'])
}
function architecture(){
return part('cloud','从边缘入口到订单落库',topology()+
`<p>浏览器解析入口域名后连接边缘节点。静态资源可由 CDN 缓存，含身份或订单信息的动态响应禁用共享缓存。WAF 检查应用层请求，防火墙限制回源地址，IPS 只对已验证的规则启用阻断。负载均衡器剔除异常后端，网关验证调用方和请求配额。</p>
<p>生产集群中的 <code>shop-prod / orders</code> 验证订单归属。主库记录订单状态，Redis 缓存可重建的查询结果，消息队列异步通知库存。消费者按业务事件 ID 去重，回执延迟时查原始账本。支付回调需验证来源、签名、时效和业务一致性。</p>`+
note('高可用与容量','网关和订单副本跨故障域部署。上线前记录高峰请求量、错误率与第 95 百分位延迟。域故障演练时隔离一组模拟副本，验证剩余容量和队列积压。写入状态不明时先核对交易，防止重复扣款。')+
ext(sources[6][1],'边界策略设计参考 · NIST SP 800-41'))+
part('zones','网络安全域与环境隔离',
fig('网络分区拓扑与管理通道','实线表示业务请求和管理通道，虚线表示经授权的审计输出。边缘、应用、数据之间按需放行。办公终端无法直连生产数据库。',322,()=>{
let r='';[['互联网','受控边缘'],['DMZ 隔离区','防火墙 · 代理'],['应用区','订单微服务'],['数据区','主库 · 备份']].forEach(([t,u],j)=>{r+=node(108+208*j,58,176,t,u,j===3?1:0)+(j<3?line(`M${197+j*208} 58h28`):'')});
[['办公区','受管终端'],['身份与接入','IAM · MFA'],['管理区','堡垒机 · 会话审计'],['审计区','只读分析']].forEach(([t,u],j)=>{r+=node(108+208*j,252,176,t,u,j===3?1:2)+(j<2?line(`M${197+j*208} 252h28`):'')});
return r+line('M524 217V95')+line('M732 93V215',1)+line('M614 252h27',1)+txt(503,157,'限时授权',14,'soft',550,'end')+txt(716,157,'审计事件',14,'green',550,'end')+txt(50,150,'隔离边界',15,'soft',650,'start')+txt(50,175,'管理登录与业务请求使用不同身份',14,'soft',400,'start')
})+
table('三个集群中的五种环境及用途','环境|部署与数据|放行条件',[
['开发','非生产集群 dev 命名空间，仅使用合成数据。','本地检查与单元测试通过，凭据按环境独立。'],
['测试','非生产集群 test，示例独立放在 shop-lab。','通过授权、拒绝、失败恢复及日志脱敏用例。'],
['预生产','非生产集群 staging，独立节点池、账号与网络策略。','使用相同制品和脱敏样本演练升级、降级与性能。'],
['生产','生产集群的 shop-prod 命名空间，真实订单仅供业务必要处理。','审批、备份及恢复确认后分批发布，业务验收。'],
['异地灾备','异地集群与单独管理的备份账户。','只在演练或经批准接管时启用，切换前防止双写。']])+
note('共享集群的隔离边界','同一集群的命名空间共享部分基础设施，需另配网络、权限和资源限制。需要更强隔离时，应单独评估独立集群。接入第二家公有云时，先验证身份映射、密钥归属、日志格式、跨云流量费和退出迁移，避免把管理权限复制到所有云。')+
ext('https://kubernetes.io/docs/concepts/security/multi-tenancy/','Kubernetes 多租户隔离指南')+
note('镜像怎样进入生产','本案例用 Docker 构建并在隔离环境验证订单镜像。流水线把镜像推送到内部仓库，部署清单引用已验收的镜像摘要。Kubernetes 节点通过容器运行时接口调用 containerd 拉取并运行镜像。验收时比对实际镜像标识，回退时恢复已验证的制品和配置。')+
`<div class="related">${codeLink(7)}${ext('https://kubernetes.io/docs/setup/production-environment/container-runtimes/','容器运行时') }${ext('https://kubernetes.io/docs/concepts/containers/images/','镜像与摘要')}</div>`)+
part('defense','纵深防御与零信任',
flow('纵深防御体系','边缘/清洗与请求过滤|网络/最小跨区路径|工作负载/镜像与主机基线|业务/订单归属与幂等|数据/限权、加密、备份|运营/监测、对账与恢复','从外到内检查各层控制。某一层失效时，下一层仍需独立判断。')+
flow('零信任访问架构','人员或服务/申请具体资源|身份提供方/身份与设备状态|策略决策点/角色、风险与时限|策略执行点/按资源允许或拒绝|受保护服务/操作级再授权|审计与复评/异常时终止授权','授权仅覆盖本次申请的操作。身份或设备状态异常时拒绝访问，并把原因送入审计队列。','上下文变化后重新判定')+
table('最小访问矩阵示例','来源|目标与用途|控制与验证',[
['网关身份','orders 的下单接口','只允许业务调用，测试缺少用户归属时被拒绝。'],
['orders 身份','订单库授权表、指定队列','独立服务账号，无建库权限，检查写入和重试记录。'],
['值班人员','受控管理入口','工单批准、MFA 和时间限制，结束后回看会话并核实撤权。'],
['分析人员','脱敏日志索引','只读查询，原始证据另行授权，导出动作留痕。']])+
`<div class="related">${codeLink(8)}${codeLink(9)}${ext('https://csrc.nist.gov/pubs/sp/800/207/final','NIST SP 800-207')}</div>`)+
part('soc','安全运营中心与日志链路',
fig('SOC 架构与处置分工','终端、网络与应用分别负责产生信号。自动化只补充上下文及派单，隔离和恢复由授权人员确认。',328,()=>node(141,48,238,'主机与容器','EDR · 运行时审计')+node(420,48,238,'边界与东西向流量','IDS · NDR · WAF')+node(699,48,238,'身份与业务','IAM · 网关 · orders')+node(420,161,290,'SIEM','关联、去重、保留证据',2)+node(141,272,238,'SOAR','信息补充与工单',1)+node(420,272,238,'安全运营席','定级与调查',1)+node(699,272,238,'平台与业务','协同处置和签收',1)+line('M141 83V161H272')+line('M420 83v41')+line('M699 83V161H568')+line('M420 196v39')+line('M274 177H141V235')+line('M261 272h37')+line('M540 272h37'))+
flow('日志采集与分析数据流','事件产生/记录源时间与追踪号|采集代理/缓冲、限速、重试|接收与清洗/字段白名单、脱敏|存储与归档/分权与保留策略|关联与检测/时间窗、去重键|通知与取证/回查来源和工单','追踪号用于关联，记录中移除令牌、口令和完整支付字段。注入一条合成事件，逐环节核对数量与延迟。')+
`<p>在网络镜像口旁路部署 IDS 与 NDR，留意采集丢包和加密流量的可见性限制。主机 EDR 补充进程与文件事件。日志服务中断时本地有界缓冲，达到水位先告警并保障关键审计记录。恢复后按事件标识去重。</p>`+
note('容量估算示例','假设脱敏后平均每天 80 GB，热数据保留 30 天，索引系数 1.2，共保留两份数据（主 1、备 1），再按已算容量增加 25% 余量，预计需要 80 × 30 × 1.2 × 2 × 1.25 = 7,200 GB。归档另计，留存期限由业务、法规和审计需求确定。'))+
part('change','变更、回退与灾备',
flow('订单服务发布决策','审批窗口/明确负责人和停止条件|备份配置/锁定制品与恢复点|预生产验证/用合成订单回放|小流量灰度/观察错误率与延迟|确认是否扩量/不通过则停发回退|业务核对/签收并归档','箭头显示通过后的路径。触发停止条件时暂停扩量，回到已验证的版本或只读模式。')+
ordered(['上线前由变更经理复核差异、责任人和回退演练。数据结构先做向后兼容的扩展，保留旧读取路径。','模拟窗口按 5%、25%、100% 分批。每批观察至少 15 分钟且新版至少 100 笔，回退后旧版全量至少 15 分钟且至少 1,000 笔。合法订单被拒或账实不符立即停止，错误率比基线高 0.5 个百分点持续 5 分钟也停止。','恢复上一版配置和制品。已提交订单先核对事务与消息，数据库恢复需单独评估写入损失并获批准。业务签收仅确认旧版恢复。新版整改复测、重新获批后从 5% 灰度开始。','灾备时先确认原主写入已隔离，选可验证的恢复点，在隔离网络核查订单数量、金额和幂等处理。未通过时保留原数据，暂停写入并升级指挥。'])+
`<div class="related">${link('case-10','查看异地恢复演练')}${link('resilience','核对单域故障容量')}${link('ops-monitor','打开值班监控清单')}</div>`)+
task('arch','沿着一个请求检查访问控制、日志和恢复链路。',['每条跨区路径都有调用身份和拒绝用例','关键日志已脱敏且能回查原始时间','恢复演练包括业务对账和防双写'])
}
const extras={
4:()=>flow('安全风险评估','定义损失/资产与业务后果|校验依据/频率和现有控制|评估剩余风险/影响与可能性|确定责任人/规避、降低、转移或接受|验证效果/按原口径复评|签认或重开/跟踪剩余风险','示例用影响 1 至 5 乘可能性 1 至 5。15 至 25 为高，6 至 14 为中，1 至 5 为低。高风险当天升级，重大业务影响允许人工上调。','风险超限时重新评估',true)+`<div class="riskchips"><span>高 · 15–25</span><span>中 · 6–14</span><span>低 · 1–5</span></div>`,
10:()=>flow('漏洞管理闭环','接收供应商通告/比对版本清单|业务复核/确认适用性|排期与临时控制/责任人和时限|分批更新/业务健康检查|独立复测/版本和回归用例|关闭工单/证据与时间戳','未完成复测的项继续计入未结。确有困难时记录例外与到期日。','复测失败则重新排期',true),
13:()=>flow('DevSecOps 安全流水线','代码评审/提交记录与责任人|构建前检查/单测、静态与依赖检查|制品登记/镜像摘要与物料清单|预生产/验签、回归与回退|生产批准/灰度与指标观察|归档与跟踪/关联提交和运行版本','发现阻断项时停止晋级，退回研发修复。例外需申请并记录到期时间。'),
18:()=>flow('安全事件应急响应','核实信号/保存原始时间与证据|指挥定级/评估范围和通报义务|遏制影响/经批准限制受影响路径|清理与修正/复核可信状态|恢复验证/分批恢复与对账|复盘整改/跟踪责任与期限','全过程记录证据访问和决策。法务、隐私和业务沟通可并行启动，依适用要求决定通知时点。','恢复验证未通过则重新遏制',true)
};
function work(){
 return note('使用方法','选择任务查看操作步骤。临时事故可直接进入 '+A('step-18','应急响应')+'。所有生产操作都需结合 '+A('change','变更与回退流程')+'。')+phases.map(([title,ic,b,e,desc,out],j)=>`<section id="phase-${j}" data-label="${title}"><h3 class="sub">${icon(ic,20)}${title}</h3><p>${desc}${out}</p></section>`+stages.slice(b-1,e).map(([name,obj,base,input,steps,tools,trouble,risk,deliver,accept,n],i)=>{
 const k=i+b;return info('step-'+k,name,`<p>${esc(obj)}</p>`+fields([['原理与前提',base],['输入资料',input]])+(extras[k]?.()||strip(name+'流程',processNodes[k-1],'按箭头顺序执行，每一步都应保留可复核的记录。'))+`<h4>实施步骤</h4>`+ordered(steps)+(k===18?table('内部事件分级与升级规则','级别|初判信号|接手与升级|转入观察或关闭依据',decisionMatrix,['14%','27%','35%','24%'])+note('内部演练约定','接手时限从首次检测起算。值班人员无法确认影响范围时按较高等级响应，主班无回执立即呼叫备班。通知义务由法务和隐私负责人同步研判，内部时间目标不能代替适用的法定时限。'): '')+fields([['工具与场景',tools],['常见问题',trouble],['生产与回退',risk],['交付物',deliver],['验收条件',accept]])+`<div class="related">${codeLink(n)}${practiceLinks(k)}${({16:link('ops-monitor','看板与监控阈值'),17:link('ops-rules','交易告警与单元测试'),18:link('ops-runbooks','业务故障处置卡'),19:link('resilience','容量与恢复验证'),21:link('ops-improve','复盘与优化验收')})[k]||''}${cases.map((a,j)=>a[6]===k?link('case-'+(j+1),'案例 · '+a[0]):'').join('')}</div>`,k===1,pad(k))
 }).join('')).join('')+task('workflow','同一项工作要能从输入追踪到验收记录。',['识别受影响的服务和数据','给每项控制补充失败情形和回退条件','把复测结果交给独立复核人'])
}

function toolsPage(){
 return part('select','先确定试点的通过条件',ordered(['拿一份脱敏业务样本，固定测试周期与资源上限。记录漏采、重复、处理延迟和维护工时。','选择一条订单链路，测量工具不可用时的服务行为。检查升级窗口、身份接入、数据驻留和导出权限。','对同一范围算三年成本，计入授权、算力、存储、培训、夜间响应与迁移成本。以原始数据导出和回退演练结束试点。'])+note('选型边界','下列产品是候选项，功能和授权范围有差异。商业方案的可用区域与实际报价以采购核实为准。维护投入为模拟团队的相对判断。'))+
 part('options','按类别比较',table('候选方案与适用场景','类别|开源方案|商业方案|用途',tech.map(([k,a,b,use],i)=>[A('tool-'+(i+1),k),ext(techLinks[i][0],a),ext(techLinks[i][1],b),use]),['16%','21%','25%'],[0,1,2]))+tech.map(([k,a,b,use,where,how,cost],i)=>info('tool-'+(i+1),k,fields([['候选项',a+' / '+b],['部署与依赖',where],['取舍与建议',how],['维护投入',cost]]),false,pad(i+1))).join('')+
 task('tools','把采购决策建立在同一数据样本与成本口径上。',['确认许可证和服务地区','完成不可用场景演练','验证历史数据导出和迁移'])
}
function casesPage(){
 return cases.map(([k,risk,plan,ops,result,review,step,n],i)=>info('case-'+(i+1),k,fields([['场景与风险',risk],['方案与架构',plan]])+'<h4>实施过程</h4>'+ordered(ops)+fields([['模拟验证',result],['复盘与改进',review]])+`<div class="related">${stageLink(step)}${codeLink(n)}</div>`,i===0,pad(i+1))).join('')+
 task('cases','把案例迁移到自己的组织前，重新定义影响范围和验收阈值。',['替换业务依赖和授权范围','确认出现异常时的停止条件','使用自己的基线重算结果'])
}
function codePage(){
 return link('ops-rules','另见稳定性专章中的订单告警、规则测试与延迟查询')+note('示例使用边界','代码按纯文本提供，网页不会执行。每例可独立阅读，测试空间 shop-lab 与生产 shop-prod 隔离。复制后先替换占位值，核对所用版本的官方文档。涉及策略写入的示例须先经审批，并保留受控回退通道。','warn')+sampleChecks()+
 examples.map(([name,lang,purpose,env,src,use,out,check,rollback,url],i)=>info('code-'+(i+1),name,fields([['用途',purpose],['环境与依赖',env]])+(i===10?block(src,lang,'example-11','audit.rules.yml')+link('audit-tests','下载 audit.test.yml 并复现 4 组测试'):block(src,lang,'example-'+pad(i+1)))+fields([['使用方法',use],['预期结果',out],['验证方法',check],['风险与回退',rollback]])+linuxResult(i+1,src)+ext(url,'查阅官方文档'),i===0,pad(i+1))).join('')+
 task('code','示例的预期输出需要在目标版本重新核对。',['确认执行账户和隔离环境','运行成功与失败两类用例','确认回退后无残留策略或临时权限'])
}
function planPage(){
 const totals=[2,3,4].map(n=>budgets.reduce((t,row)=>t+row[n],0));
 return part('gantt','范围与关键路径',`<p>首年围绕下单、支付回执和退款建设保护能力。覆盖 500 台服务器、200 个微服务和 3 个集群。办公终端换代与数据中心扩建另行立项。澄川科技采用标准版，8 人团队主责，业务与平台按里程碑参与。</p>`+gantt()+link('year','查看负责人各阶段汇报'))+
 part('wbs','工作分解与阶段验收',projects.map(([t,a,b,steps,dep,mark,accept,r,o],i)=>info('work-'+(i+1),'M'+a+(b>a?'–M'+b:'')+' · '+t,fields([['前置依赖',dep],['执行 / 批准',r+' / '+o]])+'<ul>'+steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>'+fields([['交付节点',mark],['验收条件',accept]]),i===0,pad(i+1))).join(''))+
 part('raci','RACI 责任分配',table('项目责任矩阵','阶段|执行 R|批准 A|协商 C|知会 I',projects.map(r=>[r[0],...r.slice(7)])))+
 part('cost','资源与首年预算',note('标准版首年合计 '+totals[1]+' 万元','含现有 8 人团队全成本 288 万元。新增额度 132 万元，其中 12 万元为应急储备。下表为案例规划假设，人民币万元，按首年全周期测算。')+
 table('资源清单及估算依据','资源|测算口径|基础版|标准版|企业版',budgets,['17%','46%','12%','12%','13%'])+
 `<div class="costs">${totals.map((n,i)=>`<div>${['基础版','标准版','企业版'][i]}<strong>${n} 万元</strong>新增 ${n-288} 万元</div>`).join('')}</div><p>基础版优先复用现有平台，团队维护压力较大。标准版扩大可检索日志和恢复资源。企业版增加托管响应与容量。立项后应用试点数据核对吞吐量、授权单位和日志保存期，超支需重新审批。</p>`)+
 part('riskplan','项目风险与退出条件',table('项目风险登记册','风险|触发条件|责任人|预防与应对|回退或退出标准',risks))+
 part('handover','交接与持续运维',ordered(['将架构版本、策略清单、资产责任表、恢复演练及例外登记册统一索引。核对交接后平台账号可用且原临时权限已回收。','由业务抽取一笔合成订单，运营回查日志，平台验证恢复，内审独立对照工单与证据。未通过项标明影响和处置人。','5 台未纳管服务器分别指定跟进人，在 30 天内对账。3 项高危逾期当天复核。同步移交误报治理与灾备整改记录，未结事项按风险升级，次年重新验收。'])+link('metric-actions','查看三项未达标指标的整改分工')+'　'+link('form-13','使用项目验收模板'))+
 task('plan','阶段完成由交付与验证证据决定。',['每个里程碑有批准人','确认储备金动用条件','移交运维值班表和遗留风险'])
}
function dashboard(){
 const indexes=metrics.map(([name,calc,source,x,y,u,goal,d,action],i)=>{
 const v=Number((x/y*(u==='%'?100:1)).toFixed(2)),good=(v-goal)*d>=0;
 return {name,calc,source,x,y,u,goal,d,action,v,good}
 });
 const misses=indexes.filter(a=>!a.good).length;
 return part('snapshot','运营仪表盘',`<p>${indexes.length-misses} 项达到目标，${misses} 项需要跟进。选择指标查看公式、来源与改进建议。条形表示从零到当前值的相对位置，竖线表示该项的目标。</p><div class="kpis">`+indexes.map(({name,v,u,good,goal,d},i)=>{
 const scale=u==='%'?100:Math.max(v,goal)*1.22;
 return A('metric-'+(i+1),`<span>${name}</span><strong>${v}${u}</strong><small>${good?'达标':'待改进'}</small><div class="meter"><i style="width:${v/scale*100}%"></i><em style="left:${goal/scale*100}%"></em></div><span>目标 ${d>0?'≥':'≤'} ${goal}${u}</span>`,'metric '+(good?'':'miss'))
 }).join('')+`</div>`+note('读数与决策','47 ÷ 50 = 94%，离 95% 的高危按期目标还差 1 个百分点。同样的 50 项至少要有 48 项按期复测。已逾期的项目补做验证后可关闭，但不得追改当时的履约记录。')+
 `<p>告警误报占比 18%，先从重复量最高的规则抽样。4 次灾备演练中 1 次未通过，即使年末恢复耗时达到 48 分钟、数据缺口 3 分钟，年度通过率仍为 75%。</p>`)+
 part('metricdefs','统计口径与改善措施',`<p>以订单服务属地时间作为统计边界。分母为零时标为无样本，缺失时间戳的记录另列。百分比按分子除以分母再乘 100% 计算。平均时间反映本期已完成样本。正式报告应另列最大值和未结样本，避免掩盖长尾。术语中的“本期”按每项标注的周期理解。</p>`+indexes.map(({name,calc,source,x,y,u,goal,d,action,v},i)=>info('metric-'+(i+1),name,fields([['定义与公式',calc],['数据与周期',source],['本期示算',x+' ÷ '+y+(u==='%'?' × 100%':'')+' = '+v+u+'，目标 '+(d>0?'≥':'≤')+goal+u],['管理动作',action]]),i===0,pad(i+1))).join(''))+
 part('metric-methods','容易混淆的两个分母',
 table('两项补充统计，单独核对，不计入上方 12 项','指标与周期|分子和分母|模拟样本与目标|用途与下一步',[
 ['总体漏洞修复率 · 月度','台账按资产与漏洞去重。本月复测通过数 ÷（月初未结数 + 月内新增有效数）。','本月 100 ÷ 125 × 100% = 80%，达到 ≥80% 的内部目标。','跟踪整体积压，逐项安排余下 25 项。高危按期率只看本月到期的 50 项，另核对截止时间。'],
 ['误报率 FPR · 每周离线验证','在有真实标签的验证集中，误触发数 ÷ 全部正常样本数。正常样本包括未触发告警的记录。','独立验证集中 1,800 条正常样本有 36 条误触发，FPR = 2%，目标 ≤2%。','衡量规则对正常业务的干扰。同批保留异常样本检查漏报。仅凭告警台账无法计算 FPR。']
 ],['19%','28%','25%','28%'])+
 `<p>值班台账中 200 条已判定告警有 36 条误报，18% 表示告警复核负担。离线验证中的 2% 则回答正常业务被错误告警的概率。两组数据来源不同。</p>`+
 ext('https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall','误报率、精确率与召回率的定义'))+
 part('metric-actions','未达标项的整改分工',table('首年验收后的复核安排','项目|本期 / 目标|责任人与措施|复核与证据',followups,['18%','17%','34%','31%'])+formLink(12))+
 link('service-objectives','计算订单失败预算与发布条件')+task('metrics','检查目标、样本量与分母变化，再据此分配资源。',['复核三项未达标指标','单列缺失与未结样本','为整改设置复查日期'])
}
function templates(){return note('如何使用','建议用同一服务 ID 关联资产、风险、变更和验收记录。证据填受控存储位置，避免把原始日志、口令或个人信息复制进通用模板。')+forms.map(([name,desc,src],i)=>info('form-'+(i+1),name,'<p>'+esc(desc)+'</p>'+block(src,'txt','template-'+pad(i+1)),i===0,pad(i+1))).join('')+task('forms','归档前检查模板是否可以还原决策过程。',['确认编号、日期、版本及责任人','移除敏感信息与演示数据','核对签收和复审日期'])}
function references(){return part('glossary','常用缩写速查',table('术语表','缩写|英文全称|含义',glossary,['16%','45%','39%']))+part('standards','框架与标准',note('适用范围','标准与技术文档用于帮助设计和核查控制措施。项目需另行确认适用地域、行业和合同义务，本文不构成合规认证或法律意见。')+sources.map(([label,url,desc])=>`<div class="ref">${ext(url,label)}<p>${desc}</p></div>`).join(''))+part('practicerefs','工程与事件响应参考',practiceRefs.map(([label,url,desc])=>`<div class="ref">${ext(url,label)}<p>${desc}</p></div>`).join('')+`<p>具体产品的官方文档见 ${A('tools','工具选型')} 和 ${A('code','代码示例')}。网络条件、版本和组织制度会影响可用功能。</p>`)+task('refs','使用标准时保留版本和适用范围。',['核对引用条款适用的系统范围','记录产品和标准版本','确认控制责任人和复核证据'])}

const generators=[home,role,yearPage,architecture,stabilityPage,work,toolsPage,casesPage,codePage,planPage,dashboard,templates,references];
const body=chapters.map(([id,title,ic,intro],i)=>{
 const inside=generators[i]();
 if(!i)return `<article class="chapter active" id="home">${inside}</article>`;
 const next=chapters[(i+1)%chapters.length],prev=chapters[i-1];
 return `<article class="chapter" id="${id}"><div class="reading"><div class="paper"><div class="chintro"><div class="eyebrow">第 ${pad(i)} 章</div><h2>${title}</h2><p>${intro}</p>${inside.includes('<details')?`<button class="expandall">${icon('list',16)}<span>展开全部</span></button>`:''}</div>${inside}<div class="pages">${A(prev[0],'← '+prev[1])}${A(next[0],next[1]+' →')}</div></div><aside class="toc"><h4>${icon('list',16)} 本章目录</h4><nav aria-label="${title}章节"></nav></aside></div></article>`
}).join('');
const navItem=([id,t,ic])=>A(id,icon(ic,19)+t,'navitem');
const sidebar=navItem(chapters[0])+[['认识岗位',1,3],['架构与实践',3,9],['规划与运营',9,11],['资料库',11,13]].map(([name,s,e])=>`<details open><summary>${name}${icon('down',14)}</summary>${chapters.slice(s,e).map(navItem).join('')}</details>`).join('');
const xbtn=`<button data-dismiss aria-label="关闭">${icon('close',21)}</button>`;
const html=`<!doctype html>
<html lang="zh-CN" data-theme="light">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>企业级网络安全专家生产环境工作流程与技术架构全景指南</title>
<meta name="description" content="以订单服务为例，学习网络安全专家的生产架构、日常流程、稳定性保障、告警验证、故障处置和首年项目规划。"><meta name="referrer" content="no-referrer"><link rel="icon" href="data:image/svg+xml,${encodeURIComponent(logo.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '))}">
<style>${read('style.css')}
${read('stability.css')}</style></head>
<body><a href="#main" class="skip">跳到正文</a>
<header><button id="menubtn" aria-controls="sidebar" aria-label="打开导航" aria-expanded="false">${icon('menu',23)}</button>${A('home',logo+'<strong>网络安全实战手册</strong>','brand')}
<button id="searchOpen" aria-label="搜索全书">${icon('search',18)}<span>搜索章节、代码或模板</span><kbd>Ctrl K</kbd></button>
<div class="topright"><button id="theme" aria-label="切换深浅主题" title="切换深浅主题">${icon('moon',20)}${icon('sun',20)}</button><span></span><button id="print" aria-label="打印全书或另存为 PDF" title="打印全书或另存为 PDF">${icon('print',19)}<span>打印 / PDF</span></button></div></header>
<div id="shade" hidden></div><aside id="sidebar" class="sidebar" aria-label="手册导航"><nav aria-label="全书目录">${sidebar}</nav><div class="sidefoot"><div title="各章最远浏览比例的平均值，未访问章节计为零"><span>全书浏览进度</span><b id="pct">0%</b></div><div class="rail"><i></i></div><a href="#role" id="resume" hidden>继续阅读</a></div></aside>
<main id="main" tabindex="-1"><p id="saveNotice" hidden role="status">当前浏览器不允许本地保存。阅读进度和勾选状态只在本次打开时有效。</p>${body}</main>
<dialog id="finder" aria-label="搜索手册"><div class="findhead">${icon('search',22)}<input id="query" type="search" aria-label="输入搜索词" placeholder="搜索全书…" autocomplete="off">${xbtn}</div><div id="hint" aria-live="polite"></div><div id="results"></div></dialog>
<dialog id="viewer" aria-labelledby="viewtitle"><div class="vbar"><b id="viewtitle"></b><button id="zminus" aria-label="缩小">${icon('minus')}</button><button id="zreset" title="重置缩放">100%</button><button id="zplus" aria-label="放大">${icon('plus')}</button>${xbtn}</div><div id="canvas"></div><p>拖动或用方向键平移，加减按钮或滚轮缩放，点击百分比复位。按 Esc 关闭。</p></dialog>
<div id="toast" role="status"></div><button id="back" title="返回顶部" aria-label="返回顶部" hidden>${icon('up',19)}</button>
<div class="bottom"><i></i></div>
<noscript><style>article.chapter{display:block}.sidebar,header,.toc,.zoom,.expandall,.bar input,.bottom{display:none}main{margin:auto;padding:18px}</style>启用 JavaScript 后可使用搜索、图表缩放及阅读进度。</noscript>
<script>${read('client.js')}
${read('stability-client.js')}</script></body></html>`;
if(/<dd>(?:-?1)?</.test(html)||/undefined|\[object Object\]|NaN/.test(html)||!metrics.every(row=>html.includes(esc(row[8]))))throw Error('Invalid rendered data');
write('network-security-expert-guide.html',html);
console.log('HTML characters',html.length,'figures',figCount,'tables',tno);



