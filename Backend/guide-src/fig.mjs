import {cases} from './case-meta.mjs'
export const icons={
 logo:'M12 2 21 7v10l-9 5-9-5V7z M9.5 9l-3 3 3 3 M14.5 9l3 3-3 3',
 menu:'M3 6h18M3 12h18M3 18h18',
 book:'M12 6C9 3 5 4 2 4v15c3 0 7-1 10 2 3-3 7-2 10-2V4c-3 0-7-1-10 2v15',
 search:'M19 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M17 16l5 5',
 close:'M5 5l14 14M19 5 5 19', moon:'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z',
 sun:'M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.6 1.6m12.8 12.8L20 20M4 20l1.6-1.6M18.4 5.6 20 4',
 print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11.5h1',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 arrow:'M5 12h14m-6-6 6 6-6 6', up:'M12 20V4m-6 6 6-6 6 6',
 caret:'M9 6l6 6-6 6', copy:'M9 9h12v12H9zM5 15H3V3h12v2',
 expand:'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6', check:'M4 13l5 5L20 6',
 chart:'M8 3h8v5H8zM2 16h8v5H2zM14 16h8v5h-8zM12 8v4M6 16v-4h12v4',
 code:'M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18', warn:'M12 3 1.5 21h21zM12 9v5m0 3v.2',
 tip:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M12 11v6m0-10v.4',
 layers:'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
 monitor:'M2 4h20v13H2zM8 21h8m-4-4v4', server:'M3 3h18v7H3zM3 14h18v7H3zM7 6.5h.5M7 17.5h.5',
 db:'M3 6a9 3 0 1 0 18 0A9 3 0 1 0 3 6v12a9 3 0 1 0 18 0V6M3 12a9 3 0 1 0 18 0',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
 stack:'M3 5h18M3 12h18M3 19h18', link:'M10 14l10-10m-8 0h8v8m-3 1v7H4V7h6',
 list:'M3 5h2M3 12h2M3 19h2M9 5h12M9 12h12M9 19h12',
 zip:'M5 2h9l5 5v15H5zM14 2v6h5M10 3h1m-1 3h1m-1 3h1m-1 3h1m-2 3h3v3H9z',
 minus:'M4 12h16',plus:'M4 12h16M12 4v16'}
export const ico=(n,w=18)=>'<svg class="ico" aria-hidden="true" width="'+w+'" height="'+w+'" viewBox="0 0 24 24"><path d="'+icons[n]+'"/></svg>'
const c=['#2563cf','#087f79','#7152bf','#b25819','#46647e']
const fill=['#eff5ff','#e8f8f3','#f4f0ff','#fff5e8','#f1f5f9']
const rect=(x,y,w,h,f,stroke='none',r=10)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${stroke}"/>`
const txt=(x,y,t,s=16,col='#20334d',weight=500,anchor='middle')=>`<text x="${x}" y="${y}" font-size="${s}" text-anchor="${anchor}" font-weight="${weight}" fill="${col}">${t}</text>`
const path=(d,color='#8298ae',arrow=true,dash=false)=>`<path d="${d}" stroke="${color}" fill="none" stroke-width="1.7" ${arrow?'marker-end="url(#arr)"':''} ${dash?'stroke-dasharray="5 5"':''}/>`
const line=(x,y,xx,yy,back=false)=>path('M'+x+' '+y+'L'+xx+' '+yy,'#7791ab',true,back)
function node(x,y,w,label,sub='',i=0,h=64,icon=''){
 let z=icon?16:0
 return rect(x,y,w,h,fill[i],c[i]+'61')+
 (icon?`<g transform="translate(${x+15} ${y+h/2-12})" stroke="${c[i]}" fill="none" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[icon]}"/></g>`:'')+
 txt(x+w/2+z,y+h/2+(sub?-3:6),label,17,c[i],650)+
 (sub?txt(x+w/2+z,y+h/2+19,sub,14,'#455d74'): '')
}
function sequence(labels,steps){
 const w=760/labels.length, x=i=>30+w*(.5+i)
 const h=85+steps.length*54
 let s=labels.map((label,i)=>node(x(i)-w/2+7,15,w-14,label,'',i%3,43)+path('M'+x(i)+' 58V'+(h-8),'#c8d5df',false,true)).join('')
 steps.forEach(([a,b,t,reply=b<a],i)=>{
   const y=103+i*54
   s+=line(x(a),y,x(b),y,reply)+txt((x(a)+x(b))/2,y-10,t,15,reply?c[1]:c[4],600)
 })
 return [h,s]
}
function lanes(rows){
 let s=''
 rows.forEach(([tag,list],i)=>{
 let w=(654-(list.length-1)*32)/list.length, y=18+94*i
 s+=rect(15,y-5,790,78,'#f7f9fc')+txt(75,y+39,tag,15,c[4],650)
 list.forEach((t,j)=>{
 let x=138+j*(w+32),[a,b]=t.split('|')
 if(j)s+=line(x-31,y+34,x-4,y+34)
 s+=node(x,y,w,a,b,(i+j)%3,68)
 })
 })
 return [rows.length*94+10,s]
}
function snake(list,n=3){
 let rows=Math.ceil(list.length/n),s='',w=(774-(n-1)*42)/n
 list.forEach((value,i)=>{
 let row=Math.floor(i/n),j=i%n,rev=row%2,x=23+(rev?n-1-j:j)*(w+42),y=16+row*106
 let [a,b]=value.split('|')
 s+=node(x,y,w,a,b,row%3,68)
 if(j>0)s+=rev?line(x+w+41,y+34,x+w+3,y+34):line(x-41,y+34,x-3,y+34)
 else if(i)s+=line(x+w/2,y-37,x+w/2,y-3)
 })
 return [rows*106-6,s]
}
function diagnosis(flow){
 const box=(x,y,idx,tone,w=364)=>node(x,y,w,...flow[idx],tone,70)
 const branch=(x,y,label,tone)=>{
   const width=label.length*15+14
   return rect(x-width/2,y-14,width,22,fill[tone],c[tone]+'44',6)+txt(x,y+2,label,14,c[tone],650)
 }
 let s=box(16,10,0,3,788)+path('M198 80V111')
 s+=box(16,115,1,0)+box(440,115,2,4)
 s+=box(16,222,3,0)+box(440,222,4,4)
 for(const y of [150,257]){
   s+=line(380,y,436,y)+branch(408,y,'否',4)
   s+=line(198,y+35,198,y+68)+branch(221,y+55,'是',1)
 }
 s+=box(16,329,5,2)+line(380,364,436,364)+box(440,329,6,0)
 s+=path('M622 399V423H198V453')+path('M622 423V453')
 s+=branch(405,426,'未通过',3)+branch(663,430,'通过',1)
 s+=box(16,457,7,3)+box(440,457,8,1)
 return [538,s]
}
const diagrams={
 review:['从提交到放量，谁来决定是否继续',()=>{
 let s=node(18,14,208,'作者写清需求','给出反例与回退办法',0)
 s+=line(226,46,276,46)+node(280,14,238,'本地检查并提交 PR','类型、格式与相关测试',0)
 s+=node(571,14,213,'修复并更新提交','补回归，重新取证',3)+line(571,46,522,46)
 s+=path('M399 78V103H214V124')+path('M399 103H556V124',c[2],true,true)
 s+=node(70,128,288,'CI · 必检','隔离构建、订单回归与依赖检查',1)
 s+=node(426,128,260,'AI · 按需','追踪调用链，提出反例',2)
 s+=line(214,192,214,229)+path('M556 192V229',c[2],true,true)
 s+=node(173,233,452,'人工复核 · 可以合并吗？','核对当前提交、业务规则与阻断项',4)
 s+=path('M625 265H730V82')+txt(675,254,'否',15,c[3],650)
 s+=line(399,297,399,336)+txt(423,321,'是',15,c[1],650)
 s+=node(235,340,328,'合并与预发布验收','核对镜像与迁移，审批后灰度',0)
 s+=line(399,404,399,443)+node(262,447,274,'对账与指标正常吗？','错单、错误率与尾延迟',4)
 s+=line(262,479,203,479)+txt(232,467,'是',15,c[1],650)
 s+=node(15,447,184,'继续放量','记录版本与验证结果',1)
 s+=line(536,479,591,479)+txt(566,467,'否',15,c[3],650)
 s+=node(595,447,189,'停止放量','按预案恢复并对账',3)+path('M784 479H806V46H788',c[3])
 return [527,s]
 }],
 secauth:['查单授权路径与拒绝结果',()=>{
 let s=''
 const rows=[
  ['访问令牌和账号有效吗？','检查签名、时效、签发方、受众和账号','401 · 身份无效','不进入订单查询'],
  ['订单号是有效的 UUID 吗？','在路由参数管道中解析','400 · 请求参数错误','只返回格式错误信息'],
  ['在本人订单中找到了吗？','数据库条件同时包含 id 和 userId','404 · 订单不存在','不区分归属不符和查无记录']
 ]
 rows.forEach(([label,sub,status,hint],i)=>{
   const y=16+i*111
   s+=node(22,y,384,label,sub,0)+line(406,y+32,501,y+32)+txt(453,y+22,'否',15,c[3],600)+node(505,y,293,status,hint,3)
   s+=line(214,y+64,214,y+108)+txt(235,y+93,'是',15,c[1],600)
 })
 s+=node(22,349,384,'200 · 返回本人订单','仅选六个字段，禁止缓存',1)
 s+=node(505,349,293,'查询依赖异常','返回服务错误并告警，禁止放行',4)
 s+=path('M406 287H453V381H500',c[4],true,true)+txt(468,343,'异常',14,c[4],600,'start')
 s+=txt(410,443,'账号或订单查询发生依赖故障时都返回服务错误，不能误报身份无效或查无记录。',15,c[4],500)
 return [462,s]
 }],
 secincident:['安全事件分级、隔离与恢复条件',()=>{
 let s=node(98,12,624,'确认影响范围与风险等级','数据暴露、密钥泄露或大范围无法下单为 P1，仅部分受阻且无上述风险为 P2',3)
 s+=path('M410 76V93H214V109')+path('M410 93H606V109')
 s+=node(34,112,360,'值班人控制影响','隔离受影响入口或副本，暂停放量',0)
 s+=node(426,112,360,'记录人同步留证','记录时间线、版本与受影响对象',2)
 s+=path('M214 176V194H410V211')+path('M606 176V194H410',undefined,false)
 s+=node(98,214,624,'按原因修复并逐副本复验','撤销泄露凭据或修复授权条件，确认合法请求可用且违规请求被拒',0)
 s+=line(410,278,410,307)+node(98,310,624,'安全和业务共同确认后小流量恢复','两个完整的 5 分钟窗口内，交易、审计、权限检查均通过吗？',2)
 s+=path('M410 374V397H214V426')+path('M410 397H606V426')
 s+=txt(315,390,'否',14,c[3],650)+txt(510,390,'是',14,c[1],650)
 s+=node(34,429,360,'立即重新隔离','出现错误放行立即处置，不等窗口结束',3)
 s+=node(426,429,360,'分批扩大流量','持续观察，补充回归与复盘记录',1)
 s+=path('M34 461H13V144H31',c[3],true,true)
 return [510,s]
 }],
 ...Object.fromEntries(cases.map(v=>[v.id,[v.name+'排查流程',()=>diagnosis(v.flow)]])),
 stability:['下单的关键依赖与故障退路',()=>{
 let s=rect(12,10,796,120,'#f4f8fc','#d7e5f1')+txt(28,36,'同步下单',16,c[4],650,'start')
 s+=node(28,50,206,'入口','限速 · 超时预算',0)+node(306,50,206,'健康 API 副本','认证 · 幂等键',0)+node(584,50,206,'数据库事务','订单 · 库存 · Outbox',1)
 s+=line(234,82,302,82)+line(512,82,580,82)
 s+=path('M687 114V175')+txt(713,154,'提交后',14,c[1],600,'start')
 s+=node(584,179,206,'投递进程','领取未发送事件',2)+node(306,179,206,'按任务分队列','退避 · 重试 · 死信',2)+node(28,179,206,'后台消费者','去重 · 通知 · 标签',2)
 s+=line(584,211,516,211)+line(306,211,238,211)
 s+=rect(12,265,796,105,'#fff7eb','#f1cd9f')+txt(28,292,'异常时怎样保护订单',16,c[3],650,'start')
 for(const [i,label,desc] of [[0,'通知服务超时','保留事件，延迟补发'],[1,'单个实例异常','摘流后用原键重放'],[2,'无法确认库存','停止成交，核对主库']]){
   const x=132+i*278
   s+=txt(x,321,label,16,c[3],600)+txt(x,346,desc,14,c[4])
 }
 return [382,s]}],
 incident:['一次下单延迟告警的处置时间线 · 模拟',()=>{
 let s=txt(25,32,'下单成功响应 P99',17,c[0],650,'start')+txt(795,32,'每柱为独立的 5 分钟窗口',14,c[4],500,'end')
 for(const v of [0,300,600,900]){
   const y=239-v/5
   s+=txt(78,y+5,v+' ms',13,c[4],500,'end')+path('M92 '+y+'H793',v===300?'#c67b38':'#dce4ee',false,v===300)
 }
 const rows=[['09:55–10:00',190,'r17 基线'],['10:00–10:05',840,'r18 告警'],['10:05–10:10',null,'定位与回退'],['10:10–10:15',205,'复验一'],['10:15–10:20',193,'复验二']]
 rows.forEach(([time,value,label],i)=>{
   const x=161+140*i,k=[0,3,4,1,1][i]
   if(value)s+=rect(x-37,239-value/5,74,value/5,c[k],'none',4)+txt(x,263-value/5,value+' ms',15,'#fff',700)
   else s+=rect(x-60,103,120,61,fill[4])+txt(x,127,'处置中',16,c[k],600)+txt(x,151,'未给出样本值',14,c[k])
   s+=txt(x,264,time,14,c[4])+txt(x,288,label,15,c[k],600)
 })
 s+=rect(18,310,784,77,fill[4])+txt(410,340,'10:05 暂停放量     →     10:06 查锁等待     →     10:07 定位外调     →     10:08 开始回退',16,c[4],600)
 s+=txt(410,369,'虚线为本次优化的 P99 验收线 300 ms。线上慢请求告警按超过 300 ms 的比例触发。',15,c[4])
 return [400,s]}],
 arch:['生产环境整体架构',()=>{
 let s=rect(12,98,796,119,'#f3f7fd','#cfdded',14)+txt(30,125,'无状态实例',15,c[4],600,'start')
 s+=node(34,12,196,'客户端','Web · App',4,64,'monitor')+node(312,12,196,'接入网关','Nginx · TLS',0,64,'lock')+node(590,12,196,'可观测平台','日志 · 指标 · 追踪',2,64,'chart')
 s+=line(230,44,309,44)+txt(270,33,'HTTPS',13,c[4])+path('M410 76V111H132V135')+path('M410 111V135')+path('M410 111H688V135')
 s+=node(34,138,196,'NestJS · A','订单 / 用户 / 商品',0,64,'server')+node(312,138,196,'NestJS · B','订单 / 用户 / 商品',0,64,'server')+node(590,138,196,'更多实例','按负载扩容',0,64,'server')
 s+=path('M786 170H800V44H790','#7a65bb',true,true)
 s+=path('M132 202V238H688V202M410 202V238','#8298ae',false)+path('M132 238V268')+path('M410 238V268')+txt(271,258,'内网访问',14,c[4])
 s+=node(34,271,196,'PostgreSQL','订单 · 库存 · 事件',1,68,'db')+node(312,271,196,'Redis','缓存与队列分离',1,68,'layers')+node(590,271,196,'Worker','通知 · 对账',2,68,'code')
 s+=line(508,305,586,305)+txt(547,295,'消费',14,c[4])+path('M132 339V372H410V342')+txt(271,363,'Outbox 投递进程',14,c[1],600)
 return [390,s]}],
 gantt:['六周迭代甘特图',()=>{
 let s=rect(14,9,792,307,'#f7f9fc')
 for(let i=0;i<6;i++)s+=txt(251+98*i,38,'W0'+(i+1),15,c[4],650)+path('M'+(202+98*i)+' 47v257','#dbe4ef',false)
 ;['需求与接口','工程与数据','订单与库存','支付与通知','联调与压测','灰度与演练'].forEach((t,i)=>{
 let y=52+i*43
 s+=txt(38,y+21,t,16,'#223956',600,'start')+rect(208+98*Math.max(i-1,0),y,i?184:86,28,c[[0,0,1,1,2,2][i]],'none',6)
 })
 return [328,s]}],
 client:['前后端交互与安全重试',()=>sequence(['浏览器','订单 API','PostgreSQL'],[[0,1,'① 购买两件 · 幂等键 K'],[1,2,'② 建单、扣库存并写事件'],[2,1,'③ 事务提交 · 订单 A'],[1,0,'④ 响应途中断线'],[0,1,'⑤ 原参数和 K 重试'],[1,2,'⑥ 唯一键冲突后读取订单'],[2,1,'⑦ 读到同一订单 A'],[1,0,'⑧ 201 · 仍返回订单 A']])],
 request:['HTTP 请求与异常分支',()=>lanes([['网络接入',['DNS 解析|缓存或查询','TLS 握手|校验证书','CDN / WAF|按需启用','Nginx|选择实例']],['入站',['中间件|生成请求 ID','Guard|认证与授权','Interceptor|进入拦截器','Pipe|校验 DTO']],['业务',['Controller|读取参数','Service|执行业务规则','Prisma|调用数据层','PostgreSQL|事务提交']],['成功',['拦截器返回|转换结果','HTTP 201|返回客户端','完成日志|记录耗时']],['失败',['抛出异常|如库存不足','异常过滤器|转换安全响应','例如 HTTP 409|记录错误类型']]])],
 layers:['后端分层与依赖方向',()=>snake(['接口层|Controller · 协议转换','应用层|Service · 事务边界','业务规则|定价与库存约束','数据访问|Prisma Client','基础设施|PostgreSQL','持久化结果|订单与待发事件'])],
 loop:['事件循环与微任务检查点',()=>{
 let [h,s]=snake(['Timers|到期计时器','Pending callbacks|部分系统回调','Idle / Prepare|内部阶段','Poll|接收与处理 I/O','Check|setImmediate','Close callbacks|部分关闭回调'])
 return [h+106,s+path('M23 156H7V50H20')+rect(22,h+5,774,79,'#f3f6fb')+txt(410,h+34,'回调返回后的典型检查点（CommonJS）',16,c[4],650)+txt(410,h+63,'当前调用栈清空     →     process.nextTick 队列     →     Promise 微任务     →     继续事件循环',15,c[0],600)]}],
 login:['登录与会话签发时序',()=>sequence(['浏览器','身份服务','用户库 / 会话库'],[[0,1,'HTTPS · 邮箱与口令'],[1,2,'查找用户和密码摘要'],[2,1,'返回摘要与账号状态'],[1,2,'Argon2id 校验后写会话'],[2,1,'会话建立成功'],[1,0,'短期 JWT + HttpOnly Cookie']])],
 refresh:['刷新令牌轮换与重放处置',()=>lanes([['入口',['浏览器刷新|携带 Cookie','检查来源|验证 CSRF','锁定会话|校验令牌摘要']],['有效',['旧令牌失效','保存新摘要','提交后发新令牌']],['已使用',['识别旧令牌','撤销会话族','拒绝并重新登录']]])],
 order:['创建订单的事务边界',()=>snake(['认证及参数校验|用户、SKU、数量、键','开始事务|读取当前价格','创建订单|唯一键占位','条件更新|库存足够且价格不变','写入 Outbox|同一事务保存事件','提交后响应|返回订单 ID'])],
 er:['订单数据库实体关系',()=>{
 let s=''
 const entity=(x,y,w,label,fields,i)=>{
 s+=rect(x,y,w,47+fields.length*26,fill[i],c[i]+'65')+txt(x+15,y+28,label,17,c[i],680,'start')
 fields.forEach((t,j)=>s+=txt(x+15,y+59+26*j,t,15,'#263d55',500,'start'))
 }
 entity(12,14,203,'User · 用户',['PK   id','email  UNIQUE','passwordHash','role'],0)
 entity(12,201,203,'Product · 商品',['PK   sku','title','priceCents','stock'],0)
 entity(286,14,247,'Order · 订单',['PK   id','FK   userId','FK   sku','qty','totalCents','status','idempotencyKey','createdAt'],1)
 entity(604,14,203,'Outbox · 事件',['PK   id','FK   orderId','kind','payload','createdAt','sentAt'],2)
 s+=path('M286 94H253V68H218')+txt(250,57,'1 : N',14,c[4])+path('M286 120H251V255H218')+txt(249,279,'1 : N',14,c[4])+path('M604 94H572V68H536')+txt(568,57,'1 : N',14,c[4])
 s+=txt(290,307,'唯一组合   (userId, idempotencyKey)',16,c[1],650,'start')+txt(290,339,'箭头由外键指向主键，左侧实体可关联右侧多行。',15,c[4],500,'start')
 return [370,s]}],
 cache:['旁路缓存读写路径',()=>lanes([['读命中',['查商品键','Redis 命中','直接返回']],['读未命中',['查 PostgreSQL','设置值与过期时间','返回商品详情']],['改商品',['数据库提交','删除缓存键','失败则补偿重试']]])],
 stock:['两个请求争抢最后一件库存',()=>sequence(['事务 A','PostgreSQL · 库存 1','事务 B'],[[0,1,'条件更新成功，持有行锁'],[2,1,'尝试更新同一行，等待',false],[0,1,'提交，库存变为 0'],[1,2,'重检条件，影响 0 行',true],[2,1,'回滚订单，未写事件',false]])],
 queue:['从事件落库到幂等消费',()=>{
 let s=node(22,20,212,'下单事务','保存订单与事件',0)+node(304,20,212,'投递进程','领取待发送事件',0)+node(586,20,212,'BullMQ','任务 ID 取事件 ID',1)
 s+=line(234,52,301,52)+line(516,52,583,52)+path('M692 84V115H410V145')+path('M692 115V145')
 s+=node(304,148,212,'投递端收到确认','回写 sentAt',1)+node(586,148,212,'Worker 独立消费','按事件 ID 防重',2)
 s+=line(692,212,692,260)+node(586,263,212,'处理结果','成功确认或重试告警',2)
 s+=txt(24,177,'确认入队和任务执行可以并行。',16,c[4],550,'start')+txt(24,203,'消费者无需等待 sentAt 写入。',16,c[4],550,'start')
 return [345,s]}],
 docker:['单机容器与网络边界',()=>lanes([['入口',['客户端|HTTPS 443','宿主机 Nginx|转至 127.0.0.1:3000','API 容器|容器内 0.0.0.0:3000']],['持久化',['迁移任务 / API','内网 PG :5432','持久卷 + 备份']],['扩展',['应用 / 投递进程','内网 Redis :6379','独立 Worker']]])],
 cicd:['从提交到发布验证',()=>snake(['本地开发|提交并推送','Pull Request|审查与检查','GitHub Actions|类型与测试','构建镜像|推送 GHCR','预发布集群|迁移、部署、验收','生产环境|审批与放行','Kubernetes|按摘要滚动发布','健康与业务验证|错误率和延迟','决策|继续或回滚'])],
 monitor:['日志、指标与追踪如何到达值班人',()=>{
 let s=rect(15,12,790,83,'#f7f9fc')+rect(15,109,790,182,'#f7f9fc')+rect(15,305,790,83,'#f7f9fc')
 for(const [y,label,items] of [[21,'日志',['Pino / JSON','脱敏与采集','Elasticsearch','Kibana']],[314,'追踪',['OTel SDK','Collector','追踪后端','定位慢跨度']]]){
    s+=txt(65,y+37,label,15,c[4],650)
    items.forEach((v,i)=>{let x=116+i*176;s+=node(x,y,148,v,'',y===21?0:2);if(i)s+=line(x-27,y+32,x-4,y+32)})
 }
 s+=txt(65,206,'指标',15,c[4],650)+node(116,168,148,'应用指标','/metrics',1)+node(292,168,148,'Prometheus','采集与规则评估',1)
 s+=line(264,200,288,200)+path('M440 200H454V155H474')+path('M454 200V245H474')
 s+=node(478,123,154,'Grafana','查询并展示',1)+node(478,213,154,'Alertmanager','分组与路由',3)
 s+=line(632,155,655,155)+line(632,245,655,245)+node(659,123,133,'看板','调查异常',1)+node(659,213,133,'接收器','通知与认领',3)
 return [400,s]}],
 dashboard:['下单服务监控面板 · 模拟数据',()=>{
 let s=''
 ;[['下单请求速率','24 req/s',[5,5,5,5,5,5,5,5,5,5,5,5]],['下单 201 P99','840 ms',[1.8,2,1.9,1.9,2,1.8,2,1.9,3.7,6.5,8.1,8.4]],['下单 5xx 占比','1.2 %',[0,0,0,0,0,0,0,0,0.5,1.9,4,7.2]],['连接池等待 P95','430 ms',[0.2,0.1,0.2,0.3,0.3,0.2,0.2,0.16,2,4,7,8.6]]].forEach(([name,n,a],i)=>{
 const x=14+(i%2)*400,y=13+Math.floor(i/2)*163
 s+=rect(x,y,390,152,'#f6f8fc','#dce5ef')+txt(x+17,y+30,name,16,c[4],550,'start')+txt(x+372,y+31,n,21,c[i],700,'end')
 for(let j=0;j<3;j++)s+=path('M'+(x+20)+' '+(y+56+j*32)+'h350','#dbe4ef',false)
 s+=path(a.map((v,j)=>(j?'L':'M')+(x+20+348*j/11)+' '+(y+122-v*8)).join(' '),c[i],false)+txt(x+20,y+142,'09:50',13,c[4],400,'start')+txt(x+368,y+142,'10:05',13,c[4],400,'end')
 })
 return [341,s]}],
 perf:['从接口耗时找到可验证的改动',()=>lanes([
   ['请求等待',['追踪独立调用','查看连接与排队','复测页面完成时间']],
   ['计算繁忙',['采样定位热点','减少比较与临时对象','复核结果与吞吐']],
   ['数据库慢',['数 SQL，查看执行计划','减少扫描或提交','复测读写与锁等待']],
   ['重复工作',['统计相同键的请求','复用结果或进行中任务','核对版本与过期边界']],
   ['上线验收',['固定输入与并发','交替压测，逐项对账','灰度观察，保留回退']]
 ])],
 triage:['值班故障定位与恢复',()=>lanes([['先定范围',['请求和地区','版本与时间线','确认影响与止损']],['变更相关',['暂停发布','安全回退或停用功能','核验核心下单']],['资源饱和',['查事件循环与连接池','限流或隔离','修复慢查询或热点']],['依赖异常',['定位慢跨度','超时与降级','补发及对账']],['恢复后',['观察延迟和错误率','核对数据一致性','复盘并补测试']]])],
 evolution:['架构演进的五个阶段与持续评估',()=>snake(['单机原型|验证需求','模块化单体|按模块划边界','读写与任务分离|按负载独立扩容','高并发分区|控制热点与争用','按业务域拆服务|团队独立交付','持续评估|延迟、成本、复杂度'])],
}
export function diagram(id){
 const [title,fn]=diagrams[id],[h,s]=fn()
 const v=cases.find(item=>item.id===id)
 const desc=v?'<desc>'+v.flow.map(([a,b],i)=>(['先处理','判断','若否','若是，再判断','若否','若是，修复','验证','未通过','通过'][i])+'，'+a+'。'+b+'。').join('')+'</desc>':''
 return {title,svg:`<svg class="drawing" viewBox="0 0 820 ${h}" role="img" aria-label="${title}" xmlns="http://www.w3.org/2000/svg"><title>${title}</title>${desc}<defs><marker id="arr-${id}" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0L6 3 0 6Z" fill="#7890aa"/></marker></defs>${s.replaceAll('#arr)', '#arr-'+id+')')}</svg>`}
}
