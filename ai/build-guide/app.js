'use strict';
const $=s=>document.querySelector(s),all=(s,root=document)=>Array.from(root.querySelectorAll(s));
const root=document.documentElement, nav=$('nav');
const icons=(name)=>'<svg class="ic" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
let timer;
function toast(s){
 const out=$('#toast');out.textContent=s;out.hidden=false;clearTimeout(timer);timer=setTimeout(()=>out.hidden=true,1800);
}
function theme(mode,save=true){
 root.dataset.mode=mode;
 const night=mode==='night',btn=$('#theme');
 btn.innerHTML=icons(night?'sun':'moon');btn.title=night?'切换浅色':'切换深色';
 btn.setAttribute('aria-label',btn.title);
 if(save)try{localStorage.setItem('fde.theme',mode)}catch{}
}
let init='day';try{init=localStorage.getItem('fde.theme')||init}catch{}
theme(init,false);
$('#theme').onclick=()=>theme(root.dataset.mode==='night'?'day':'night');
$('#print').onclick=()=>window.print();
let printState;
window.addEventListener('beforeprint',()=>{
 if(printState)return;
 printState={mode:root.dataset.mode,closed:all('details:not([open])')};
 theme('day',false);printState.closed.forEach(e=>e.open=true);
});
window.addEventListener('afterprint',()=>{
 if(!printState)return;
 theme(printState.mode,false);printState.closed.forEach(e=>e.open=false);printState=null;
});
function sidebar(open){
 document.body.classList.toggle('expanded',open);
 $('#menu').setAttribute('aria-expanded',String(open));
 if(open)$('aside .searchbtn').focus({preventScroll:true});
}
$('#menu').onclick=()=>sidebar(true);$('#shade').onclick=()=>sidebar(false);
$('aside').addEventListener('click',e=>{if(e.target.closest('a'))sidebar(false)});
function expand(btn,opened){
 if(!btn)return;
 btn.setAttribute('aria-expanded',String(opened));document.getElementById(btn.getAttribute('aria-controls')).hidden=!opened;
 $('#expand').textContent=nav.querySelector('button[aria-expanded=false]')?'展开全部':'全部收起'
}
all('nav button').forEach(btn=>btn.onclick=()=>expand(btn,btn.getAttribute('aria-expanded')==='false'));
$('#expand').onclick=()=>{const open=!!nav.querySelector('button[aria-expanded=false]');all('nav button').forEach(b=>expand(b,open))};
const heads=all('main #start,main section[id],main h3[id]'), anchors=new Map(all('nav a').map(a=>[a.hash.slice(1),a]));
let oldChapter,oldId,busy=false;
function tick(){
 busy=false;
 const max=Math.max(1,root.scrollHeight-innerHeight);
 const ratio=Math.max(0,Math.min(100,scrollY/max*100));
 $('#pct').textContent=Math.round(ratio)+'%';$('#progress').style.width=ratio+'%';$('#back').hidden=scrollY<480;
 let lo=0,hi=heads.length;
 while(lo+1<hi){
  const mid=(lo+hi)>>1;
  if(heads[mid].getBoundingClientRect().top<=110)lo=mid;else hi=mid
 }
 let active=heads[lo];
 if(max-scrollY<3)active=heads.at(-1);
 if(active.id===oldId){window.fdeProgress?.();return}
 oldId=active.id;
 const chapter=active.closest('section')?.id||'start', link=anchors.get(chapter);
 if(!link)return;
 if(oldChapter!==chapter){
   oldChapter=chapter;
   all('.nrow.active').forEach(e=>e.classList.remove('active'));
   link.parentElement.classList.add('active');
   $('#crumb').textContent=link.querySelector('.ntitle').textContent;
   if($('#expand').textContent!=='全部收起'){
     all('nav button').forEach(b=>expand(b,false));expand(link.nextElementSibling,true)
   }
 }
 all('nav a.here').forEach(e=>{e.classList.remove('here');e.removeAttribute('aria-current')});
 const a=anchors.get(oldId)||link;
 a.classList.add('here');a.setAttribute('aria-current','location');
 const pos=a.getBoundingClientRect(), nr=nav.getBoundingClientRect();
 if(pos.height&&(pos.top<nr.top||pos.bottom>nr.bottom))nav.scrollTop+=pos.top-nr.top-70
 window.fdeSection?.(oldChapter,oldId);
}
function later(){if(!busy){requestAnimationFrame(tick);busy=true}}
window.addEventListener('scroll',later,{passive:true});window.addEventListener('resize',later);
new ResizeObserver(later).observe($('main'));
tick();
all('[data-dept]').forEach(btn=>btn.onclick=()=>{
 all('[data-dept]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
 const fin=btn.dataset.dept==='fin';
 $('#demoans span').textContent=fin?'差旅报销需要发票、行程单和审批单。':'未找到有权访问的相关资料，请补充关键词或申请人工协助。';
 $('#demoans small').textContent=fin?'《差旅报销办法》v1 · 片段 1':'无可用引用';
 resetIndex();
});
function compute(){
 const ins=all('.planner input');
 if(ins.some(e=>!e.value||!e.validity.valid)){$('#result').textContent='请按各字段范围填写非负数字，比例为 0 到 100。';return}
 let [n,p,m,h,ops]=ins.map(e=>e.valueAsNumber);
 const v=n*p/100*m/60*h,cost=5200+n*.016,net=v-cost-ops;
 const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2});
 $('#result').textContent='月技术费 '+fmt(cost)+' 元　·　月净收益 '+fmt(net)+' 元　·　'+(net>0?'回收期约 '+Math.max(.1,374000/net).toFixed(1)+' 个月':'当前假设下无法回收投入')+'　·　首年 ROI '+((12*net-374000)/3740).toFixed(1)+'%';
}
$('.planner').addEventListener('input',compute);
$('#restore').onclick=()=>{all('.planner input').forEach(e=>e.value=e.defaultValue);compute()};compute();
async function copyText(text,el){
 try{await navigator.clipboard.writeText(text);return true}
 catch{
  const ta=document.createElement('textarea');ta.value=text;ta.style.cssText='position:fixed;left:-9999px;top:0';document.body.append(ta);ta.select();
  let ok=false;try{ok=document.execCommand('copy')}catch{}ta.remove();
  if(!ok){const r=document.createRange();r.selectNodeContents(el);const sel=getSelection();sel.removeAllRanges();sel.addRange(r)}
  return ok
 }
}
all('.copy').forEach(btn=>btn.onclick=async()=>{
 const node=btn.closest('.snippet').querySelector('pre code');
 if(await copyText(node.textContent,node)){
  toast('已复制到剪贴板');btn.querySelector('span').textContent='已复制';setTimeout(()=>btn.querySelector('span').textContent='复制',1600)
 }else toast('内容已选中，请按 Ctrl+C 复制')
});
const zoom=$('#zoom'),plane=$('#plane');let scale=1;
function setZoom(value){
 scale=Math.max(.35,Math.min(value,3.2));
 plane.firstElementChild.style.width=(940*scale)+'px';
 $('#fit').textContent=Math.round(scale*100)+'% · 适应';
}
function fit(){setZoom(Math.min((plane.clientWidth-34)/940,(innerHeight*.75-35)/plane.firstElementChild.viewBox.baseVal.height))}
$('#fit').onclick=fit;$('#zin').onclick=()=>setZoom(scale*1.22);$('#zout').onclick=()=>setZoom(scale/1.22);
all('.magnify').forEach(btn=>{
 btn.insertAdjacentHTML('afterbegin',icons('zoom'));
 btn.onclick=()=>{
  const f=btn.closest('figure'),svg=f.querySelector('svg.flow').cloneNode(true);
  const mark=svg.querySelector('marker');
  if(mark){const id=mark.id;mark.id+='-zoom';
  all('path',svg).forEach(p=>['marker-start','marker-end'].forEach(k=>{if(p.hasAttribute(k))p.setAttribute(k,'url(#'+mark.id+')')}))}
  plane.replaceChildren(svg);$('#zcaption').textContent=f.querySelector('b').textContent;
  zoom.showModal();setZoom(Math.min(1.18,Math.max(1,(plane.clientWidth-34)/940)));plane.scrollTo(0,0)
 }
});
zoom.addEventListener('close',()=>plane.replaceChildren());
all('dialog').forEach(d=>{
 d.querySelector('.close').onclick=()=>d.close();
 d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}})
});
const search=$('#search'),q=$('#q'),list=$('#list');
let index=[],walkerTask=null,indexComplete=false,scheduled=false;
function* indexDocument(){
 const walker=document.createTreeWalker($('main'),NodeFilter.SHOW_TEXT);
 let node,prev,heading='导读',batch=0;
 while(node=walker.nextNode()){
  if(++batch===450){batch=0;yield}
  const el=node.parentElement;
  if((!node.textContent.trim()&&!el.closest('pre'))||el.closest('button, .codebar, .coverart, output, select, #taskstats, #ctable, #rcount, #nohits'))continue;
  const item=el.closest('h1,h2,h3,h4,p,li,td,th,dd,dt,summary,pre,figcaption,figure,.note,.warn,.card')||el.closest('div')||el;
  if(item.matches('h1,h2,h3'))heading=item.textContent;
  if(!prev||prev.item!==item){if(prev)prev.key=prev.txt.toLowerCase();prev={item,heading,txt:'',nodes:[]};index.push(prev)}
  prev.nodes.push([node,prev.txt.length]);prev.txt+=node.data
 }
 if(prev)prev.key=prev.txt.toLowerCase();
}
// Build the text index once in short idle slices. A query can finish it synchronously.
function advanceIndex(){
 if(indexComplete)return;
 walkerTask ||= indexDocument();
 if(walkerTask.next().done){walkerTask=null;indexComplete=true}
}
function idleIndex(){
 if(scheduled||indexComplete||document.hidden)return;
 scheduled=true;
 const frame=()=>{scheduled=false;advanceIndex();idleIndex()};
 if('requestIdleCallback' in window)requestIdleCallback(frame,{timeout:400});
 else setTimeout(frame,28)
}
function resetIndex(){index=[];indexComplete=false;walkerTask=null;idleIndex()}
setTimeout(idleIndex,1300);
document.addEventListener('visibilitychange',idleIndex);
function jump(row,n,term){
 search.close();
 const el=row.item;
 if(el.closest('.repo')?.hidden)$('#resetrepos').click();
 for(let det=el.closest('details');det;det=det.parentElement?.closest('details'))det.open=true;
 const last=row.nodes.filter(([node,start])=>start<=n).at(-1);
 let r;
 if(last){
  r=new Range();r.setStart(last[0],n-last[1]);
  const end=row.nodes.filter(([node,start])=>start<n+term.length).at(-1);
  r.setEnd(end[0],Math.min(end[0].length,n+term.length-end[1]));
  if(window.Highlight && CSS.highlights){CSS.highlights.set('match',new Highlight(r));setTimeout(()=>CSS.highlights.delete('match'),4500)}
 }
 el.scrollIntoView({block:'center',inline:'nearest'});
 if(r){
  const pre=el.closest('pre'),area=pre||el.closest('.tablewrap');
  if(pre){pre.scrollTop+=r.getBoundingClientRect().top-pre.getBoundingClientRect().top-pre.clientHeight/2}
  if(area)area.scrollLeft+=r.getBoundingClientRect().x-area.getBoundingClientRect().x-area.clientWidth/2;
  const rr=r.getBoundingClientRect();if(rr.top<85||rr.bottom>innerHeight)window.scrollBy(0,rr.top-innerHeight/2)
 }
 later()
}
function results(){
 list.replaceChildren();let term=q.value.trim().toLowerCase(),hits=0;
 if(window.fdeCommands && (!term || term.startsWith('>'))){window.fdeCommands(term);return}
 if(!term){$('#found').textContent='输入关键词，检索正文、图表、模板与源码。按 Enter 跳到首个结果。';return}
 while(!indexComplete)advanceIndex();
 for(const row of index){
  const n=row.key.indexOf(term);if(n<0)continue;
  hits++;if(hits>120)continue;
  const b=document.createElement('button'),title=document.createElement('b'),mark=document.createElement('mark');
  title.textContent=row.heading;mark.textContent=row.txt.slice(n,n+term.length);
  b.append(title,(n>32?'…':'')+row.txt.slice(Math.max(0,n-32),n),mark,row.txt.slice(n+term.length,n+term.length+56)+(row.txt.length>n+term.length+56?'…':''));
  b.onclick=()=>jump(row,n,term);list.append(b)
 }
 $('#found').textContent=hits?'找到 '+hits+' 处匹配段落'+(hits>120?'，显示前 120 处。可缩小范围。':''):'没有找到，试试“审批”“召回”或“部署”。';
 list.scrollTop=0
}
q.oninput=results;
function openSearch(){sidebar(false);search.showModal();q.focus();q.select();idleIndex();results()}
all('[data-search]').forEach(e=>e.onclick=openSearch);
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]:not(#search)')){e.preventDefault();if(!search.open)openSearch();else q.select()}
 if(e.key==='Escape'&&!search.open&&!zoom.open)sidebar(false);
 if(search.open&&!e.isComposing){
 if(e.key==='Escape'){e.preventDefault();search.close();return}
 if(e.target===q &&e.key==='Enter'){e.preventDefault();list.querySelector('button')?.click()}
 if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const choices=[q,...all('button',list)],i=choices.indexOf(e.target);choices[(i+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length].focus()}
 }
});
