(()=>{
'use strict'
const $=(s,el=document)=>el.querySelector(s), $$=(s,el=document)=>[...el.querySelectorAll(s)]
const root=document.documentElement
const prefix='devguide-v1.'
let storage=true
function read(name,fallback){
  try{const value=localStorage.getItem(prefix+name);return value===null?fallback:JSON.parse(value)}
  catch{return fallback}
}
function save(name,value){
  try{localStorage.setItem(prefix+name,JSON.stringify(value))}
  catch{storage=false;$('#save-tip').textContent='本浏览器未允许保存。当前页的清单和自评仍可使用，关闭前可打印保存记录。';$('.radar .note').textContent='示意分数仅供练习选题。本次自评无法持久保存。'}
}
try{localStorage.setItem(prefix+'test','1');localStorage.removeItem(prefix+'test')}catch{save('test',1)}
for(const a of $$('a[href^="https:"]')){a.target='_blank';a.rel='noopener noreferrer'}
function themeTitle(){
 const dark=root.dataset.theme==='dark'
 const name=dark?'切换为浅色模式':'切换为深色模式'
 $('#theme').title=name;$('#theme').setAttribute('aria-label',name)
 $('meta[name=theme-color]').content=dark?'#0a0e1d':'#ffffff'
}
themeTitle()
$('#theme').onclick=()=>{
 root.dataset.theme=root.dataset.theme==='dark'?'light':'dark'
 try{localStorage.setItem(prefix+'theme',root.dataset.theme)}catch{}
 themeTitle()
}
const chapters=$$('.chapter'), links=$$('aside .toc-list a'),counter=$('#toc-count'),back=$('#back')
let waiting=false,current=-1
function track(){
 waiting=false
 const y=window.scrollY,max=Math.max(1,root.scrollHeight-innerHeight)
 $('#track i').style.transform='scaleX('+Math.min(1,Math.max(y/max,0))+')'
 back.hidden=y<Math.min(innerHeight*.6,360)
 let index=0
 for(let i=0;i<chapters.length;i++){
  if(chapters[i].getBoundingClientRect().top<=$('#topbar').offsetHeight+Math.min(innerHeight*.19,140))index=i
 }
 if(y>=max-2)index=chapters.length-1
 if(index!==current){
   current=index
   links.forEach((a,i)=>i===index?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
   counter.textContent=String(index+1).padStart(2,'0')+' / 10'
   const nav=$('aside'),el=links[index],delta=el.getBoundingClientRect().top-nav.getBoundingClientRect().top
   if(delta<0||delta+el.offsetHeight>nav.clientHeight)nav.scrollTop+=delta-nav.clientHeight/3
 }
}
function queue(){if(!waiting){waiting=true;requestAnimationFrame(track)}}
window.addEventListener('scroll',queue,{passive:true})
window.addEventListener('resize',queue)
if(window.ResizeObserver)new ResizeObserver(queue).observe(document.body)
back.onclick=()=>{$('.brand').click()}
for(const table of $$('table')){
 const names=$$('th',table).map(th=>{th.scope='col';return th.textContent})
 for(const row of $$('tbody tr',table)) $$('td',row).forEach((cell,i)=>{if(i>0)cell.dataset.column=names[i]})
}
const prompts=$$('article .prompt')
for(const p of prompts){
 const copy=$('#copy-btn').content.firstElementChild.cloneNode(true)
 copy.setAttribute('aria-label','复制'+$('h4',p).textContent)
 p.append(copy)
}
const dlg=$('#drawer'),body=$('.dialog-body',dlg),caption=$('#dialog-name')
function show(menu){
 caption.textContent=menu?'章节目录':'提示词库 · '+prompts.length+' 条'
 dlg.classList.toggle('menu',menu)
 body.replaceChildren(...(menu?[$('aside .toc-list')]:prompts).map(item=>item.cloneNode(true)))
 dlg.showModal()
 dlg.scrollTop=0
}
$('#library').onclick=()=>show(false)
$('#toc-open').onclick=()=>show(true)
$('#close').onclick=()=>dlg.close()
dlg.addEventListener('click',e=>{
 if(e.target.closest('a[href^="#"]'))dlg.close()
 if(e.target===dlg){
  const r=dlg.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()
 }
})
let toastTimer
function notify(msg){
 const t=$('#toast')
 ;(dlg.open?dlg:document.body).append(t)
 t.textContent=msg;t.classList.add('show')
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),3200)
}
document.addEventListener('click',async event=>{
 const b=event.target.closest('.copy')
 if(!b)return
 const code=$('code',b.closest('.prompt'))
 let ok=false
 try{await navigator.clipboard.writeText(code.textContent);ok=true}catch{
   const sel=window.getSelection(),range=document.createRange()
   range.selectNodeContents(code);sel.removeAllRanges();sel.addRange(range)
   try{ok=document.execCommand('copy')}catch{}
   if(ok)sel.removeAllRanges()
 }
 if(ok){
  $('span',b).textContent='已复制'
  clearTimeout(b.timer);b.timer=setTimeout(()=>$('span',b).textContent='复制',1900)
 }else notify('已选中文字，请用系统复制功能或按 Ctrl+C')
})
function showCase(closed){
 const payment=Date.parse('2026-06-02T00:00:00+08:00')
 const perDay=[1,2].map(day=>{
  const start=Date.parse('2026-06-0'+day+'T00:00:00+08:00'),end=start+86400000
  return payment>=start&&(closed?payment<=end:payment<end)?1099:0
 })
 const sum=perDay[0]+perDay[1]
 ;[...perDay,sum].forEach((num,i)=>{$$('.lab-grid strong')[i].textContent=num.toLocaleString('en-US')+' 分'})
 $('.lab').classList.toggle('good',sum===1099)
 $('#verdict').textContent=sum===1099?'对账一致。零点只归入 6 月 2 日，两份合计与一次导出相同。':'重复计入。分两天导出多了 1,099 分，正好是这笔订单的金额。'
 $$('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.mode==='closed')===closed)))
}
for(const b of $$('[data-mode]'))b.onclick=()=>showCase(b.dataset.mode==='closed')
showCase(true)
const sliders=$$('.scores input'), vertices=$$('.vertex')
const exercises=['手写三条跨日样例，预测并核对查询结果。','记录两种导出规模下的内存与耗时，给出换方案的条件。','让财务解释一笔跨月退款如何入账，再画出时间线。','把一条含糊需求改写成两组有不同输出的样例。','为导出增加一条可在干净环境重跑的回归测试。','用两句话讲清超限方案，邀请使用者复述操作步骤。','把整张工单拆成三个独立的小任务，先试其中一个。']
const saved=read('scores',null)
if(Array.isArray(saved)&&saved.length===sliders.length&&saved.every(x=>Number.isInteger(x)&&x>0&&x<=5)){
 sliders.forEach((el,i)=>el.value=saved[i])
}
function refreshChart(store){
 let priority=-1,gap=0
 const scores=sliders.map(el=>Number(el.value))
 const points=scores.map((score,i)=>{
  const el=sliders[i],diff=Number(el.dataset.target)-score
  if(diff>gap){priority=i;gap=diff}
  el.nextElementSibling.value=score
  const angle=Math.PI*2*i/scores.length
  const x=(200+score*25*Math.sin(angle)).toFixed(2)
  const y=(192-score*25*Math.cos(angle)).toFixed(2)
  vertices[i].setAttribute('cx',x);vertices[i].setAttribute('cy',y)
  return x+','+y
 })
 $('#yours').setAttribute('points',points.join(' '))
 $('#advice').textContent=priority<0?'各项已达到示例目标。请同事挑一个陌生场景，看看你能否把方法迁移过去。':'建议先练'+sliders[priority].previousElementSibling.textContent+'。'+exercises[priority]
 if(store)save('scores',scores)
}
sliders.forEach(el=>el.oninput=()=>refreshChart(true))
$('#restore').onclick=()=>{sliders.forEach(el=>el.value=el.defaultValue);refreshChart(true)}
refreshChart(false)
const tasks=$$('[data-task]'),completed=read('checks',[])
for(const phase of $$('.phase'))phase.append(document.createElement('small'))
function refreshTasks(store){
 const list=tasks.filter(el=>el.checked).map(el=>el.dataset.task)
 $$('progress').forEach(el=>{el.max=tasks.length;el.value=list.length})
 $('#count').textContent=$('#side-count').textContent=list.length+' / '+tasks.length
 $$('.phase').forEach(p=>{$('small',p).textContent=$$('input:checked',p).length+' / '+$$('input',p).length})
 if(store){
  save('checks',list)
  if(storage&&list.length===tasks.length)notify('12 项练习已完成，记得保留一份复盘记录。')
 }
}
tasks.forEach(el=>{
 el.checked=Array.isArray(completed)&&completed.includes(el.dataset.task)
 el.onchange=()=>refreshTasks(true)
})
refreshTasks(false)
let closed=null
function beforePrint(){if(!closed)closed=$$('details:not([open])');closed.forEach(d=>d.open=true)}
function afterPrint(){if(closed){closed.forEach(d=>d.open=false);closed=null}queue()}
window.addEventListener('beforeprint',beforePrint)
window.addEventListener('afterprint',afterPrint)
$('#print').onclick=()=>{beforePrint();window.print();afterPrint()}
track()
})()

