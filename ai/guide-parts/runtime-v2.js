let mode='study',posTimer,raf=0,index=-1,manualMode=false,restoreLock=0,ready=false
const getHeader=()=>$('#topbar').offsetHeight+22
const topPage=()=>{window.scrollTo({top:0,behavior:'instant'});updateTrack()}
function getPos(){
 if(mode!=='study'||printing)return null
 const mark=getHeader()+14
 const i=chapterEls.reduce((n,ch,i)=>ch.getBoundingClientRect().top<=mark?i:n,-1)
 if(i<0)return null
 const r=chapterEls[i].getBoundingClientRect()
 return {i,f:Math.min(1,Math.max(0,(getHeader()-r.top)/Math.max(1,r.height)))}
}
function restore(p){
 if(!p)return
 const y=chapterEls[p.i].getBoundingClientRect()
 window.scrollTo({top:Math.max(0,y.top+scrollY+y.height*p.f-getHeader()),behavior:'instant'})
}
function savePosition(){
 if(!ready||mode!=='study'||printing||dlg.open||performance.now()<restoreLock)return
 const pos=getPos()
 if(pos&&(!S.focus||scrollY>60||!S.pos)){
  S.pos=pos
  $('#resume span').textContent='继续学习 · '+num(pos.i+1)
  $('#resume').href='#ch'+(pos.i+1)
  deferSave()
 }
}
function updateTrack(){
 raf=0
 const max=Math.max(1,root.scrollHeight-innerHeight)
 $('#track i').style.transform='scaleX('+Math.max(0,Math.min(1,scrollY/max))+')'
 $('#back').hidden=scrollY<320
 if(mode!=='study'||printing)return
 let current=0
 for(let i=0;i<chapterEls.length;i++)if(chapterEls[i].getBoundingClientRect().top<=getHeader()+95)current=i
 if(scrollY>=max-2)current=9
 if(current!==index){
  index=current
  links.forEach((a,i)=>i===current?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
  $('#toc-count').textContent=num(index+1)+' / 10'
  const nav=$('aside'),a=links[index]
  if(nav.clientHeight){
   const gap=a.getBoundingClientRect().top-nav.getBoundingClientRect().top
   if(gap<0||gap+a.offsetHeight>nav.clientHeight)nav.scrollTop+=gap-nav.clientHeight/3
  }
 }
}
function queueTrack(){
 if(!raf)raf=requestAnimationFrame(updateTrack)
}
function setMode(view){
 if(view===mode)return
 manualMode=true
 bootstrap.Tab.getOrCreateInstance($('#nav-'+view)).show()
 manualMode=false
}
function push(locationHash){
 try{if(location.hash!==locationHash)history.pushState(null,'',locationHash)}catch{}
}
function reveal(el,view='study',historyMove=true){
 if(!el)return
 if(dlg.open)dlg.close()
 clearTimeout(posTimer);setMode(view)
 const details=el.closest('details')
 if(details)details.open=true
 const a=el.closest('.at-step'),graph=el.closest('.at-sheet')
 if(graph||el.closest('#atlas')){
  if(graph)window.atlasSelect?.(+graph.dataset.graph,a?+a.dataset.step:0)
  el=$('#atlas')
 }
 const q=el.closest('.collapse')
 if(q&&!q.classList.contains('show')){
  q.classList.add('direct-open')
  q.addEventListener('shown.bs.collapse',()=>q.classList.remove('direct-open'),{once:true})
  bootstrap.Collapse.getOrCreateInstance(q,{toggle:false}).show()
 }
 if(view==='study'&&el.closest('.chapter')){
  const ch=el.closest('.chapter')
  S.pos={i:chapterEls.indexOf(ch),f:0};persist()
  $('#resume span').textContent='继续学习 · '+num(S.pos.i+1)
  if(historyMove)push('#'+ch.id)
 }else if(historyMove)push('#'+view)
 const y=el.getBoundingClientRect().top+scrollY-getHeader()+(el.matches('.chapter')?Math.max(0,parseFloat(getComputedStyle(el).paddingTop)-6):0)
 const smooth=canAnimate()&&Math.abs(y-scrollY)<innerHeight*2.1
 restoreLock=performance.now()+(smooth?360:20)
 window.scrollTo({top:y,behavior:smooth?'smooth':'instant'})
 if(el.matches('.chapter'))pulse($('.ch-head',el))
 else if(!el.matches('.atlas,.question'))pulse(el,'stroke')
 setTimeout(()=>{savePosition();queueTrack()},smooth?600:65)
 queueTrack()
}
$$('.mode-tabs .nav-link').forEach(b=>{
 b.addEventListener('show.bs.tab',()=>{if(!manualMode)savePosition();clearTimeout(posTimer)})
 b.addEventListener('shown.bs.tab',()=>{
  mode=b.getAttribute('aria-controls');S.mode=mode;document.body.dataset.view=mode;persist()
  if(!manualMode){
   push('#'+mode)
   if(mode==='study'&&S.pos)restore(S.pos);else topPage()
   pulse(mode==='study'?$('.hero-copy'):$('#'+mode+' .alt-head'))
  }
  queueTrack()
 })
})
function jumpTool(s){reveal(document.getElementById(s),'bench')}
function jumpPrompt(i){
 $('#p-category').value='';$('#p-query').value='';renderPrompts()
 const el=$('#p-'+i);el.open=true;reveal(el,'bench')
}
function renderPrompts(){
 const word=$('#p-query').value.trim().toLowerCase(),cat=$('#p-category').value,list=$('#prompt-list')
 list.innerHTML=''
 prompts.forEach((p,i)=>{
  const value=S.edits[i]??p.text
  if((cat&&cat!==p.cat)||!([p.name,p.text,p.cat,value].join('').toLowerCase().includes(word)))return
  list.insertAdjacentHTML('beforeend',`<details id="p-${i}" class="editor" ${!list.childElementCount?'open':''}><summary>${esc(p.name)}<small>${p.cat}</small></summary><div class="edit-body"><textarea aria-label="编辑${esc(p.name)}" data-pid="${i}" maxlength="9000">${esc(value)}</textarea><div class="edit-controls"><button class="lite" data-undo="${i}">恢复模板</button><button class="solid" data-draft="${i}">${ic('copy')}<span>复制当前内容</span></button></div></div></details>`)
 })
 if(!list.childElementCount)list.innerHTML='<p class="muted">没有匹配的提示词，请调整关键词或阶段。</p>'
}
$('#p-query').oninput=renderPrompts;$('#p-category').onchange=renderPrompts
$('#prompt-list').oninput=e=>{if(e.target.matches('textarea')){S.edits[+e.target.dataset.pid]=e.target.value;deferSave()}}
function filterTerms(q){
 let n=0
 $$('#terms details').forEach(el=>{el.hidden=!el.textContent.toLowerCase().includes(q.toLowerCase().trim());if(!el.hidden)n++})
 $('#term-empty').hidden=n>0
 if(q==='')$('#term-search').value=''
}
$('#terms').innerHTML=terms.map(([a,b])=>`<details><summary>${esc(a)}</summary><p>${esc(b)}</p></details>`).join('')+'<p id="term-empty" class="muted" hidden>未找到匹配的术语。</p>'
$('#term-search').oninput=e=>filterTerms(e.target.value)
function codeSetup(){
 $$('article pre,#snips pre').forEach(pre=>{
  const code=$('code',pre)
  if(!code)return
  const prompt=pre.closest('.prompt')
  if(prompt){
   const i=$$('article .prompt').indexOf(prompt)
   prompt.insertAdjacentHTML('beforeend',`<button class="copy">${ic('copy')}<span>复制</span></button><button class="edit-open" data-template="${i}">${ic('pen')} 在工具箱中编辑</button>`)
  }else{
   const wrapper=document.createElement('div');wrapper.className='code-wrap'
   pre.before(wrapper);wrapper.append(pre)
   const ts=code.textContent.includes('db.query')
   const name=ts?'TypeScript / SQL':pre.matches('.shell')?'Git':pre.matches('.recipe')?'项目说明':'CSV'
   wrapper.insertAdjacentHTML('afterbegin',`<div class="code-title">${name}<button class="copy">${ic('copy')}<span>复制</span></button></div>`)
   if(ts){
    const [a,sql,z]=code.textContent.split('`')
    const tsText=s=>Prism.highlight(s,Prism.languages.typescript,'typescript')
    if(z)code.innerHTML=tsText(a)+'`'+Prism.highlight(sql,Prism.languages.sql,'sql')+'`'+tsText(z)
   }
  }
 })
}
async function copyText(b,el){
 const isArea=el.tagName==='TEXTAREA',value=isArea?el.value:el.textContent
 if(!value.trim())return notify('请先填写内容。')
 let ok=false
 try{await navigator.clipboard.writeText(value);ok=true}catch{
  if(isArea){el.focus();el.select()}
  else{const r=document.createRange();r.selectNodeContents(el);getSelection().removeAllRanges();getSelection().addRange(r)}
  try{ok=document.execCommand('copy')}catch{}
  if(ok&&!isArea)getSelection().removeAllRanges()
 }
 if(!ok)return notify('内容已选中，请用系统复制功能。')
 const s=$('span',b);if(!b.dataset.orig)b.dataset.orig=s.textContent
 s.textContent='已复制';pulse(b,'bump');clearTimeout(b.rev);b.rev=setTimeout(()=>s.textContent=b.dataset.orig,1600)
}
function compute(){
 const inputs=$$('.calc input')
 const [old,ai,fix,hour,fee]=inputs.map(e=>e.valueAsNumber)
 const fmt=n=>n.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})
 const diff=(old-ai-fix)*hour/60-fee
 $('#saving').textContent=inputs.some(e=>!e.value||!e.validity.valid)?'请填入 0 至 1,000,000 的有效数值，工时按整分钟计。':
 '原流程 ¥'+fmt(old*hour/60)+'　·　AI 辅助 ¥'+fmt((ai+fix)*hour/60+fee)+'　·　'+(Math.abs(diff)<.005?'成本相同':(diff>0?'节省':'增加')+' ¥'+fmt(Math.abs(diff)))
}
$('.calc').oninput=compute
$('#calc-reset').onclick=()=>{$$('.calc input').forEach(e=>e.value=e.defaultValue);compute()}
compute()
const comparisons=['先拿一笔跨日付款，确认财务把它算在哪一天。','约定付款日、金额单位、授权范围和超限行为。','按查询、编码和界面分开验收，各自说明不该改的文件。','让助手实现最小改动，自己打开它复用的函数。','对照工单逐项检查差异，重点看未授权店铺和分页。','先让边界用例失败，修复后核对分天与合并导出。','试点时复算行数和金额。发现异常时停用接口，按记录回退。']
for(const f of $$('.flow')){
 f.insertAdjacentHTML('beforeend','<p class="step-hint" aria-live="polite"></p>')
 const list=$$('li',f)
 const show=i=>{list.forEach((li,j)=>$('button',li).setAttribute('aria-pressed',i===j));$('.step-hint',f).textContent=num(i+1)+'　'+comparisons[i];pulse($('.step-hint',f))}
 list.forEach((li,i)=>{li.innerHTML='<button>'+li.innerHTML+'</button>';$('button',li).onclick=()=>show(i)})
 show(0)
}
function showCase(closed){
 const payment=Date.parse('2026-06-02T00:00:00+08:00')
 const perDay=[1,2].map(day=>{
  const start=Date.parse('2026-06-0'+day+'T00:00:00+08:00'),end=start+86400000
  return payment>=start&&(closed?payment<=end:payment<end)?1099:0
 })
 const sum=perDay[0]+perDay[1];pulse(document.querySelector('.lab-grid'),'bump')
 ;[...perDay,sum].forEach((num,i)=>{$$('.lab-grid strong')[i].textContent=num.toLocaleString('en-US')+' 分'})
 $('.lab').classList.toggle('good',sum===1099)
 $('#verdict').textContent=sum===1099?'对账一致。零点只归入 6 月 2 日，两份合计与一次导出相同。':'重复计入。分两天导出多了 1,099 分，正好是这笔订单的金额。'
 $$('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.mode==='closed')===closed)))
}
for(const b of $$('[data-mode]'))b.onclick=()=>showCase(b.dataset.mode==='closed')
showCase(true)
const sliders=$$('.scores input'), vertices=$$('.vertex')
const exercises=['手写三条跨日样例，预测并核对查询结果。','记录两种导出规模下的内存与耗时，给出换方案的条件。','让财务解释一笔跨月退款如何入账，再画出时间线。','把一条含糊需求改写成两组有不同输出的样例。','为导出增加一条可在干净环境重跑的回归测试。','用两句话讲清超限方案，邀请使用者复述操作步骤。','把整张工单拆成三个独立的小任务，先试其中一个。']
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
 if(store){S.scores=scores;persist()}
}
sliders.forEach(el=>el.oninput=()=>refreshChart(true))
$('#restore').onclick=()=>{sliders.forEach(el=>el.value=el.defaultValue);refreshChart(true)}


for(const table of $$('table')){
 const names=$$('th',table).map(th=>{th.scope='col';return th.textContent})
 for(const row of $$('tbody tr',table))$$('td',row).forEach((cell,i)=>{if(i>0)cell.dataset.column=names[i]})
}
for(const a of $$('a[href^="https:"]')){a.target='_blank';a.rel='noopener noreferrer'}
$$('details').forEach(d=>d.addEventListener('toggle',()=>{if(d.open&&ready&&!printing)pulse(d,'stroke')}))
$('#theme').onclick=()=>{S.theme=S.theme==='dark'?'light':'dark';appearance();persist()}
$('#back').onclick=topPage
$('#close').onclick=()=>dlg.close()
dlg.addEventListener('click',e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}})
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]')
 if(a&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
  const hash=a.getAttribute('href'),el=document.getElementById(hash.slice(1))
  if(!el)return
  e.preventDefault()
  if(dlg.open)dlg.close()
  if(hash==='#top'){setMode('study');push('#top');topPage();return}
  if(a.id==='resume'&&S.pos){const pos={...S.pos};push('#ch'+(pos.i+1));restore(pos);queueTrack();return}
  if(el.classList.contains('chapter'))reveal(el)
  else if(el.classList.contains('quick'))reveal(el,'fast')
  return
 }
 const b=e.target.closest('button')
 if(!b)return
 const d=b.dataset
 if(d.open)panel(d.open)
 else if(d.tool)jumpTool(d.tool)
 else if(d.deep)reveal($('.'+d.deep))
 else if('flash' in d)hub('cards',+d.flash)
 else if('template' in d)jumpPrompt(+d.template)
 else if('draft' in d)copyText(b,$('textarea',b.closest('.editor')))
 else if('undo' in d){
  const box=$('textarea',b.closest('.editor')),i=+d.undo
  if(S.edits[i]!==null)confirmAction('恢复原始提示词？','此模板的本地修改将被清除。',()=>{box.value=prompts[i].text;S.edits[i]=null;persist();dlg.close()})
  else notify('当前已经是原始模板。')
 }
 else if(b.classList.contains('copy'))copyText(b,$('pre code',b.closest('.prompt,.code-wrap')))
})
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.altKey)return
 if(e.key==='Escape'&&dlg.open){e.preventDefault();dlg.close();return}
 if((e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.target.closest('input,textarea,select,[contenteditable]'))||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){e.preventDefault();search()}
})
let closedDetails=null
function beforePrint(){
 if(printing)return
 printing=true;clearTimeout(posTimer);closedDetails=$$('article details:not([open])')
 closedDetails.forEach(el=>el.open=true)
}
function afterPrint(){
 if(!printing)return
 closedDetails?.forEach(el=>el.open=false);closedDetails=null;printing=false;queueTrack()
}
function printAll(){beforePrint();window.print();afterPrint()}
$('#print').onclick=printAll
window.addEventListener('beforeprint',beforePrint)
window.addEventListener('afterprint',afterPrint)
window.addEventListener('scroll',()=>{queueTrack();clearTimeout(posTimer);posTimer=setTimeout(savePosition,220)},{passive:true})
window.addEventListener('resize',queueTrack)
if(window.ResizeObserver)new ResizeObserver(queueTrack).observe(document.body)
window.addEventListener('pagehide',()=>{savePosition();persist()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){savePosition();persist()}})
function navigateFromUrl(start=false){
 const hash=location.hash.slice(1)
 if(/^ch([1-9]|10)$/.test(hash)){
  setMode('study')
  if(start&&S.pos&&(S.pos.i===Number(hash.slice(2))-1||performance.getEntriesByType('navigation')[0]?.type==='reload'))restore(S.pos)
  else reveal(document.getElementById(hash),'study',false)
 }else if(['fast','bench','study'].includes(hash)){
  setMode(hash);if(hash==='study'&&S.pos)restore(S.pos);else topPage()
 }else if(hash==='top'){setMode('study');topPage()}
 else if(start){setMode(S.mode);if(S.pos&&mode==='study')restore(S.pos)}
 else{setMode('study');topPage()}
}
function connectRoadmaps(){
 const phaseNames=['建立基线','复用流程','自动检查']
 const studies=['独立排错','交付功能','评估方案','带队协作','验证需求']
 for(const [ch,names,selector,kind] of [[9,phaseNames,'.phase','stage'],[8,studies,'details','career']]){
  const nodes=$$(selector,chapterEls[ch])
  if(nodes.length!==names.length)continue
  const bar=document.createElement('div');bar.className='pathbar '+kind
  bar.innerHTML=names.map((x,i)=>'<button><span>'+(kind==='stage'?['第 1–30 天','第 31–60 天','第 61–90 天'][i]:['初级','中级','高级','负责人','独立开发'][i])+'</span><b>'+x+'</b></button>').join('')
  nodes[0].before(bar)
  $$('button',bar).forEach((b,i)=>b.onclick=()=>{
   if(kind==='career')nodes[i].open=true
   reveal(nodes[i])
  })
 }
}
connectRoadmaps()
$$('#fast .route a').forEach(a=>a.href='#brief'+a.dataset.route)
$('.meta button[data-open="hub"]').dataset.open='quizzes'
function printDeck(){
 const box=document.createElement('div');box.className='print-deck'
 box.innerHTML=lessons.map((l,i)=>`<section class="deck-chapter"><h3>${num(i+1)}　${headings[i][0]}</h3><p>动手练习　${esc(l.try)}</p>${l.quiz.map((q,j)=>`<div><b>${i*2+j+1}.　${esc(q.q)}</b><ul>${q.a.map((x,n)=>`<li>${'ABC'[n]}　${esc(x)}</li>`).join('')}</ul></div>`).join('')}</section>`).join('')+
 '<h2>答案与解析</h2>'+questions.map((q,i)=>`<p class="deck-answer"><b>${num(i+1)}　${'ABC'[q.correct]}</b>　${esc(q.why)}</p>`).join('')
 const review=document.createElement('div')
 review.className='reflection'
 review.innerHTML='<h3>本周行动记录</h3><p>我会在哪张工单上试用本周学到的方法？</p><p>最可能出错的边界是什么？我准备用什么样例验证？</p><p>实际花了多少时间？下一次准备保留或调整哪一步？</p>'
 $('.deck-chapter:last-of-type',box).append(review)
 $('#study').append(box)
}
printDeck()

history.scrollRestoration='manual'
document.body.dataset.view='study'
appearance();codeSetup();resetInputs();refreshChart(false);renderPrompts();indexText();persist()
if('IntersectionObserver' in window){
 const seen=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){pulse(e.target,'stroke');seen.unobserve(e.target)}},{threshold:.35})
 $$('.chapter .takeaway,.studies,#chart').forEach(el=>seen.observe(el))
}
window.addEventListener('load',()=>{
 navigateFromUrl(true);ready=true;queueTrack()
 if(mode==='study'&&scrollY<50&&!S.focus){
  pulse($('.hero-copy'))
  if(canAnimate())anime({targets:'.visual',translateY:[14,0],opacity:[.68,1],duration:620,easing:'easeOutCubic'})
 }
})
window.addEventListener('popstate',()=>navigateFromUrl())



