const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s)),ic=k=>data.icons[k],num=n=>String(n).padStart(2,'0'),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const {lessons,headings}=data,questions=lessons.flatMap(l=>l.quiz),root=document.documentElement
const chapterEls=$$('article .chapter'),links=$$('aside [data-nav]'),taskEls=$$('[data-task]'),questionsEls=$$('article .question')
const dlg=$('#drawer'),body=$('.dialog-body',dlg),caption=$('#dialog-name',dlg)
const prompts=$$('article .prompt').map((el,i)=>({name:$('h4',el).textContent.replace(/^提示词\s*·\s*/,''),text:$('code',el).textContent,cat:['需求与调研','需求与调研','审查与交接','实现与排错','实现与排错','审查与交接'][i]}))
const preflight=['样表已由使用者确认，时间、金额单位和退款口径明确','服务端复核租户、导出权限和全部所选店铺','空结果、零点、重复订单及 50,000 / 50,001 条均已验证','已核查未跟踪、暂存和未暂存的文件，改动范围清晰','已核实测试环境、执行结果和跳过项，没有泄漏真实数据','已用目标表格软件复算，并验证试点、监控与回退流程']
const terms=[
['Agent · 智能体','在给定目标与权限下，分步获取信息、调用工具、检查结果的程序。可以让它先读订单查询，再提出测试。'],
['AI 原生开发','在设计任务时就明确助手能读取什么、能做什么，以及人如何验证。这里按这种工作方式组织案例。'],
['上下文工程 · Context engineering','为当前任务挑选、组织和更新材料。优先给样表、接口、失败断言，及时移除作废的规则。'],
['Skill · 技能','把一项经常重复的工作整理成可复用的说明，并可附脚本与样例，例如脱敏导出检查。'],
['MCP · Model Context Protocol','连接模型应用与工具、资源等能力的开放协议。接入数据源后仍需配置账号权限和操作边界。'],
['Git 分支与提交','分支指向一条开发线，提交保存一组变更。把行为修复和无关重构拆开，评审者更容易查错。'],
['PR · 拉取请求','向仓库提出合并变更的请求，可集中讨论范围、测试、评审结果和风险。'],
['CI/CD · 持续集成与持续交付或部署','集成时自动构建与测试，合格版本可以进入发布流程。持续交付可保留人工发布决定，持续部署则自动发布通过检查的改动。'],
['CSV · 逗号分隔值','用文本表达表格的格式。表头写明金额单位，导出后还要检查表格软件对编号和日期的识别。'],
['左闭右开 · [start, end)','起点计入，终点排除。相邻两个时间段共用一个边界，边界上的付款只归后一个时间段。'],
['参数化查询','将 SQL 结构和输入值分开传给驱动。它不能代替店铺和租户的授权检查。'],
['回归测试','把这次错误的复现步骤转成可重复运行的测试，今后的改动若带回同一问题就会触发失败。'],
['灰度发布与回退','先向部分使用者开放，按约定信号扩大范围。发现对账差异就停止放量，并按已演练的步骤恢复。'],
['最小权限','为一次任务只分配必要的访问范围，例如排查测试数据不需要生产写权限。']]
const key='devguide-v2.study',legacy='devguide-v1.'
const clean=(n,x)=>Array.from({length:n},()=>typeof x==='function'?x():x)
const defaults=()=>({version:2,theme:'dark',motion:true,focus:false,size:1,pos:null,mode:'study',done:clean(10,false),saved:clean(10,false),notes:clean(10,''),practice:clean(10,false),edits:clean(6,null),answers:clean(20,-1),miss:clean(20,0),reviews:clean(10,()=>({stage:0,due:0})),checks:[],scores:[4,2,3,3,4,3,2],prep:clean(6,false)})
const ok=(x)=>{if(!x)throw Error('格式不正确')}
function validate(d){
 const s=defaults()
 const int=(v,l,h)=>Number.isInteger(v)&&v>=l&&v<=h,str=(v,max)=>typeof v==='string'&&v.length<=max
 ok(d&&d.version===2&&['dark','light'].includes(d.theme)&&['study','fast','bench'].includes(d.mode)&&typeof d.motion==='boolean'&&typeof d.focus==='boolean'&&int(d.size,0,3))
 for(const name of ['version','theme','mode','motion','focus','size'])s[name]=d[name]
 if(d.pos!==null){ok(d.pos&&int(d.pos.i,0,9)&&Number.isFinite(d.pos.f)&&d.pos.f>=0&&d.pos.f<=1);s.pos={i:d.pos.i,f:d.pos.f}}
 for(const name of ['done','saved','practice','prep','notes','edits','answers','miss','scores','reviews']){
  const valid={notes:x=>str(x,6000),edits:x=>x===null||str(x,9000),answers:x=>int(x,-1,2),miss:x=>int(x,0,999999),scores:x=>int(x,1,5),reviews:x=>x&&int(x.stage,0,5)&&int(x.due,0,8640000000000000)}[name]||((x)=>typeof x==='boolean')
  const a=d[name];ok(Array.isArray(a)&&a.length===s[name].length&&a.every(valid))
  s[name]=name==='reviews'?a.map(x=>({stage:x.stage,due:x.due})):a.slice()
 }
 ok(Array.isArray(d.checks)&&d.checks.length<=12&&d.checks.every(v=>taskEls.some(el=>el.dataset.task===v)))
 s.checks=[...new Set(d.checks)]
 return s
}
function fetchData(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
function initial(){
 const stored=fetchData(key)
 if(stored){try{return validate(stored)}catch{}}
 const s=defaults(),oldChecks=fetchData(legacy+'checks'),oldScores=fetchData(legacy+'scores')
 s.theme=root.dataset.theme
 if(Array.isArray(oldChecks))s.checks=taskEls.map(x=>x.dataset.task).filter(v=>oldChecks.includes(v))
 if(Array.isArray(oldScores)&&oldScores.length===7&&oldScores.every(x=>Number.isInteger(x)&&x>0&&x<6))s.scores=oldScores
 return s
}
let S=initial(),saveTimer,toastTimer,printing=false
function persist(){
 clearTimeout(saveTimer)
 try{
  localStorage.setItem(key,JSON.stringify(S))
  localStorage.setItem(legacy+'theme',S.theme)
  localStorage.setItem(legacy+'checks',JSON.stringify(S.checks))
  localStorage.setItem(legacy+'scores',JSON.stringify(S.scores))
  $('#storage').hidden=true
 }catch{
  $('#storage').hidden=false
  $('#save-tip').textContent='无法写入本地存储，请在“我的学习”中导出记录。'
 }
}
const deferSave=()=>{clearTimeout(saveTimer);saveTimer=setTimeout(persist,250)}
const prefers=matchMedia('(prefers-reduced-motion: reduce)')
window.canAnimate=()=>!!window.anime&&S.motion&&!prefers.matches&&!printing
function pulse(el,kind='fade'){
 if(!el||!canAnimate())return
 anime.remove(el)
 const cfg=kind==='bump'?{scale:[.96,1]}:kind==='stroke'?{opacity:[.4,1]}:{translateY:[6,0],opacity:[.6,1]}
 anime({targets:el,...cfg,duration:kind==='bump'?180:270,easing:'easeOutQuad',complete:()=>{el.style.removeProperty('transform');el.style.removeProperty('opacity')}})
}
function appearance(){
 root.dataset.theme=S.theme;root.dataset.size=S.size
 root.classList.toggle('still',!canAnimate());document.body.classList.toggle('focusmode',S.focus)
 const label=S.theme==='dark'?'切换为浅色模式':'切换为深色模式'
 $('#theme').title=label;$('#theme').setAttribute('aria-label',label)
 $('meta[name="theme-color"]').content=S.theme==='dark'?'#0b0f1e':'#ffffff'
 $('#study').classList.toggle('focused',S.focus)
 $('.toc-btn').classList.toggle('visible',S.focus)
}
prefers.addEventListener?.('change',appearance)
function notify(msg){
 const t=$('#toast');(dlg.open?dlg:document.body).append(t)
 t.textContent=msg;t.classList.add('show')
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2200)
}
function barMsg(){
 return $('#storage').hidden?'已保存在本机':'当前仅保留在本页，请导出备份'
}
function showDialog(title,html,cls=''){
 caption.textContent=title;body.innerHTML=html
 dlg.className=cls
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
 pulse(body)
}
const count=a=>a.filter(Boolean).length
const correct=id=>S.answers[id]===questions[id].correct
const totalRight=()=>S.answers.filter((_,i)=>correct(i)).length
const missing=()=>S.answers.map((a,i)=>a!==-1&&!correct(i)?i:-1).filter(i=>i!==-1)
const due=()=>S.reviews.map((r,i)=>r.due<=Date.now()?i:-1).filter(i=>i!==-1)
function renderQ(el,id,again=false){
 const q=questions[id],ans=again?-1:S.answers[id],seen=ans!==-1
 el.dataset.q=id
 el.innerHTML=`<div class="q-label">第 ${num(Math.floor(id/2)+1)} 章 · 第 ${id%2+1} 题</div><h4>${esc(q.q)}</h4><div class="choices">${q.a.map((a,i)=>`<button class="opt ${seen?i===q.correct?'right':ans===i?'wrong':'':''}" data-answer="${i}" ${seen?'disabled':''}><b>${'ABC'[i]}</b>${esc(a)}</button>`).join('')}</div>
<div class="reason" aria-live="polite">${seen?`<strong>${correct(id)?'答对了':'再想一想'} · 正确选项 ${'ABC'[q.correct]}</strong><p>${esc(q.why)}</p><button class="lite" data-retry="${id}">重新作答</button>`:''}</div>`
}
function updateStats(){
 const n=count(S.done)
 $('#side-done').textContent=n+' / 10';$('#course-bar').value=n
 $('#resume span').textContent=S.pos?'继续学习 · '+num(S.pos.i+1):'开始学习'
 $('#resume').href='#ch'+(S.pos?S.pos.i+1:1)
 $$('[data-done]').forEach((el,i)=>{el.setAttribute('aria-pressed',S.done[i]);$('span',el).textContent=S.done[i]?'已学完':'标记学完'})
 $$('[data-nav]').forEach(el=>{const done=S.done[Number(el.dataset.nav)];el.classList.toggle('learned',done);el.title=done?'已学完':'进入本章'})
 $$('[data-book]').forEach(el=>{const on=S.saved[el.dataset.book];el.setAttribute('aria-pressed',on);el.title=on?'取消收藏':'收藏本章';el.setAttribute('aria-label',el.title)})
 $$('[data-edit]').forEach(el=>el.classList.toggle('written',!!S.notes[el.dataset.edit]?.trim()))
 $$('[data-stat]').forEach((el,i)=>{
   const answered=S.answers.slice(i*2,i*2+2).filter(x=>x!==-1).length
   el.textContent=answered?'已答 '+answered+' / 2 · 答对 '+[2*i,2*i+1].filter(correct).length+' 题':'2 题'
 })
 $$('[data-practice]').forEach((el,i)=>el.checked=S.practice[i])
 taskEls.forEach(el=>el.checked=S.checks.includes(el.dataset.task))
 $('#count').textContent=S.checks.length+' / 12';$('.plan-status progress').value=S.checks.length
 $$('.phase').forEach(p=>{$('small',p).textContent=$$('input:checked',p).length+' / 4'})
 $('#preflight-stat').textContent=count(S.prep)+' / 6'
 $$('[data-prep]').forEach((el,i)=>el.checked=S.prep[i])
}
function notePanel(i){
 showDialog('第 '+num(i+1)+' 章 · 学习笔记',`<h3>${esc(headings[i][1])}</h3>
 <textarea id="note" aria-label="学习笔记" maxlength="6000" placeholder="我想记住什么？下次怎么用？请勿写入敏感数据。">${esc(S.notes[i])}</textarea>
 <div class="note-foot"><span class="muted">${barMsg()}</span><button class="solid" id="note-done">完成</button></div>`)
 const note=$('#note')
 note.oninput=()=>{S.notes[i]=note.value;persist();$('.note-foot span').textContent=barMsg();updateStats()}
 $('#note-done').onclick=()=>dlg.close()
 note.focus();note.setSelectionRange(note.value.length,note.value.length)
}
function resetInputs(){
 for(const el of $$('article .phase'))if(!$('small',el))el.append(document.createElement('small'))
 $('#checklist').innerHTML=preflight.map((text,i)=>`<label class="task"><input type="checkbox" data-prep="${i}"><span>${text}</span></label>`).join('')+'<button class="lite" id="clear-prep">开始新工单</button>'
 $('#clear-prep').onclick=()=>confirmAction('清空交付前检查？','仅清空工具箱里的 6 项勾选，其余学习记录不变。',()=>{S.prep.fill(false);persist();updateStats();dlg.close()})
 questionsEls.forEach((el,i)=>renderQ(el,i))
 $$('.scores input').forEach((el,i)=>el.value=S.scores[i])
 updateStats()
}
document.addEventListener('change',e=>{
 const t=e.target,d=t.dataset
 if('task' in d){S.checks=taskEls.filter(el=>el.checked).map(el=>el.dataset.task);pulse($('#count'),'bump')}
 else if('practice' in d)S.practice[+d.practice]=t.checked
 else if('prep' in d)S.prep[+d.prep]=t.checked
 else return
 updateStats();persist()
 if(t.checked)pulse(t.closest('label'),'stroke')
})
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 const d=b.dataset
 if('book' in d){const i=+d.book;S.saved[i]=!S.saved[i];pulse(b,'bump');notify(S.saved[i]?'已收藏本章':'已取消收藏');if(dlg.open)hub('saved')}
 else if('done' in d){const i=+d.done;S.done[i]=!S.done[i];pulse(b,'bump');notify(S.done[i]?'已学完 '+count(S.done)+' / 10 章':'已取消学完标记')}
 else if('answer' in d){
  const el=b.closest('.question'),id=+el.dataset.q
  S.answers[id]=+d.answer
  if(!correct(id))S.miss[id]=Math.min(S.miss[id]+1,999999)
  renderQ(el,id)
  if(el!==questionsEls[id]){renderQ(questionsEls[id],id);refreshHubNumbers()}
  pulse($('.reason',el));$('.reason button',el)?.focus({preventScroll:true})
 }else if('retry' in d){
  renderQ(b.closest('.question'),+d.retry,true);return
 }else if('edit' in d){notePanel(+d.edit);return}
 else return
 updateStats();persist()
})

