(() => {
 function openSource(hash){
  if(!hash.startsWith('#src-')&&!hash.startsWith('#v3src-'))return;
  const el=document.getElementById(hash.slice(1));
  if(el?.matches('details.source,details.v3-source')){el.open=true;el.scrollIntoView({block:'start'})}
 }
 window.addEventListener('hashchange',()=>openSource(location.hash));
 all('a[href^="#src-"],a[href^="#v3src-"]').forEach(a=>a.addEventListener('click',()=>openSource(a.hash)));
 openSource(location.hash);
 const cards=all('#repos .repo'), choices=all('[data-compare]'), selected=new Set();
 const query=$('#repoquery'),group=$('#repogroup'),cat=$('#repocat'),sort=$('#reposort');
 const content=new Map(cards.map(el=>[el,el.textContent.toLowerCase()+' '+el.dataset.group.toLowerCase()]));
 const sorter={rank:1,tier:1,level:1,stars:-1};
 function refresh(){
  const terms=query.value.trim().toLowerCase().split(/\s+/);
  let count=0;
  for(const card of cards){
   card.hidden=!!((group.value&&card.dataset.group!==group.value)||(cat.value&&card.dataset.category!==cat.value)||!terms.every(t=>content.get(card).includes(t)));
   if(!card.hidden)count++
  }
  const key=sort.value;
  const box=$('#repos');
  if(box.dataset.order!==key){
   cards.sort((a,b)=>(a.dataset[key]-b.dataset[key])*sorter[key]||a.dataset.rank-b.dataset.rank);
   box.append(...cards);box.dataset.order=key
  }
  $('#rcount').textContent=count+' / '+cards.length;
  $('#nohits').hidden=!!count;later()
 }
 query.oninput=refresh;
 for(const field of [group,cat,sort])field.onchange=refresh;
 $('#resetrepos').onclick=()=>{query.value=group.value=cat.value='';sort.value='tier';refresh()};
 const comparison=$('#ctable'), compare=$('#compare');
 function picked(){
  compare.textContent='对比已选（'+selected.size+'）';
  compare.disabled=selected.size<2;
  $('#resetcomp').disabled=!selected.size;
  comparison.hidden=true;
  comparison.replaceChildren();
  for(const x of choices)x.closest('article').classList.toggle('picked',x.checked)
 }
 for(const x of choices){
  x.setAttribute('aria-label','对比 '+repoData[Number(x.dataset.compare)].name);
  x.onchange=()=>{
   if(x.checked&&selected.size>=4){x.checked=false;toast('一次最多对比 4 个项目，请先取消一项。');return}
   if(x.checked)selected.add(+x.dataset.compare);else selected.delete(+x.dataset.compare);
   picked()
  }
  x.checked=false
 }
 $('#resetcomp').onclick=()=>{selected.clear();choices.forEach(x=>x.checked=false);picked()};
 compare.onclick=()=>{
  const data=Array.from(selected,i=>repoData[i]);
  const box=document.createElement('div'),table=document.createElement('table');
  box.className='tablewrap';box.tabIndex=0;box.setAttribute('aria-label','已选项目对比表');
  function row(part,label,get,header=false){
   const tr=part.insertRow(),th=document.createElement('th');
   th.scope=header?'col':'row';th.textContent=label;tr.append(th);
   for(const p of data){
    const td=document.createElement(header?'th':'td');
    if(header)td.scope='col';
    td.textContent=get(p);tr.append(td)
   }
  }
  row(table.createTHead(),'项目',p=>p.name,true);
  const body=table.createTBody();
  for(const [label,key] of [['学习主题','topic'],['综合分','score'],['阶段','stage'],['技术栈','stack'],['适用任务','lesson'],['局限','limitation'],['许可','license']])row(body,label,p=>p[key]);
  row(body,'难度',p=>['','入门','进阶','深入'][p.difficulty]);
  row(body,'最近推送 UTC',p=>p.pushed_at.slice(0,10));
  row(body,'Stars / Forks',p=>p.stars.toLocaleString()+' / '+p.forks.toLocaleString());
  for(const k of Object.keys(data[0].criteria))row(body,k,p=>p.criteria[k]+' / 5');
  box.append(table);comparison.replaceChildren(box);comparison.hidden=false;
  comparison.scrollIntoView({block:'start'});box.focus({preventScroll:true})
 };
 refresh();picked();
 const tasks=all('input[data-task]'),storage='fde.v2.tasks';
 function volatile(){ $('#progressinfo').textContent='当前浏览器无法保存本地进度，勾选仅在本页有效。' }
 try{
  const saved=new Set(JSON.parse(localStorage.getItem(storage)||'[]'));
  tasks.forEach(t=>t.checked=saved.has(t.dataset.task))
 }catch{volatile()}
 const tracks=[['route30-','30 天'],['route60-','60 天'],['route90-','90 天'],['release-','上线复核']];
 const stats=tracks.map(([prefix,title])=>{
  const items=tasks.filter(t=>t.dataset.task.startsWith(prefix));
  const el=document.createElement('div'),text=document.createElement('span'),bar=document.createElement('progress');
  bar.max=items.length;bar.setAttribute('aria-label',title+'完成度');
  el.append(text,bar);
  if(items.length)$('#taskstats').append(el);
  return ()=>{bar.value=items.filter(t=>t.checked).length;text.textContent=title+'　'+bar.value+' / '+bar.max}
 });
 function progress(){
  stats.forEach(f=>f());
  tasks.forEach(t=>t.closest('label').classList.toggle('complete',t.checked))
 }
 tasks.forEach(t=>t.onchange=()=>{
  progress();
  try{localStorage.setItem(storage,JSON.stringify(tasks.filter(t=>t.checked).map(t=>t.dataset.task)))}catch{volatile()}
 });
 progress()
})();
