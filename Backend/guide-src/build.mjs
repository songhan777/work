import core from './core.mjs'
import security from './security.mjs'
import review from './review.mjs'
import perf,{addPerformance,renderPerformance} from './performance.mjs'
import {templates as reviewTemplates} from './review-assets.mjs'
import plan from './plan.mjs'
import business from './business.mjs'
import ops from './ops.mjs'
import reliability from './reliability.mjs'
import faults,{caseHome,renderCase,addRunbooks} from './faults.mjs'
import {diagram,ico} from './fig.mjs'
import {cover} from './cover.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const req=createRequire(import.meta.url)
const JSZip=req(req.resolve('jszip',{paths:[path.resolve(process.execPath,'../..'),process.cwd()]}))
const chapters=[...core,...plan,...business,...ops,...reliability,...faults,...security,...review,...perf].sort((a,b)=>a.id-b.id)
const blocks=chapters.flatMap(ch=>ch.sections.flatMap(s=>s.blocks))
assert.deepEqual(chapters.map(c=>c.id),Array.from({length:20},(_,i)=>i+1))
for(const {sections} of chapters)for(const section of sections){
 assert(section.title && section.blocks.length)
 for(const block of section.blocks)if(block.type==='table')assert(block.rows.every(r=>r.length===block.heads.length),section.title)
}
const zip=new JSZip()
const add=(k,v)=>zip.file('shop-api/'+k,v,{date:new Date('2026-12-01T00:00:00Z'),createFolders:false})
// 显式列出可发布内容，避免重新打包时意外带入 .env.local、测试数据或日志。
for(const file of [
 '.env.example','.gitignore','compose.yaml','package.json','package-lock.json','tsconfig.json','README.md',
 'prisma/schema.prisma','prisma/migrations/migration_lock.toml','prisma/migrations/20261001000000_init/migration.sql','prisma/migrations/20261222000000_event_instants/migration.sql',
 'scripts/init.cjs','scripts/local.cjs','scripts/seed.cjs','scripts/token.cjs','scripts/smoke.test.cjs','scripts/security.test.cjs','scripts/race.mjs',
 'src/db.ts','src/main.ts','src/orders.service.ts'
]) add(file,fs.readFileSync('shop-api/'+file))
const templates=['ops/security-check.sh','ops/auth-alert.yml','ops/auth-alert.test.yml','Dockerfile','.dockerignore','compose.deploy.yaml','ops/release.sh','ops/shop.yaml','.github/workflows/release.yml','/etc/nginx/conf.d/shop.conf',
 'eslint.config.mjs','test/amount.spec.ts','test/orders.spec.ts','jest.config.cjs','src/amount.ts','test/replay.k6.js','ops/prometheus.yml','ops/shop-alerts.yml','src/telemetry.ts',
 'ops/shop-alerts.test.yml','ops/alertmanager.local.yml','ops/receiver.cjs','ops/order-health.sql','scripts/replay.cjs','ops/grant-api.sql','db/order-history.sql','db/order-history-index.sql','ops/lock-waits.sql']
add('scripts/lock-drill.cjs',blocks.find(b=>b.file==='scripts/lock-drill.cjs').text.trimEnd()+'\n')
for(const file of templates){
 const b=blocks.find(b=>b.file===file&&b.type==='code')
 assert(b?.text,'缺少模板 '+file)
 add('examples/'+file.replace(/^\//,''),b.text.trimEnd()+'\n')
}
for(const b of reviewTemplates){
 assert(blocks.includes(b),'未展示的评审模板 '+b.file)
 add('examples/review/'+b.file,b.text+'\n')
}
addRunbooks(add)
addPerformance(add)
add('examples/runbooks/history-lab.sql',fs.readFileSync('history-lab.sql'))
add('examples/ops/queue-snapshot.cjs',blocks.find(b=>b.file?.startsWith('queue-snapshot.cjs')).text.trimEnd()+'\n')
for(const name of ['order','lag','worker','cpu-sample','sku-lookup','gc-watch','cache-growth']){
 const file='experiments/'+name+'.cjs'
 const b=blocks.find(b=>b.file?.startsWith(file))
 assert(b?.text,'缺少实验 '+file)
 add(file,b.text.trimEnd()+'\n')
}
const data=await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:9}})
const read=name=>fs.readFileSync(name,'utf8')
const num=x=>String(x).padStart(2,'0')
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const inline=x=>esc(x).replace(/`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(((?:https?:\/\/|#)[^)\s]+)\)/g,(_,code,strong,label,url)=>code?`<code>${code}</code>`:strong?`<strong>${strong}</strong>`:`<a href="${url}" ${url.startsWith('http')?'target="_blank" rel="noopener noreferrer"':''}>${label}</a>`)
let nc=0,nq=0
const figures=[]
function highlight(text,lang){
 if(lang==='text'||lang==='mermaid')return esc(text)
 if(lang==='diff')return text.split('\n').map(s=>'<span class="'+(s.startsWith('+')?'st':'nu')+'">'+esc(s)+'</span>').join('\n')
 const hash=/sh|ya?ml|docker|nginx|env|powershell/i.test(lang)
 const re=/(?:\/\/|--\s|#)[^\n]*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`[^`]*`|@[a-zA-Z]+|\b(?:const|let|var|function|class|async|await|throw|return|import|from|export|interface|type|true|false|null|undefined|try|catch|finally|switch|if|else|new|void|readonly|private|public|constructor|extends|default|implements|enum|model|generator|datasource|for|of|in|WHERE|SELECT|CREATE|INSERT|UPDATE|AND|OR|SET|ORDER|BY|ALTER|TABLE|AS|FROM|INTO|LIMIT|COPY|ENV|WORKDIR|USER|CMD|RUN|POST|GET|node|npm|npx|curl|docker|kubectl)\b|\b\d+(?:\.\d+)?\b|[a-zA-Z_][\w.-]*(?=\s*[:(])/g
 return text.split('\n').map(line=>{
 let pos=0,s='',m;re.lastIndex=0
 while((m=re.exec(line))){
 let t=m[0],cl=/^\/\/|^--\s|^#/.test(t)?'cm':/^["'`]/.test(t)?'st':/^\d|^@/.test(t)?'nu':/^\s*[:(]/.test(line.slice(re.lastIndex))?'fn':'kw'
 if(cl==='cm'&&(t.startsWith('#')&&!hash||t.startsWith('//')&&hash))cl=''
 s+=esc(line.slice(pos,m.index))+(cl?'<span class="'+cl+'">'+esc(t)+'</span>':esc(t));pos=re.lastIndex
 }
 return s+esc(line.slice(pos))
 }).join('\n')
}
function render(b){
 if(typeof b==='string')return '<p>'+inline(b)+'</p>'
 const {type,items,heads,rows,title,tone,file}=b
 if(type==='performance')return renderPerformance(b,esc,nc+1)
 if(type==='reviewDemo')return `<div class="budget authlab reviewlab" id="reviewlab">
 <div class="row"><strong>这条测试能发现错误吗？</strong><small>本地模拟 · 不运行代码</small></div>
 <div class="budgetInputs"><label>写入事件的数量<select id="eventQty"><option value="fixed">固定写入 1 件</option><option value="actual">按订单写入 2 件</option></select></label>
 <label>测试断言<select id="eventTest"><option value="count">只数事件条数</option><option value="payload">核对条数与事件内容</option></select></label></div>
 <div class="gauges"><div>购买数量<b>2 件</b></div><div>创建事件<b>1 条</b></div><div>事件中的数量<b id="payloadQty">1 件</b></div></div>
 <output aria-live="polite" aria-atomic="true" for="eventQty eventTest"><strong>漏检</strong><span>测试通过，但事件只写了 1 件。切换断言，检查事件内容。</span></output></div>`
 if(type==='authDemo')return `<div class="budget authlab" id="authlab">
 <div class="row"><strong>查单权限实验</strong><small>本地模拟 · 不发请求</small></div>
 <div class="budgetInputs"><label>当前身份<select id="secUser"><option value="a">买家甲</option><option value="b">买家乙</option><option value="guest">未登录</option><option value="expired">令牌已过期</option></select></label>
 <label>要读取的订单<select id="secOrder"><option value="a">甲的订单</option><option value="b">乙的订单</option><option value="missing">不存在的订单</option><option value="invalid">编号格式错误</option></select></label></div>
 <output aria-live="polite" aria-atomic="true" for="secUser secOrder"><strong>200</strong><span>返回本人订单的六个字段。</span></output></div>`
 if(type==='budget')return `<div class="budget" id="budget">
 <div class="row"><strong>错误预算计算器</strong><small>滚动 30 天 · 按请求计</small></div>
 <div class="budgetInputs"><label>合格请求总数<input id="volume" type="number" min="0" max="1000000000000" step="1" value="1000000" inputmode="numeric"></label>
 <label>失败请求数<input id="failures" type="number" min="0" step="1" value="620" inputmode="numeric"></label>
 <label>可用性目标<select id="target"><option value="100">99%</option><option value="200">99.5%</option><option value="1000" selected>99.9%</option><option value="2000">99.95%</option><option value="10000">99.99%</option></select></label></div>
 <div class="gauges"><div>实际可用性<b id="actual"></b></div><div>最多可失败<b id="allowed"></b></div><div>剩余次数<b id="remain"></b></div></div>
 <div class="meter" aria-hidden="true"><i></i></div><output id="advice" aria-live="polite"></output>
 <div class="actions"><button type="button" data-budget="620">恢复示例</button><button type="button" data-budget="1000">刚好用完</button><button type="button" data-budget="1320">模拟超标</button></div></div>`
 if(type==='table')return '<div class="tbl" tabindex="0"><table><thead><tr>'+heads.map(x=>'<th scope="col">'+inline(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+inline(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 if(type==='list'){let t=b.ordered?'ol':'ul';return '<'+t+'>'+items.map(x=>'<li>'+inline(x)+'</li>').join('')+'</'+t+'>'}
 if(type==='flow')return '<div class="flow">'+items.map(x=>'<span>'+inline(x)+'</span>').join(ico('arrow'))+'</div>'
 if(type==='check')return '<div class="checks"><strong>执行清单 <small></small></strong>'+items.map(x=>`<label><input type="checkbox" id="check${++nq}"><span>${inline(x)}</span></label>`).join('')+'</div>'
 if(type==='note')return `<aside class="note ${tone}">${ico(tone==='warn'?'warn':'tip',20)}<div><strong>${inline(title)}</strong><p>${inline(b.text)}</p></div></aside>`
 if(type==='lab')return render({type:'code',file,text:read('shop-api/'+file).trimEnd(),lang:file==='.env.example'?'env':file.split('.').at(-1)})
 if(type==='code'){
 nc++
 let long=b.text.split('\n').length>20||b.lang==='mermaid'
 let body=highlight(b.text,b.lang)
 if(b.focus){
   const lines=body.split('\n')
   const i=b.text.split('\n').findIndex(s=>s.includes(b.focus))
   assert(i>=0,'找不到对照位置 '+file)
   lines[i]='<span class="code-focus" id="edit-'+nc+'">'+lines[i]+'</span>'
   body=lines.join('\n')
 }
 return `<div class="sample${long?' folded long':''}" id="example-${nc}"><div class="bar"><span class="lang">${esc(b.lang.toUpperCase())}</span><b>${esc(file)}</b><button data-op="fold" aria-controls="pre-${nc}" aria-expanded="${!long}">${ico('caret',14)}<span>${long?'展开':'折叠'}</span></button><button data-op="copy">${ico('copy',15)}<span>复制</span></button></div><pre id="pre-${nc}" tabindex="${long?-1:0}"><code>${body}</code></pre></div>`
 }
 if(type==='fig'){
 const {title,svg}=diagram(b.id),id='fig-'+b.id,txt='图 '+num(figures.length+1)+'　'+title
 figures.push({id,title:txt})
 return `<figure id="${id}"><figcaption><span>图 ${num(figures.length)}</span>${title}<button data-op="zoom" aria-label="放大${title}">${ico('expand',16)} 放大</button></figcaption><div class="graph">${svg}</div></figure>`
 }
 if(type==='download')return `<div class="download">${ico('zip',28)}<div><strong>shop-api.zip</strong><small>基础项目 · 实验脚本 · 部署模板 · 故障排查单 · 评审模板 · 性能压测与原始数据</small></div><button class="primary" data-op="get">${ico('download',16)} 下载示例</button></div>`
 if(type==='sim')return `<div id="simulator" class="sim"><div class="row"><strong>下单实验</strong> <small>本地模拟 · TEA-01</small><button data-op="reset">重置</button></div><div class="gauges"><div>剩余库存<b id="left">3</b></div><div>订单数<b id="count">0</b></div><div>发件箱事件<b id="events">0</b></div></div><div class="actions"><button class="primary" data-op="new">新键下单</button><button data-op="replay" disabled>原键重试</button><button data-op="alter" disabled>同键改为 2 件</button></div><output aria-live="polite">点击「新键下单」，购买 1 件商品。</output></div>`
 throw Error('未知内容 '+JSON.stringify(b))
}
const article=chapters.map(ch=>`<article id="ch${ch.id}"><h2><span>${num(ch.id)}</span>${ch.title}</h2><p class="lead">${inline(ch.lead)}</p>${ch.id===17?caseHome():''}${ch.sections.map((s,i)=>`<section id="s${ch.id}-${i+1}"><h3>${esc(s.title)}<a class="perma" href="#s${ch.id}-${i+1}" aria-label="本节链接">#</a></h3>${ch.id===17?renderCase(s,i,render,nc+1):s.blocks.map(render).join('')}</section>`).join('')}</article>`).join('')
const nav=chapters.map(ch=>{
 const group=({1:'基础与设计',4:'运行与开发',10:'测试与交付',13:'运维与演进'})[ch.id]
 return (group?'<div class="group">'+group+'</div>':'')+`<div class="entry"><div class="node"><a href="#ch${ch.id}"><span>${num(ch.id)}</span>${ch.title}</a><button aria-label="切换${ch.title}目录" aria-expanded="false" data-op="toggle">${ico('caret',14)}</button></div><div class="subs" hidden>${ch.sections.map((s,i)=>`<a href="#s${ch.id}-${i+1}">${esc(s.title)}</a>`).join('')}</div></div>`
}).join('')
const refs=[
 ['运行时与框架',['Node.js 版本周期','https://nodejs.org/en/about/previous-releases'],['事件循环','https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick'],['异步工作池','https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop'],['性能测量','https://nodejs.org/api/perf_hooks.html'],['NestJS 请求顺序','https://docs.nestjs.com/faq/request-lifecycle'],['输入校验','https://docs.nestjs.com/techniques/validation'],['Swagger','https://docs.nestjs.com/openapi/introduction']],
 ['数据与安全',['Prisma 6 事务','https://www.prisma.io/docs/orm/v6/prisma-client/queries/transactions'],['PostgreSQL 17 隔离级别','https://www.postgresql.org/docs/17/transaction-iso.html'],['Redis','https://redis.io/docs/latest/'],['BullMQ','https://docs.bullmq.io/'],['OWASP 认证指南','https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html'],['JWT 最佳实践','https://www.rfc-editor.org/rfc/rfc8725']],
 ['测试、部署与观测',['Jest','https://jestjs.io/docs/getting-started'],['k6','https://grafana.com/docs/k6/latest/'],['Docker','https://docs.docker.com/build/building/multi-stage/'],['部署与回滚','https://kubernetes.io/docs/concepts/workloads/controllers/deployment/'],['GitHub Actions','https://docs.github.com/en/actions'],['Prometheus','https://prometheus.io/docs/practices/histograms/'],['OpenTelemetry','https://opentelemetry.io/docs/languages/js/']]
].map(([t,...a])=>'<p><strong>'+t+'</strong><br>'+a.map(([x,y])=>inline('['+x+']('+y+')')).join('  ·  ')+'</p>').join('')

const html=`<!DOCTYPE html><html lang="zh-CN"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="从一笔订单出发，学习 Node.js 生产架构、开发、测试、代码评审、部署、监控、故障处理和后端性能优化实战。">
<title>Node.js 后端生产指南 · 从架构设计到上线运维</title>
<style>${read('doc.css')}</style>
</head><body>
<header><div class="top">
<button class="mob square" data-op="menu" aria-expanded="false" aria-controls="toc" aria-label="打开章节目录">${ico('menu',22)}</button>
<a class="brand" href="#top"><i>${ico('logo',33)}</i> Node.js <span>工程手册</span></a>
<button id="find" data-op="search" aria-label="搜索章节、代码或图表 Ctrl K">${ico('search',18)}<span>搜索章节、代码或图表</span><kbd>Ctrl K</kbd></button>
<div class="tools"><button class="square" data-op="theme" title="切换深浅主题" aria-label="切换深浅主题">${ico('moon',19)}${ico('sun',19)}</button>
<button class="square" data-op="print" title="打印或另存为 PDF" aria-label="打印或另存为 PDF">${ico('print',19)}</button>
<button class="primary" data-op="get" aria-label="下载示例项目">${ico('download',17)}<span>示例项目</span></button></div></div><div id="progress"></div></header>
<div id="top"></div><div id="shade" hidden></div>
<div class="layout"><nav id="toc" aria-label="章节导航"><div class="navtop">${ico('book',17)} 章节导航<button data-op="all" aria-label="展开全部目录" title="展开全部目录">${ico('plus',16)}</button></div>${nav}<a class="refjump" href="#refs">${ico('link',15)} 官方参考资料</a><button class="compact" data-op="figlist">${ico('chart',15)} 图表索引</button><button class="compact" data-op="print">${ico('print',15)} 打印或另存为 PDF</button></nav>
<main><div id="hero">${cover}<div class="copy"><div class="kicker"><i></i>PRODUCTION HANDBOOK</div>
<h1>Node.js 后端生产指南</h1>
<p>从一笔订单出发，读懂架构设计、开发、部署与运维。</p>
<div class="stats"><span>${ico('book',16)} ${chapters.length} 章</span><span>${ico('chart',16)} ${figures.length} 张图解</span><span>${ico('code',17)} ${nc} 段示例</span></div></div></div>
<div class="sre-entry"><a href="#ch16">${ico('monitor',18)} 稳定性实战</a><a href="#s13-3">监控告警</a><a href="#s16-4">故障处置</a><a href="#s16-6">优化验证</a><a href="#s16-7">本地演练</a><a href="#ch17">故障案例</a><a href="#ch18">${ico('lock',16)} 后端安全</a><a href="#ch19">${ico('code',16)} 代码评审</a><a href="#ch20">${ico('chart',16)} 性能优化实战</a></div>
${article}<footer id="refs"><h2>官方参考资料</h2><p>文档和示例压缩包已内嵌。以下链接需要网络，查阅时请切换到项目对应的版本。</p>${refs}<a href="#top">返回手册首页 ↑</a></footer></main>
<aside class="rail"><div class="railTitle">${ico('list',16)} 本章目录</div><div id="outline"></div>
<div class="quick"><b>快捷入口</b><button data-op="figlist">${ico('chart',16)} 图表索引</button><a href="#s3-1">${ico('code',16)} 运行示例项目</a><a href="#simulator">${ico('layers',16)} 下单实验</a><a href="#s15-4">${ico('check',16)} 发布检查清单</a><a href="#ch16">${ico('monitor',16)} 稳定性实战</a><a href="#ch17">${ico('warn',16)} 故障案例</a></div>
<div class="reading"><div>阅读进度<span id="percent">0%</span></div><div><i></i></div></div></aside></div>
<a class="back square" title="返回顶部" aria-label="返回顶部" href="#top" hidden>${ico('up')}</a>
<dialog id="finder" aria-label="全文搜索"><div class="dbar">${ico('search',21)}<input id="q" aria-label="搜索" placeholder="输入关键词，如 连接池、幂等键、JWT…" autocomplete="off"><button data-op="dismiss" aria-label="关闭搜索">${ico('close')}</button></div><div id="matches"></div></dialog>
<dialog id="zoom" aria-label="查看图表"><div class="dbar"><strong></strong><button data-op="smaller" aria-label="缩小">${ico('minus')}</button><button data-op="larger" aria-label="放大">${ico('plus')}</button><button data-op="dismiss" aria-label="关闭大图">${ico('close')}</button></div><div id="art" tabindex="0"></div></dialog>
<dialog id="index" aria-label="图表索引"><div class="dbar"><strong>图表索引</strong><button data-op="dismiss" aria-label="关闭索引">${ico('close')}</button></div><div>${figures.map(f=>'<a href="#'+f.id+'">'+f.title+ico('arrow',15)+'</a>').join('')}</div></dialog>
<div id="toast" role="status"></div>
<script id="bundle" type="application/octet-stream">${data.toString('base64')}</script>
<script>${read('ui.js')}</script></body></html>`
assert(figures.length>=18 && new Set(figures.map(f=>f.id)).size===figures.length)
const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1])
assert.equal(new Set(ids).size,ids.length,'重复文档锚点')
for(const [,key] of html.matchAll(/href="#([^"]+)"/g))assert(ids.includes(key),'无效内部链接 '+key)
fs.writeFileSync('../shop-api.zip',data)
fs.writeFileSync('../nodejs-production-guide.html',html)
console.log({bytes:Buffer.byteLength(html),chapters:chapters.length,sections:chapters.flatMap(ch=>ch.sections).length,code:nc,figures:figures.length,checks:nq,zip:data.length})
