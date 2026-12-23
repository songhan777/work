'use strict';
(()=>{
const $=(s,p=document)=>p.querySelector(s),all=(s,p=document)=>Array.from(p.querySelectorAll(s)),by=id=>document.getElementById(id);
const unavailable=()=>{by('saveNotice').hidden=false};
const save=(k,v)=>{try{localStorage.setItem('ccguide1.'+k,JSON.stringify(v))}catch{unavailable()}};
const get=(k,def)=>{try{return JSON.parse(localStorage.getItem('ccguide1.'+k))??def}catch{unavailable();return def}};
const root=document.documentElement,chapters=all('article.chapter'),links=all('.navitem'),red=matchMedia('(prefers-reduced-motion: reduce)'),finder=by('finder'),viewer=by('viewer'),canvas=by('canvas');
const label=c=>links[chapters.indexOf(c)].textContent.trim(), sidebar=by('sidebar'),menu=by('menubtn');
let current=null,points=[],lastPoint,toastTimer,readPos=get('position',null),printState=null,frame=0;
const stored=get('chapters',{}),progress=Object.fromEntries(chapters.slice(1).map(c=>[c.id,Math.min(1,Math.max(0,Number(stored[c.id])||0))]));
root.dataset.theme=get('theme','light')==='dark'?'dark':'light';
by('theme').onclick=()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';save('theme',root.dataset.theme)};
function toast(t){by('toast').textContent=t;by('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>by('toast').classList.remove('show'),2100)}
function focusTarget(el){
 if(!el.matches('summary,button,a,input,select'))el.tabIndex=-1;
 el.focus({preventScroll:true})
}
function draw(on){
 if(document.body.classList.contains('draw')===on)return;
 document.body.classList.toggle('draw',on);by('shade').hidden=!on;
 menu.setAttribute('aria-expanded',String(on));menu.setAttribute('aria-label',on?'关闭导航':'打开导航');
 by('main').inert=on;
 if(on){const a=$('.navitem[aria-current]',sidebar)||links[0];const d=a.closest('details');if(d)d.open=true;focusTarget(a);a.scrollIntoView({block:'nearest'})}
 else if(innerWidth<=960)focusTarget(menu)
}
menu.onclick=()=>draw(!document.body.classList.contains('draw'));by('shade').onclick=()=>draw(false);
function setResume(){
 const el=typeof readPos==='string'&&by(readPos),c=el&&el.closest('article');
 if(!c||c===chapters[0])return;
 const a=by('resume');a.hidden=false;a.href='#'+el.id;a.textContent='继续阅读 · '+(el.dataset.label||label(c));a.title=a.textContent
}
setResume();
const search=[];
chapters.forEach((c,j)=>{
 const nav=$('.toc nav',c),sections=all('[data-label]',c);
 // 只索引当前层，搜索结果直接定位到有匹配内容的最小条目。
 const index=(el,t)=>{
  const copy=el.cloneNode(true);
  all('[data-label],.pages,.phasebody,.printindex,.rpaths,.toc,.actions,button',copy).forEach(x=>x.remove());
  const txt=copy.textContent.replace(/\s+/g,' ').trim();
  search.push({id:el.id,c:label(c),t,txt})
 };
 index(c,label(c));
 let picker;
 if(nav){
  picker=document.createElement('select');picker.className='toc-select';picker.setAttribute('aria-label','跳转到本章小节');
  picker.add(new Option('本章目录',''));$('.chintro',c).append(picker);
  picker.onchange=()=>{if(picker.value){navigate(picker.value);picker.value=''}}
 }
 sections.forEach(el=>{
  const a=document.createElement('a');a.href='#'+el.id;a.textContent=el.dataset.label;nav.append(a);
  picker.add(new Option(a.textContent,el.id));index(el,a.textContent)
 });
 const list=all('.entry',c),ex=$('.expandall',c);
 if(ex){
  function status(){$('span',ex).textContent=list.every(d=>d.open)?'收起全部':'展开全部'}
  ex.onclick=()=>{const open=list.some(d=>!d.open);list.forEach(d=>d.open=open);status()};
  list.forEach(d=>d.addEventListener('toggle',()=>{status();queueProgress()}))
 }
});
function mark(a,on){if(on)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')}
function queueProgress(){if(!frame)frame=requestAnimationFrame(update)}
function update(){
 frame=0;if(!current||printState)return;
 const h=root.scrollHeight-innerHeight,pos=h<=0?1:Math.min(1,Math.max(0,scrollY/h));
 by('back').hidden=scrollY<420;
 const j=chapters.indexOf(current);
 let entry=points.filter(p=>p.getBoundingClientRect().top<$('header').offsetHeight+75).at(-1);
 if(pos>=.999&&scrollY>0)entry=points.at(-1);
 if(entry!==lastPoint){
   const nav=$('.toc nav',current);
   if(nav)all('a',nav).forEach(a=>{
    const on=a.hash==='#'+entry?.id;mark(a,on);
    if(on){const box=a.getBoundingClientRect(),port=nav.getBoundingClientRect();if(box.bottom>port.bottom||box.top<port.top)nav.scrollTop+=box.top-port.top-40}
   });
   lastPoint=entry
 }
 if(j>0){
  const id=(entry||current).id;
  if(readPos!==id){readPos=id;save('position',readPos);setResume()}
  const value=Math.floor(pos*1000)/1000;
  if(value>progress[current.id]){progress[current.id]=value;save('chapters',progress)}
 }
 const total=Object.values(progress).reduce((a,b)=>a+b,0);
 const pct=Math.floor(total*100/(chapters.length-1));
 by('pct').textContent=pct+'%';$('.rail i').style.width=pct+'%';
 $('.bottom i').style.width=(h<=0?0:pos*100)+'%'
}
function capture(){
 if(!current)return null;
 const item=points.filter(p=>p.getBoundingClientRect().top<innerHeight*.25).at(-1)||current;
 return {chapter:current.id,y:scrollY,width:innerWidth,anchor:item.id,offset:item.getBoundingClientRect().top,open:all('details.entry[open]',current).map(d=>d.id)}
}
function go(id,animate=true,state=null,focus=false){
 let el=by(id),c=el?.closest('.chapter');
 if(!c){c=chapters[0];el=c}
 draw(false);
 const changed=current!==c;
 if(changed){
  chapters.forEach((x,k)=>{x.classList.toggle('active',x===c);mark(links[k],x===c);if(x===c&&links[k].parentElement.tagName==='DETAILS')links[k].parentElement.open=true});
  current=c;points=all('[data-label]',c);lastPoint=null;
  document.title=label(c)+' · 企业级网络安全专家生产环境工作流程与技术架构全景指南'
 }
 const restore=state?.chapter===c.id&&Array.isArray(state.open);
 if(restore)all('details.entry',c).forEach(d=>d.open=state.open.includes(d.id));
 else if(el.matches('details'))el.open=true;
 let top=el===c?0:Math.max(0,el.getBoundingClientRect().top+scrollY-$('header').offsetHeight-15);
 if(restore){
  const saved=by(state.anchor);
  top=state.width===innerWidth||!saved?state.y:saved.getBoundingClientRect().top+scrollY-state.offset
 }
 if(focus)focusTarget(el.matches('details')?$('summary',el):el);
 window.scrollTo({top,behavior:animate&&!red.matches&&!changed?'smooth':'instant'});queueProgress()
}
function navigate(id){
 if(id==='main'){draw(false);focusTarget(current);window.scrollTo({top:0,behavior:'instant'});return}
 if(!by(id))return;
 if(location.hash!=='#'+id){
  history.replaceState(capture(),'',location.href);
  history.pushState(null,'','#'+id)
 }
 go(id,true,null,true);
}
history.scrollRestoration='manual';
let lastNav=null;
function traverse(){
 const tag=location.href;if(lastNav===tag)return;lastNav=tag;
 const dest=location.hash.slice(1),state=history.state;
 go(dest,false,state);
 requestAnimationFrame(()=>{if(location.href===tag)go(dest,false,state);lastNav=null})
}
window.addEventListener('popstate',traverse);window.addEventListener('hashchange',traverse);
window.addEventListener('pagehide',()=>{try{sessionStorage.setItem('ccguide.tab',JSON.stringify({url:location.href,view:capture()}))}catch{}});
window.addEventListener('scroll',queueProgress,{passive:true});window.addEventListener('resize',()=>{if(innerWidth>960)draw(false);queueProgress()});
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 e.preventDefault();if(finder.open){
  finder.close();
  const target=by(a.hash.slice(1));
  if(target)all('.table input',target).forEach(inp=>{if(inp.value){inp.value='';inp.oninput()}});
 }
 navigate(a.hash.slice(1));
});
by('back').onclick=()=>navigate(current.id);
all('[data-phase]').forEach((b,i)=>b.onclick=()=>{
 all('[data-phase]').forEach((x,j)=>x.setAttribute('aria-pressed',String(i===j)));all('.phasebody').forEach((x,j)=>x.hidden=i!==j);queueProgress()
});
all('.tasks').forEach(t=>{
 const cb=all('input',t);
 const count=()=>{$('small',t).textContent=cb.filter(i=>i.checked).length+' / '+cb.length};
 cb.forEach(i=>{i.checked=get(i.id,false);i.onchange=()=>{save(i.id,i.checked);count()}});count()
});
all('.table').forEach(box=>{
 const body=$('tbody',box),inp=$('input',box),rows=all('tr',body),buttons=all('th button',box);
 inp.oninput=()=>{const val=inp.value.trim().toLowerCase();rows.forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(val));$('p',box).hidden=rows.some(r=>!r.hidden);queueProgress()};
 buttons.forEach((btn,j)=>btn.onclick=()=>{
  const asc=btn.parentNode.getAttribute('aria-sort')!=='ascending';
  buttons.forEach(b=>{b.parentNode.removeAttribute('aria-sort');$('span',b).textContent='↕'});
  btn.parentNode.setAttribute('aria-sort',asc?'ascending':'descending');$('span',btn).textContent=asc?'↑':'↓';
  const sorter=new Intl.Collator('zh-CN',{numeric:true});
  rows.sort((a,b)=>(asc?1:-1)*sorter.compare(a.cells[j].textContent,b.cells[j].textContent));body.append(...rows)
 })
});
all('[data-copy]').forEach(btn=>btn.onclick=async()=>{
 const src=$('code',btn.closest('.source')).textContent;
 try{await navigator.clipboard.writeText(src);toast('已复制到剪贴板')}
 catch{
  const field=document.createElement('textarea');field.value=src;field.style='position:fixed;left:-5000px;top:0';document.body.append(field);field.select();
  let ok=false;try{ok=document.execCommand('copy')}catch{}field.remove();
  if(!ok){const r=document.createRange();r.selectNodeContents($('code',btn.closest('.source')));getSelection().removeAllRanges();getSelection().addRange(r)}
  toast(ok?'已复制到剪贴板':'已选中文本，请手动复制')
 }
});
all('[data-download]').forEach(b=>b.onclick=()=>{
 const src=$('code',b.closest('.source')).textContent,a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([src],{type:'text/plain;charset=utf-8'}));a.download=b.dataset.download;
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
});
const q=by('query'),results=by('results');
function find(){
 const word=q.value.trim().toLowerCase();results.replaceChildren();
 let hits=word?search.filter(r=>(r.t+' '+r.txt).toLowerCase().includes(word)):search.filter(r=>['arch','step-10','step-18','gantt','forms'].includes(r.id));
 hits.sort((a,b)=>Number(b.t.toLowerCase().includes(word))-Number(a.t.toLowerCase().includes(word)));
 by('hint').textContent=word?(hits.length?'找到 '+hits.length+' 个相关条目':'未找到匹配内容，请尝试较短的关键词。'):'常用入口';
 hits.forEach(r=>{
  const a=document.createElement('a');a.href='#'+r.id;
  const b=document.createElement('b');b.textContent=r.t===r.c?r.t:r.c+'  /  '+r.t;a.append(b);
  if(word){
   const i=r.txt.toLowerCase().indexOf(word);
   if(i>=0){const p=document.createElement('p'),m=document.createElement('mark');m.textContent=r.txt.slice(i,i+word.length);
    p.append((i>26?'…':'')+r.txt.slice(Math.max(0,i-26),i),m,r.txt.slice(i+word.length,i+word.length+54)+(i+word.length+54<r.txt.length?'…':''));a.append(p)}
  }
  results.append(a)
 });results.scrollTop=0
}
function showSearch(){draw(false);finder.showModal();find();q.focus();q.select()}
by('searchOpen').onclick=showSearch;q.oninput=find;
q.onkeydown=e=>{if(e.isComposing)return;if(e.key==='Enter'){e.preventDefault();$('a',results)?.click()}if(e.key==='ArrowDown'){e.preventDefault();$('a',results)?.focus()}if(e.key==='Escape'){e.preventDefault();finder.close()}};
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!viewer.open){e.preventDefault();showSearch()}
 if(e.key==='Escape')draw(false);
 if(document.body.classList.contains('draw')&&e.key==='Tab'){
  const list=[menu,...all('summary,a',sidebar).filter(x=>x.getClientRects().length)];
  e.preventDefault();focusTarget(list[(list.indexOf(document.activeElement)+(e.shiftKey?-1:1)+list.length)%list.length]);
  document.activeElement.scrollIntoView({block:'nearest'})
 }
 if(viewer.open&&e.key.startsWith('Arrow')){
  e.preventDefault();tx+=e.key==='ArrowLeft'?45:e.key==='ArrowRight'?-45:0;
  ty+=e.key==='ArrowUp'?45:e.key==='ArrowDown'?-45:0;paint()
 }
 if(viewer.open&&['+','=','-','0'].includes(e.key))scale(e.key==='0'?1:ratio*(e.key==='-'?.8:1.25))
});
all('[data-dismiss]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
all('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
let ratio=1,tx=0,ty=0,drag=null;
function scale(z){
 ratio=Math.min(6,Math.max(.5,z));if(ratio===1)tx=ty=0;
 paint()
}
function paint(){
 if(!canvas.firstElementChild)return;
 const w=canvas.clientWidth*ratio*.45,h=canvas.clientHeight*ratio*.45;
 tx=Math.min(w,Math.max(-w,tx));ty=Math.min(h,Math.max(-h,ty));
 canvas.firstElementChild.style.transform='translate('+tx+'px,'+ty+'px) scale('+ratio+')';by('zreset').textContent=Math.round(ratio*100)+'%'
}
all('figure').forEach((fig,n)=>{
 const open=()=>{
  const svg=$('.plot svg',fig).cloneNode(true);
  all('marker',svg).forEach(m=>{const old=m.id;m.id='big-'+old;all('[marker-end]',svg).forEach(p=>p.setAttribute('marker-end',p.getAttribute('marker-end').replace(old,m.id)))});
  canvas.replaceChildren(svg);$('.vbar b').textContent=$('figcaption b',fig).textContent.replace(/^(图 \d+)/,'$1 · ');
  viewer.showModal();scale(1)
 };
 $('.zoom',fig).onclick=open;$('.plot',fig).onclick=open
});
by('zplus').onclick=()=>scale(ratio*1.25);by('zminus').onclick=()=>scale(ratio*.8);by('zreset').onclick=()=>scale(1);
canvas.onpointerdown=e=>{drag=[e.clientX-tx,e.clientY-ty];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(drag){tx=e.clientX-drag[0];ty=e.clientY-drag[1];paint()}};
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=null};
canvas.addEventListener('wheel',e=>{e.preventDefault();scale(ratio*(e.deltaY>0?.9:1.1))},{passive:false});
viewer.onclose=()=>{drag=null;canvas.replaceChildren()};
by('print').onclick=()=>window.print();
window.addEventListener('beforeprint',()=>{
 if(printState)return;
 printState={closed:all('details.entry:not([open])'),hidden:all('.table tr[hidden]'),empty:all('.table>p:not([hidden])')};
 printState.closed.forEach(d=>d.open=true);printState.hidden.forEach(r=>r.hidden=false);printState.empty.forEach(p=>p.hidden=true)
});
window.addEventListener('afterprint',()=>{
 if(!printState)return;printState.closed.forEach(d=>d.open=false);printState.hidden.forEach(r=>r.hidden=true);printState.empty.forEach(p=>p.hidden=false);printState=null;queueProgress()
});
// 首次打开和刷新要等浏览器处理完文档片段定位，再恢复本标签页的阅读位置。
const initial=location.href,hash=location.hash.slice(1);
let previous=null;
try{
 if(performance.getEntriesByType('navigation')[0]?.type==='reload'){
  const cached=JSON.parse(sessionStorage.getItem('ccguide.tab'));
  if(cached?.url===initial)previous=cached.view
 }
}catch{}
go(hash,false,previous);
window.addEventListener('load',()=>requestAnimationFrame(()=>{if(location.href===initial)go(hash,false,previous)}),{once:true});
})();

