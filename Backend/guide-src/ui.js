(()=>{
'use strict'
const $=(q,p=document)=>p.querySelector(q), $$=(q,p=document)=>[...p.querySelectorAll(q)]
const get=k=>{try{return localStorage.getItem('shop-handbook-v1:'+k)}catch{return null}}
const save=(k,s)=>{try{localStorage.setItem('shop-handbook-v1:'+k,s)}catch{}}
const root=document.documentElement
root.classList.toggle('dark',get('theme')==='dark')
const controls=$$('.node'),chapters=$$('article'),sections=$$('section'),checks=$$('.checks input'),lookup=$('#finder'),zoom=$('#zoom'),q=$('#q'),matches=$('#matches')
let current=-1,active='',toastId,frame,timer,scale=1
const say=s=>{clearTimeout(toastId);$('#toast').textContent=s;toastId=setTimeout(()=>$('#toast').textContent='',2600)}
const title=s=>s.querySelector('h3').firstChild.textContent
function setEntry(entry,state){
 $('.subs',entry).hidden=!state
 $('[data-op=toggle]',entry).setAttribute('aria-expanded',String(state))
}
function navLabel(){
 const b=$('[data-op=all]'),expand=!!$('.subs[hidden]')
 b.title=expand?'展开全部目录':'折叠全部目录'
 b.setAttribute('aria-label',b.title)
 $('path',b).setAttribute('d',expand?'M4 12h16M12 4v16':'M4 12h16')
}
function menu(state){
 document.body.classList.toggle('open',state)
 $('#shade').hidden=!state
 const b=$('[data-op=menu]')
 b.setAttribute('aria-expanded',String(state))
 b.setAttribute('aria-label',state?'关闭章节目录':'打开章节目录')
 $('main').inert=state
 if(state){
  const a=$('nav .active a')||$('nav a')
  a.focus({preventScroll:true})
  a.scrollIntoView({block:'nearest',behavior:'instant'})
 }
}
function fold(box,collapsed){
 box.classList.toggle('folded',collapsed)
 const b=$('[data-op=fold]',box),pre=$('pre',box)
 b.setAttribute('aria-expanded',String(!collapsed))
 $('span',b).textContent=collapsed?'展开':'折叠'
 pre.tabIndex=collapsed?-1:0
 if(collapsed)pre.scrollTop=pre.scrollLeft=0
 schedule()
}
function update(){
 const cutoff=$('header').offsetHeight+48
 const atEnd=window.scrollY+innerHeight>=root.scrollHeight-4
 let i=chapters.findLastIndex(a=>a.getBoundingClientRect().top<=cutoff)
 i=Math.max(0,i)
 if(current!==i){
   current=i
   controls.forEach((n,j)=>{n.classList.toggle('active',j===i);$('a',n).setAttribute('aria-current',j===i?'location':'false')})
   const nav=$('nav'),box=controls[i].getBoundingClientRect()
   if(nav.clientHeight&&(box.top<cutoff-40||box.bottom>innerHeight-10))nav.scrollTop+=box.top-innerHeight/2
   $('#outline').replaceChildren(...$$('.subs a',controls[i].parentElement).map(a=>a.cloneNode(true)))
   $('.rail').scrollTop=0
   active=''
 }
 const here=$$('section',chapters[i]).findLast(s=>s.getBoundingClientRect().top<=cutoff)||$('section',chapters[i])
 if(active!==here.id){
  active=here.id
  $$('.subs a,#outline a').forEach(a=>a.classList.toggle('here',a.hash==='#'+active))
  const rail=$('.rail'),currentLink=$('#outline .here')
  if(rail.clientHeight&&currentLink){
    const link=currentLink.getBoundingClientRect(),bounds=rail.getBoundingClientRect()
    if(link.bottom>bounds.bottom-24||link.top<bounds.top+12)rail.scrollTop+=link.top-bounds.top-rail.clientHeight/2
  }
 }
 const pct=Math.min(100,Math.max(0,100*scrollY/Math.max(1,root.scrollHeight-innerHeight)))
 $('#percent').textContent=(atEnd?100:Math.floor(pct))+'%'
 $('#progress').style.width=$('.reading i').style.width=pct+'%'
 $('.back').hidden=scrollY<500
}
function remember(){
 if(scrollY<100)save('pos','')
 else save('pos',JSON.stringify({id:active,hash:location.hash,offset:Math.round(document.getElementById(active)?.getBoundingClientRect().top||0),
  expanded:$$('.sample.long:not(.folded)').map(x=>x.id),folded:$$('.sample.folded:not(.long)').map(x=>x.id)}))
}
function schedule(){
 if(!frame)frame=requestAnimationFrame(()=>{frame=0;update()})
 clearTimeout(timer);timer=setTimeout(remember,300)
}
addEventListener('scroll',schedule,{passive:true})
addEventListener('resize',()=>{if(innerWidth>900)menu(false);schedule()})
addEventListener('pagehide',remember)
function counter(){for(let box of $$('.checks'))$('small',box).textContent=$$('input:checked',box).length+' / '+$$('input',box).length}
checks.forEach(cb=>{cb.checked=get(cb.id)==='1';cb.onchange=()=>{save(cb.id,cb.checked?'1':'0');counter()}})
counter()
// 用整数分母表达允许的错误比例，避免在目标边界将 1,000 次误算为 999 次。
const budget=$('#budget')
function calculate(){
 const vol=$('#volume'),fail=$('#failures')
 const n=vol.valueAsNumber,b=fail.valueAsNumber,scale=Number($('#target').value)
 let msg='',used=0,level='ok'
 const format=x=>x.toLocaleString('zh-CN')
 if(![n,b].every(Number.isSafeInteger)||n<0||n>1e12||b<0||b>n){
   msg='请输入非负整数。总数最多为一万亿，失败数不能高于总数。';level='bad'
 }else if(n===0){
   msg='没有样本，无法判断达标情况。请检查上报链路和实际流量。';level='empty'
 }else{
   const allowed=Math.floor(n/scale),rem=allowed-b
   used=100*b*scale/n
   const actual=(n-b)*100/n,round=actual.toFixed(4),goal=100-100/scale
   const near=Number(round)===goal && b*scale!==n
   $('#actual').textContent=near?(b*scale>n?'＜':'＞')+goal+'%':(Number(round)===100&&b>0?'＜100%':Number(round)===0&&n>b?'＜0.0001%':round+'%')
   $('#allowed').textContent=format(allowed)
   $('#remain').textContent=rem<0?'超出 '+format(-rem):format(rem)
   const pct=used.toLocaleString('zh-CN',{maximumFractionDigits:2})
   const rounded=pct==='100'&&b*scale!==n?(b*scale>n?'＞100':'＜100'):pct==='0'&&b>0?'＜0.01':pct
   msg='已用预算 '+rounded+'%。按未舍入的失败比例判断。'
   if(rem<0){level='bad';msg+='可用性低于目标。暂停高风险发布，先定位并修复主要失败来源。'}
   else if(rem===0){level='near';msg+='仍达标，但当前请求量已不能再容纳一次失败。复核近期趋势，收紧变更。'}
   else msg+='当前达标。仍需观察近期错误率、延迟和交易正确性。'
 }
 if(!n||!Number.isSafeInteger(n)||n>1e12||n<0||!Number.isSafeInteger(b)||b>n||b<0)
   for(const sel of ['#actual','#allowed','#remain'])$(sel).textContent='—'
 budget.dataset.level=level;$('.meter i',budget).style.width=Math.min(100,used)+'%'
 $('#advice').textContent=msg
}
budget.addEventListener('input',calculate)
budget.addEventListener('click',e=>{
 const b=e.target.closest('[data-budget]')
 if(!b)return
 $('#volume').value='1000000';$('#failures').value=b.dataset.budget;$('#target').value='1000';calculate()
})
calculate()
function showOrderAccess(){
 const user=$('#secUser').value,order=$('#secOrder').value
 const [status,why]=user==='guest'||user==='expired'?[401,'身份无效。先校验访问令牌，尚未查询订单。']:
   order==='invalid'?[400,'编号无法解析为 UUID。订单查询尚未执行。']:
   user!==order?[404,'订单不存在。当前身份范围内没有匹配记录，不透露它是否属于其他人。']:
   [200,'订单号和当前账号同时匹配。只返回六个详情字段，并设置 no-store。']
 const panel=$('#authlab output')
 panel.dataset.result=status===200?'ok':'deny'
 $('strong',panel).textContent=status
 $('span',panel).textContent=why
}
$('#authlab').addEventListener('change',showOrderAccess)
showOrderAccess()
function showEventReview(){
 const qty=$('#eventQty').value==='fixed'?1:2
 const deep=$('#eventTest').value==='payload'
 const [label,detail]=qty!==2
   ?deep?['已拦截','断言失败。预期 2 件，事件只写了 1 件。把事件数量改为按订单写入，再做复验。']
        :['漏检','测试通过，但事件只写了 1 件。切换断言，检查事件内容。']
   :deep?['通过','本例中，事件条数和购买内容都正确。再切回固定写入 1 件，确认错误能被拦截。']
        :['覆盖不足','当前数量正确，但测试只数事件。即使把数量改成 1 件，测试也会通过。']
 $('#payloadQty').textContent=qty+' 件'
 const panel=$('#reviewlab output')
 panel.dataset.result=qty===2&&deep?'ok':'deny'
 $('strong',panel).textContent=label
 $('span',panel).textContent=detail
}
$('#reviewlab').addEventListener('change',showEventReview)
showEventReview()
const perfMap=$('#perf-map'),group=$('#perf-group')
function refreshPerf(){
 const key=perfMap.dataset.view,btn=$('[data-show="'+key+'"]',perfMap)
 for(const b of $$('[data-show]',perfMap))b.setAttribute('aria-pressed',String(b===btn))
 for(const row of $$('[data-area]',perfMap))row.hidden=group.value!=='all'&&group.value!==row.dataset.area
 $('#perf-unit').textContent=btn.textContent+(key==='rate'?' · 次/秒，越高越好':' · 毫秒，越低越好')
 schedule()
}
perfMap.addEventListener('click',e=>{
 const b=e.target.closest('[data-show]')
 if(b){perfMap.dataset.view=b.dataset.show;refreshPerf()}
})
group.addEventListener('change',refreshPerf)
for(const detail of $$('.perf-detail'))detail.addEventListener('toggle',schedule)
addEventListener('beforeprint',()=>{
 for(const box of $$('.perf-detail:not([open])')){box.dataset.print='1';box.open=true}
})
addEventListener('afterprint',()=>{
 for(const box of $$('.perf-detail[data-print]')){box.open=false;delete box.dataset.print}
})
const clean=s=>s.replace(/\s+/g,' ').trim()
const records=sections.map(s=>{
 const a=s.closest('article')
 const heading=clean($('h2',a).firstChild.textContent+'  '+$('h2',a).lastChild.textContent+'  /  '+title(s))
 const text=clean((s===$('section',a)?$('.lead',a).textContent+' ':'')+s.textContent)
 const samples=$$('.sample',s).map(n=>{
   const file=clean($('.bar b',n).textContent)
   const text=clean(file+' '+$('pre code',n).textContent)
   return {id:n.id,file:file.toLowerCase(),text,lower:text.toLowerCase()}
 })
 return {id:s.id,heading,topic:title(s).toLowerCase(),text,all:(heading+' '+text).toLowerCase(),samples}
})
records.push({id:'refs',heading:'官方参考资料',text:$('#refs').textContent,all:$('#refs').textContent.toLowerCase()})
function mark(str,key){
 const frag=document.createDocumentFragment(),i=str.toLowerCase().indexOf(key)
 if(!key||i<0){frag.append(str);return frag}
 const m=document.createElement('mark')
 m.textContent=str.slice(i,i+key.length)
 frag.append(str.slice(0,i),m,str.slice(i+key.length));return frag
}
function search(){
 const keys=clean(q.value.toLowerCase()).split(' ').filter(Boolean),key=keys[0]||''
 const fileHit=s=>keys.some(k=>s.file===k||s.file.endsWith('/'+k))
 const rank=r=>r.samples?.some(fileHit)?3:keys.every(k=>r.topic?.includes(k))?2:Number(r.heading.toLowerCase().includes(key))
 const found=key?records.filter(r=>keys.every(k=>r.all.includes(k))).sort((a,b)=>rank(b)-rank(a)):records.filter(r=>['s3-1','s4-1','s8-2','s11-3','s13-3','s15-4','s16-4','s16-7','s17-1','s17-2','s17-3','s17-4','s17-5','s17-6','s18-2','s18-4','s18-5','s19-3','s19-4','s19-8'].includes(r.id))
 const meta=document.createElement('small')
 meta.textContent=key?(found.length?'找到 '+found.length+' 个相关小节':'没有匹配的小节，请尝试更短的词。'):'常用章节'
 matches.replaceChildren(meta)
 for(const {heading,text,id,samples=[]} of found){
   const headingLower=heading.toLowerCase()
   const terms=keys.filter(k=>!headingLower.includes(k))
   const candidates=terms.length?samples.filter(s=>terms.every(k=>s.lower.includes(k))):[]
   const codeMatch=candidates.find(fileHit)??candidates[0]
   const snippet=codeMatch?.text??text,term=terms[0]||key
   const p=Math.max(0,snippet.toLowerCase().indexOf(term)-32)
   const a=document.createElement('a'),sub=document.createElement('small')
   a.href='#'+(codeMatch?.id??id)
   sub.append(mark((p?'…':'')+snippet.slice(p,p+105)+(snippet.length>p+105?'…':''),term))
   a.append(mark(heading,key),sub);matches.append(a)
 }
 matches.scrollTop=0
}
q.oninput=search
q.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('a',matches)?.click();if(e.key==='ArrowDown'){e.preventDefault();$('a',matches)?.focus()}}
function find(){if($('dialog[open]'))return;menu(false);search();lookup.showModal();q.focus();q.select()}
function download(){
 const bytes=Uint8Array.from(atob($('#bundle').textContent.trim()),c=>c.charCodeAt(0))
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/zip'}))
 const a=document.createElement('a')
 a.href=url;a.download='shop-api.zip';document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
async function copy(btn){
 const code=$('code',btn.closest('.sample'))
 let ok=false
 try{await navigator.clipboard.writeText(code.textContent);ok=true}catch{
 const tmp=document.createElement('textarea')
 tmp.value=code.textContent;tmp.style.cssText='position:fixed;left:-999px;top:0'
 document.body.append(tmp);tmp.select()
 try{ok=document.execCommand('copy')}catch{}
 tmp.remove()
 }
 if(!ok){
 const range=document.createRange();range.selectNodeContents(code);getSelection().removeAllRanges();getSelection().addRange(range);say('代码已选中，请使用系统复制快捷键。')
 }else{
 $('span',btn).textContent='已复制';setTimeout(()=>$('span',btn).textContent='复制',1700)
 }
}
function sizeDiagram(drawing){
 drawing.style.width=(scale*100)+'%'
 drawing.style.minWidth=(scale*Number(drawing.dataset.baseMin))+'px'
 drawing.style.marginInline='auto'
}
function enlarge(fig){
 const clone=$('.drawing',fig).cloneNode(true)
 const marker=$('marker',clone)
 for(const p of $$('[marker-end]',clone))p.setAttribute('marker-end','url(#zoomArrow)')
 marker.id='zoomArrow'
 $('#art').replaceChildren(clone);scale=1
 $('.dbar strong',zoom).textContent=$('title',clone).textContent
 zoom.showModal()
 const art=$('#art')
 const usable=art.clientWidth-2*parseFloat(getComputedStyle(art).paddingLeft)
 const baseMin=parseFloat(getComputedStyle(clone).minWidth)||0
 clone.dataset.baseMin=String(baseMin)
 const view=clone.viewBox.baseVal
 scale=Math.max(.5,Math.min(1,Math.max(baseMin,(innerHeight*.72-40)*view.width/view.height)/Math.max(usable,baseMin)))
 sizeDiagram(clone)
 art.scrollTop=art.scrollLeft=0
}
let sold=0
function simulate(op){
 const o=$('.sim output')
 if(op==='reset'){sold=0;o.textContent='点击「新键下单」，购买 1 件商品。'}
 if(op==='new'){
   if(sold<3){sold++;o.textContent='201 · K'+sold+' 成交，返回订单 A'+sold+'。库存扣 1，写入一条创建事件。'}
   else o.textContent='409 · K4 库存不足，事务回滚。未产生新订单和事件。'
 }
 if(op==='replay')o.textContent='201 · 重试上一次成功的 K'+sold+'，仍返回 A'+sold+'。库存不变。'
 if(op==='alter')o.textContent='409 · K'+sold+' 已用于购买 1 件，数量不一致。原订单不变。'
 $('#left').textContent=3-sold;$('#count').textContent=$('#events').textContent=sold
 $('[data-op=replay]').disabled=$('[data-op=alter]').disabled=!sold
}
document.addEventListener('click',e=>{
 const t=e.target,b=t.closest('[data-op]'),op=b?.dataset.op
 if(t.matches('dialog')){const r=t.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)t.close()}
 const link=t.closest('a[href^="#"]')
 if(link){menu(false);t.closest('dialog')?.close();reveal(link.hash)}
 if(t.closest('.graph')||op==='zoom')enlarge(t.closest('figure'))
 if(t.id==='shade')menu(false)
 if(op==='menu')menu(!document.body.classList.contains('open'))
 if(op==='dismiss')t.closest('dialog').close()
 if(op==='toggle'){setEntry(b.closest('.entry'),b.getAttribute('aria-expanded')!=='true');navLabel()}
 if(op==='all'){
  const state=!!$('.subs[hidden]')
  $$('.entry').forEach(el=>setEntry(el,state))
  navLabel()
 }
 if(op==='theme'){root.classList.toggle('dark');save('theme',root.classList.contains('dark')?'dark':'light')}
 if(op==='get')download()
 if(op==='print'){menu(false);print()}
 if(op==='figlist'){menu(false);$('#index').showModal()}
 if(op==='search')find()
 if(op==='copy')copy(b)
 if(op==='fold'){
  const box=b.closest('.sample')
  fold(box,!box.classList.contains('folded'))
 }
 if(op==='larger'||op==='smaller'){
   scale=Math.min(3,Math.max(.5,scale+(op==='larger'?.25:-.25)))
   sizeDiagram($('.drawing',zoom))
 }
 if(['new','replay','alter','reset'].includes(op))simulate(op)
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&document.body.classList.contains('open')){menu(false);$('.mob').focus({preventScroll:true})}
 if(((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')||(e.key==='/'&&!e.target.matches('input'))){e.preventDefault();find()}
})
function reveal(hash){
 const el=document.getElementById(hash.slice(1))
 const box=el?.closest('.sample.folded')
 if(box)fold(box,false)
}
addEventListener('hashchange',()=>reveal(location.hash))
reveal(location.hash)
update()
addEventListener('load',()=>{
 const type=performance.getEntriesByType('navigation')[0]?.type
 if(type==='back_forward')return
 let saved
 try{saved=JSON.parse(get('pos')||'null')}catch{return}
 if(location.hash && (type!=='reload'||saved?.hash!==location.hash))return
 const spot=saved&&document.getElementById(saved.id)
 if(spot&&Number.isFinite(saved.offset)){
   for(const key of ['expanded','folded']){
     if(Array.isArray(saved[key]))for(const id of saved[key]){
       const box=document.getElementById(id)
       if(box?.matches('.sample'))fold(box,key==='folded')
     }
   }
   scrollTo({top:scrollY+spot.getBoundingClientRect().top-saved.offset,behavior:'instant'})
 }
 update()
})
})()
