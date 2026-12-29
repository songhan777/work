;(()=>{
'use strict'
const $=(s,parent=document)=>parent.querySelector(s),$$=(s,parent=document)=>Array.from(parent.querySelectorAll(s))
const can=()=>!!window.canAnimate?.()&&!!window.anime
const svg=(d,extra='')=>`<svg class="ic ${extra}" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`
const marks={
 check:'M5 12l4 4 10-10',
 clip:'M15 5h3a2 2 0 0 1 2 2v14H4V7a2 2 0 0 1 2-2h3m0-1h6v4H9zM8 12h8m-8 4h6',
 test:'M12 2 2 7l10 5 10-5-10-5zm-7 7v7q7 6 14 0V9m3-2v8',
 edit:'M3 8V4h12M3 8v13h16v-9M20 2l2 2-10 10-4 2 1-4 11-10Z',
 tool:'M20 6 16 10l-3-3 4-4a6 6 0 0 0-8 7l-7 7 4 4 7-7a6 6 0 0 0 7-8Z',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l4 2',
 flag:'M5 21V3m0 1q4-2 8 0t7 0v10q-4 2-8 0t-7 0',
 code:'M7 6 2 12l5 6m10-12 5 6-5 6M14 3l-4 18',
 file:'M4 3h10l5 5v13H4zM13 3v6h6M8 13h7m-7 4h4',
 flow:'M3 3h7v6H3zM14 15h7v6h-7zM6 9v9h8M13 5h5v7m-3-3 3 3 3-3',
 compare:'M3 8h17m-4-4 4 4-4 4m4 4H3l4 4M3 16l4-4',
 warn:'M12 2 2 21h20ZM12 8v5m0 4h.01',
 user:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-3a8 6 0 0 1 16 0v3',
 robot:'M4 7h16v12H4zM12 7V3m-2 0h4M8 12v2m8-2v2M1 12h3m16 0h3',
 like:'M6 3h12v18l-6-4-6 4Z',
 cursor:'M5 4h14v16H5zM8 9l3 3-3 3m5 0h3',
 arrow:'M3 12h17m-6-6 6 6-6 6'
}
const icon=k=>svg(marks[k])
const motion=(targets,options)=>{if(can())window.anime({targets,easing:'easeOutCubic',duration:350,...options})}
const stage=$('.studio')
const cover=$('.hero')
if(matchMedia('(hover: hover) and (pointer:fine)').matches){
 let id=0
 function tilt(x,y){
  cancelAnimationFrame(id)
  id=requestAnimationFrame(()=>{
   stage.style.setProperty('--tilt-x',(x*3).toFixed(2)+'deg')
   stage.style.setProperty('--tilt-y',(-y*2.8).toFixed(2)+'deg')
   stage.style.setProperty('--lift-x',(x*4).toFixed(1)+'px')
   stage.style.setProperty('--lift-y',(y*3).toFixed(1)+'px')
  })
 }
 cover.addEventListener('pointermove',e=>{
  if(!can()||innerWidth<800)return
  const r=cover.getBoundingClientRect();tilt((e.clientX-r.left)/r.width*2-1,(e.clientY-r.top)/r.height*2-1)
 },{passive:true})
 cover.addEventListener('pointerleave',()=>tilt(0,0))
}
const buttons=$$('.meta button')
buttons.forEach(el=>{el.title=el.textContent.trim()})
const counts=$('aside #side-done')
function sideUpdate(){
 const total=Number(counts.textContent.split('/')[0])
 const label=$('.toc-progress')
 label.style.setProperty('--progress',total*10+'%')
 label.title='查看学习记录，已学完 '+total+' 章'
}
new MutationObserver(sideUpdate).observe(counts,{childList:true,characterData:true,subtree:true})
sideUpdate()
const activeTheme=$('#theme')
activeTheme.addEventListener('click',()=>{if(can())motion($('svg:not([hidden])',activeTheme),{rotate:[-42,0],scale:[.7,1]})})
const ch=$$('article .chapter')
const plates=$$('.chapter-plate')
if(window.IntersectionObserver){
 const ix=new IntersectionObserver(entries=>{
  entries.forEach(e=>{
   if(e.isIntersecting){
    const piece=e.target
    motion(piece,{translateY:[7,0],opacity:[.63,1],duration:440})
    ix.unobserve(piece)
   }
  })
 },{threshold:.32})
 plates.forEach(el=>ix.observe(el))
}
for(const [i,block] of $$('.studies figure').entries()){
 $('figcaption',block).insertAdjacentHTML('afterbegin',icon(i?'flow':'code'))
}
const notes=$$('.brief-head,.box-title,.panel-heading')
for(const h of notes){
 if(h.matches('.brief-head'))$('span',h).insertAdjacentHTML('afterbegin',icon('clip'))
 if(h.matches('.box-title'))h.insertAdjacentHTML('afterbegin',icon('compare'))
}
const money=$('.calc')
money.querySelector('#saving').insertAdjacentHTML('beforebegin','<div class="cost-plot" aria-hidden="true"><div><span>原流程</span><i><em></em></i><b></b></div><div><span>AI 辅助</span><i><em></em></i><b></b></div></div>')
function compare(){
 const inputs=$$('input',money),[base,ai,fix,hour,fee]=inputs.map(e=>e.valueAsNumber)
 const invalid=inputs.some(el=>!el.value||!el.validity.valid)
 $('.cost-plot').hidden=invalid
 if(invalid)return
 const sum=[base*hour/60,(ai+fix)*hour/60+fee]
 const max=Math.max(...sum,.01)
 $$('.cost-plot>div').forEach((el,i)=>{
  $('b',el).textContent='¥'+sum[i].toLocaleString('zh-CN',{maximumFractionDigits:2})
  $('em',el).style.width=(100*sum[i]/max).toFixed(1)+'%'
 })
}
money.addEventListener('input',compare)
$('#calc-reset').addEventListener('click',compare)
compare()
const flowicons=['clip','file','flow','code','compare','test','flag']
$$('article .flow button').forEach((b,i)=>{
 $('i',b).innerHTML=icon(flowicons[i])
 b.title='查看第 '+(i+1)+' 步'
 b.addEventListener('click',()=>motion($('i',b),{scale:[.82,1],duration:280}))
})
const zero=$('.lab')
$('.switches',zero).insertAdjacentHTML('afterend',`<figure class="day-ruler" aria-label="两天交界处的零点付款"><div class="date-point"><b>1,099 分</b><span>6 月 2 日 00:00</span></div><div class="day-strip"><span>6 月 1 日</span><i></i><span>6 月 2 日</span></div></figure>`)
for(const [i,row] of $$('.timeline li').entries()){
 $('h4',row).insertAdjacentHTML('afterbegin',icon(['file','user','test','code','cursor','compare','clip','flag'][i]))
 const h=$('time',row)
 h.setAttribute('datetime',h.textContent)
}
for(const [i,row] of $$('.chapter .matrix tbody tr').entries()){
 $('b',row).insertAdjacentHTML('afterbegin',icon(['robot','compare','user'][i]))
}
for(const [i,li] of $$('.ability>li').entries()){
 const index=String(i+1).padStart(2,'0')
 li.dataset.n=index
}
for(const [i,section] of [$('#ch8'),$('#ch9')].entries()){
 $$('details',section).forEach((el,j)=>{
  $('summary',el).insertAdjacentHTML('afterbegin',i?icon(['code','tool','flow','user','flag'][j]):'<span class="q-step">0'+(j+1)+'</span>')
 })
}
const phases=$$('.phase')
function reflect(){
 phases.forEach((phase,i)=>{
  const num=$$('input:checked',phase).length
  phase.classList.toggle('finished',num===4)
  const item=$$('.pathbar.stage button')[i]
  if(item){
   item.style.setProperty('--phase',num*25+'%')
   item.title=num+' / 4 项已完成'
  }
 })
}
new MutationObserver(reflect).observe($('#count'),{childList:true,characterData:true,subtree:true});reflect()
$$('article .takeaway').forEach((el,i)=>el.dataset.take=String(i+1).padStart(2,'0'))
$$('.practice label').forEach(el=>el.insertAdjacentHTML('beforeend',icon('edit')))
$$('.code-wrap').forEach(el=>{
 const kind=$('.code-title',el).firstChild.textContent.trim()
 el.classList.toggle('source',kind==='TypeScript / SQL'||kind==='Git')
})
const dlg=$('#drawer')
const body=$('.dialog-body',dlg)
const colorStats=()=>{
 const stats=$$('#hubStats > div',body)
 for(const [i,item] of stats.entries()){
  if($('.ring',item))continue
  const bar=$('progress',item)
  const ring=document.createElement('div');ring.className='ring'
  ring.setAttribute('aria-hidden','true')
  ring.innerHTML=icon(['file','test','tool','flag'][i])
  ring.style.setProperty('--ring-pct',((bar?.value||0)/(bar?.max||1)*100)+'%')
  item.append(ring)
 }
 const recall=$('.recall',body)
 if(recall&&!$('.flash-symbol',recall)){
  const s=document.createElement('span');s.className='flash-symbol';s.setAttribute('aria-hidden','true')
  s.innerHTML='<svg viewBox="0 0 114 99" fill="none" stroke-linejoin="round"><path d="m13 27 53-15 19 64-53 14z" fill="#c8dbff" stroke="#3263e2"/><path d="M30 12h55v67H30z" fill="#699aff" stroke="#2e5fda"/><g transform="rotate(14 67 49)"><rect x="40" y="14" width="55" height="68" rx="6" fill="#fff" stroke="#2b59d9" stroke-width="2"/><path d="m71 25-16 24h11l-4 15 17-22H68Z" fill="#2754ec"/><path d="M48 72h19" stroke="#6595fd" stroke-width="3" stroke-linecap="round"/><circle cx="86" cy="71" r="3" fill="#f87930"/></g></svg>'
  recall.append(s)
 }
 if($('#query',body))dlg.dataset.contents='search'
 else if($('#hubStats',body))dlg.dataset.contents='hub'
 else dlg.dataset.contents='other'
}
new MutationObserver(colorStats).observe(body,{childList:true,subtree:true})
const promptButton=$('.meta [data-tool]')
if(promptButton)promptButton.setAttribute('aria-label','进入提示词工作台')
const qlabel=$('.meta [data-open=quizzes]')
if(qlabel)qlabel.setAttribute('aria-label','选择任意章节自测')
document.addEventListener('shown.bs.collapse',e=>{
 if(e.target.closest('.practice'))motion($$('.question',e.target),{translateY:[5,0],opacity:[.72,1],delay:(_,i)=>i*45})
})
})()
