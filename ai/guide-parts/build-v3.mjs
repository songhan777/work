import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {ic,iconPaths,headings,num} from './base-v2.mjs'
iconPaths.map='<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15"/>'
iconPaths.learn='<path d="m1 9 11-5 11 5-11 5zM5 11v6q7 5 14 0v-6m3-1v7"/>'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'').trim()
const optional=f=>fs.existsSync(f)?read(f):''
let doc=read('.qa-v3/legacy-v2.bak')
const patch=(from,to)=>{if(!doc.includes(from))throw Error('unmatched '+from.slice(0,100));doc=doc.replace(from,()=>to)}
const slice=(from,to,html)=>{const i=doc.indexOf(from),j=doc.indexOf(to,i+1);if(i<0||j<=i)throw Error('unmatched '+from);doc=doc.slice(0,i)+html+doc.slice(j)}
const figure=fs.readFileSync('.qa-v3/cover.webp').toString('base64')
const plates=fs.existsSync('plates-v3.mjs')?(await import('./plates-v3.mjs')).plate:()=>''
const logo=`<svg class="logo-mark" viewBox="0 0 40 40" fill="none" width="36" height="36" aria-hidden="true"><path d="m3 12 16-9 17 8.5-6.8 3.8L19 10.1l-9.5 5.4v10.4L3 22.3Z" fill="#598aff"/><path d="M3 12 19 21v16L3 28Z" fill="#1751e6"/><path d="M19 21 36 11.5v7.2L25.4 25v8.5L19 37Z" fill="#376df3"/><path d="M29.4 26.1 36 22.5v6L29.4 32Z" fill="#ff782d"/><path d="m8.4 18.8 5.9 3.2v6.2l-5.9-3.4Z" fill="#fff"/></svg>`
const brand=logo+'<span>程序员工作指南</span>'
doc=doc.replace(/(<a class="brand"[^>]*>)[\s\S]*?<\/a>/g,(_,a)=>a+brand+'</a>')
doc=doc.replace(/<link rel="icon" [^>]*>/,'<link rel="icon" href="data:image/svg+xml,'+encodeURIComponent(logo.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '))+'">')
patch('<html lang="zh-CN" data-theme="dark">','<html lang="zh-CN" data-theme="light">')
patch("if(localStorage.getItem('devguide-v1.theme')==='light')document.documentElement.dataset.theme='light'","if(localStorage.getItem('devguide-v1.theme')==='dark')document.documentElement.dataset.theme='dark'")
patch("version:2,theme:'dark'","version:2,theme:'light'")
patch('<span>搜索</span><kbd>/</kbd>','<span>搜索全书</span><kbd>/</kbd>')
const labels=['工作方式','任务拆解','订单导出','日常节奏','工具与协作','人机分工','能力自评','常见误区','职业路径','90 天计划']
const paths=['M5 19V9m7 10V4m7 15v-6M3 20h18','M4 6h3m4 0h9M4 12h3m4 0h9M4 18h3m4 0h9','M5 3h10l4 4v5M5 3v18h8M14 3v5h5M8 12h3M8 16h3m6-3v8m-3-3 3 3 3-3','M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2','M3 5h18v14H3zM7 9l3 3-3 3m6 0h4','M12 3l8 3v5q0 6-8 10-8-4-8-10V6zM9 12l2 2 4-5','M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 12l8-9','M12 3 2 20h20L12 3zM12 9v4m0 3v.2','M4 21V4m0 1c5-6 10 5 16-1v11c-6 6-11-5-16 1','M3 5h18v16H3zM7 3v5m10-5v5M3 10h18M8 15l3 3 5-5']
const line=d=>`<svg class="ic lineicon" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" width="20" height="20" stroke-width="1.7"><path d="${d}"/></svg>`
const flag=`<svg width="24" height="14" viewBox="0 0 24 14" fill="currentColor" aria-hidden="true"><path d="M0 14L6 0h4L4 14Zm7 0 6-14h4l-6 14Zm7 0 6-14h4l-6 14Z"/></svg>`
const ruler=`<svg viewBox="0 0 640 480" class="construction" aria-hidden="true" fill="none" preserveAspectRatio="none" stroke="currentColor"><g stroke-width=".9"><path d="M38 169V39h199m182 0h162v70m0 168v147H450m-200 0H38V276" stroke-dasharray="2 4"/><path d="M24 39h28M38 25v28M567 39h28m-14-14v28M24 424h28m-14-14v28m529-14h28m-14-14v28"/><path d="M15 216h7m-4-4v8m594-53h8m-4-4v8M53 112h7m-3-4v8M536 452h8m-4-4v8"/></g></svg>`
const hero=`<div class="hero">
<div class="wrap hero-grid"><div class="hero-copy">
<div class="kicker">${flag}<span>AI ENGINEERING</span><i></i>开发实战手册</div>
<h1><span class="era"><b>AI</b> 开发时代，</span><span class="question-line">普通程序员<em>该怎么工作<svg viewBox="0 0 280 20" preserveAspectRatio="none" aria-hidden="true"><path d="M2 17Q95 0 242 7L277 9Q240 4 134 4T2 17Z" fill="currentColor"/><path d="M6 14Q92 -1 273 9" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/></svg></em>？</span></h1>
<p>一笔付款，为什么会出现在两张日报里？<br class="desk-break">从需求到验收，用订单案例练习与 AI 分工。</p>
<div class="hero-actions"><a class="primary" href="#ch1" id="resume"><span>开始学习</span>${ic('arrow')}</a><a class="secondary" href="#ch10">${ic('calendar')}90 天行动计划</a></div>
<div class="meta"><button data-open="map">${ic('map')}<span><b>10</b> 章知识地图</span></button><button data-open="hub">${ic('learn')}<span><b>20</b> 道自测题</span></button><button data-tool="prompts">${ic('terminal')}<span><b>6</b> 条提示词</span></button></div></div>
<div class="visual"><div class="studio">${ruler}<div class="soft-floor"></div><img src="data:image/webp;base64,${figure}" width="1536" height="1024" loading="eager" fetchpriority="high" alt="程序员与机械臂在同一张工作台上协作，电脑屏幕上亮着代码符号。"></div></div>
</div></div>
`
slice('<div class="hero">','<div class="wrap layout">',hero)
let ci=0
doc=doc.replace(/<div class="ch-head"><h2 id="title(\d+)"><span>(\d+)<\/span>([^<]+)<\/h2>([\s\S]*?)<\/div><\/div>\s*<div class="goal">([\s\S]*?)<\/div>/g,(_all,num1,n,title,actions,goal)=>{
 const i=ci++
 return `<div class="ch-head">
 <div class="ch-intro"><div class="chapter-kicker"><span>CHAPTER ${n}</span><i></i>${labels[i]}</div><h2 id="title${num1}"><span>${n}</span>${title}</h2><div class="goal">${goal}</div></div>
 <div class="plate-space">${plates(i)}</div>${actions}</div></div>`
})
if(ci!==10)throw Error('headings '+ci)
doc=doc.replace(/(<a href="#ch\d+" data-nav="(\d+)"[^>]*>)<span>(\d+)<\/span>/g,(_,tag,i,n)=>tag+line(paths[i])+'<span>'+n+'</span>')
patch("const el=$('#p-'+i);el.open=true;reveal(el,'bench')","const el=$('#p-'+i);el.open=true;window.deskV3Refresh?.();reveal(matchMedia('(min-width:741px)').matches?$('#prompts'):el,'bench')")
const otherJs=optional('desk-v3.js')+'\n;\n'+optional('fast-v3.js')
const otherCss=optional('desk-v3.css')+'\n'+optional('fast-v3.css')
patch('</style></head>', '\n'+optional('visual-v3.css')+'\n'+optional('modes-v3.css')+'\n'+otherCss+'\n'+optional('finish-v3.css')+'</style></head>')
patch('</body></html>','<script>;\n'+optional('visual-v3.js')+'\n;\n'+otherJs+'\n</script>\n</body></html>')
const file=process.argv.includes('--publish')?'../ai-programmer-guide.html':'.qa-v3/preview.html'
for(const s of doc.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(s[1])
fs.writeFileSync(file,doc)
console.log(file,Buffer.byteLength(doc),'published',process.argv.includes('--publish'))
