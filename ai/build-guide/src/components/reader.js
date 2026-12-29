;(() => {
 const storage='fde31.reader',drawer=$('#drawer31'),body=$('#drawerBody'),rail=$('#rail31'),byId=id=>document.getElementById(id);
 const defaults={size:0,spacing:1.93,width:970,folded:false,focused:false};
 let db={},cfg,section=oldChapter||'start',active=oldId||'start',persistTimer,local=true;
 try{db=JSON.parse(localStorage.getItem(storage))||{};if(!db||typeof db!=='object'||Array.isArray(db))db={}}catch{local=false}
 const normalize=()=>{cfg={...defaults,...db.pref};
    for(const [k,arr] of [['size',[0,14,15,16,17,18,19,20]],['spacing',[1.6,1.75,1.93,2.1,2.25]],['width',[760,860,970,1120]]]){
      if(!arr.includes(cfg[k]))cfg[k]=defaults[k]
    }
    db.pref=cfg
 };
 normalize();
 const valid=id=>typeof id==='string'&&anchors.has(id);
 db.marks=(Array.isArray(db.marks)?[...new Set(db.marks.filter(valid))]:[]);
 if(!valid(db.last?.id))db.last=null;
 const write=()=>{try{localStorage.setItem(storage,JSON.stringify(db))}catch{local=false}};
 const name=id=>anchors.get(id)?.querySelector('.ntitle')?.textContent||anchors.get(id)?.textContent||'导读';
 const chapter=id=>byId(id)?.closest('section')?.id||'start';
 const label=(btn,str)=>{btn.title=str;btn.setAttribute('aria-label',str)};
 const setPressed=(btn,on)=>btn.setAttribute('aria-pressed',on?'true':'false');
 const make=(tag,name,cls)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(name!==null)el.textContent=name;return el};
 function button(text,click,cls=''){let b=make('button',text,cls);b.type='button';b.onclick=click;return b}
 function go(id){
   if(!valid(id))return;
   if(drawer.open)drawer.close();if(search.open)search.close();sidebar(false);
   if(location.hash!=='#'+id)location.hash=id;
   byId(id).scrollIntoView({block:'start'});later()
 }
 function link(id,text){const a=make('a',text||name(id));a.href='#'+id;a.addEventListener('click',()=>{if(drawer.open)drawer.close()});return a}
 function apply(hold=false){
   const ref=hold&&active!=='start'?byId(active):null;
   const before=ref?.getBoundingClientRect().top;
   root.classList.toggle('focus31',!!cfg.focused);
   root.classList.toggle('narrow31',!!(cfg.folded||cfg.focused));
   root.style.setProperty('--max31',cfg.width+'px');root.style.setProperty('--rhythm',cfg.spacing);
   if(cfg.size)root.style.setProperty('--reading',cfg.size+'px');else root.style.removeProperty('--reading');
   label($('#panel31'),cfg.focused?'结束专注阅读':cfg.folded?'展开侧栏':'收起侧栏');
   if(ref)window.scrollBy(0,ref.getBoundingClientRect().top-before);
   if(hold)write();
   later()
 }
 $('#panel31').onclick=()=>{cfg.folded=cfg.focused?false:!cfg.folded;cfg.focused=false;apply(true)};
 function focus(){cfg.focused=!cfg.focused;apply(true);toast(cfg.focused?'已开启专注阅读，按 F 退出':'已退出专注阅读')}
 function show(title){
   sidebar(false);
   $('#drawerTitle').textContent=title;body.replaceChildren();drawer.scrollTop=0;
   if(!drawer.open)drawer.showModal()
 }
 function refresh(){
   const saved=db.marks.includes(active);
   setPressed($('#save31'),saved);label($('#save31'),(saved?'取消收藏':'收藏')+' · '+name(active));
   $('#saved31').textContent=db.marks.length
 }
 function toggle(){
   if(db.marks.includes(active)){db.marks=db.marks.filter(id=>id!==active);toast('已取消收藏')}
   else{db.marks.unshift(active);toast('已收藏「'+name(active)+'」')}
   refresh();write();if(!local)toast('存储受限，书签仅保留到页面关闭')
 }
 function remember(){
   if(!active||active==='start'||document.hidden&&scrollY===0||window.matchMedia('print').matches)return;
   const hd=byId(active);
   db.last={id:active,y:Math.max(0,Math.round(90-hd.getBoundingClientRect().top)),w:innerWidth};
   write()
 }
 const resume=()=>{
   const last=db.last;if(!last)return;
   go(last.id);
   if(last.w===innerWidth&&Number.isFinite(last.y)){
     const head=byId(last.id);
     const next=heads[heads.indexOf(head)+1];
     const delta=Math.min(Math.max(0,last.y),next?Math.max(0,next.offsetTop-head.offsetTop-28):innerHeight);
     window.scrollBy(0,head.getBoundingClientRect().top-90+delta)
   }
 };
 function bookmarks(){
   show('我的书签');
   if(db.last){
     const last=make('div',null,'bookmark31');
     const l=make('a',null);l.href='#'+db.last.id;l.append(make('small','上次阅读'),name(db.last.id));
     l.onclick=e=>{e.preventDefault();resume()};
     last.append(l,button('继续阅读',resume));body.append(last)
   }
   body.append(make('p',db.marks.length?'已收藏 '+db.marks.length+' 个位置。点击标题即可跳转。':'点击顶栏书签图标或按 B，收藏当前章节或小节。'));
   for(const id of db.marks){
     const row=make('div',null,'bookmark31'),a=link(id),parent=chapter(id);
     if(parent!==id)a.prepend(make('small',name(parent)));
     let remove=button('移除',()=>{db.marks=db.marks.filter(x=>x!==id);refresh();write();bookmarks()});
     label(remove,'移除书签 · '+name(id));row.append(a,remove);body.append(row)
   }
   if(!local)body.append(make('p','浏览器已限制本地存储，书签和进度仅在当前页面有效。'))
 }
 const rows=()=>{const row=make('div',null,'set31');body.append(row);return row};
 function settings(){
   show('阅读设置');
   const control=(text,key,items,value,change)=>{
     let row=rows(),lab=make('label',text),s=make('select',null);s.id='p31-'+key;lab.htmlFor=s.id;
     for(const [k,t] of items)s.add(new Option(t,k));
     s.value=value;s.onchange=()=>change(s.value);row.append(lab,s)
   };
   const font=rows(),lab=make('label','正文字号'),sz=make('output',null),r=make('input',null);
   r.id='p31-size';r.type='range';r.min=14;r.max=20;r.value=cfg.size||parseInt(getComputedStyle($('#ch1')).fontSize);
   lab.htmlFor=r.id;sz.textContent=r.value+' px';lab.append(sz);font.append(lab,r);
   r.oninput=()=>{sz.textContent=r.value+' px';cfg.size=+r.value;apply(true)};
   control('段落行距','spacing',[1.6,1.75,1.93,2.1,2.25].map(v=>[v,v+' 倍']),cfg.spacing,s=>{cfg.spacing=+s;apply(true)});
   control('正文最大宽度','width',[760,860,970,1120].map(v=>[v,v+' px']),cfg.width,s=>{cfg.width=+s;apply(true)});
   control('页面动效','motion',[['auto','自动'],['on','标准'],['off','关闭']],window.fdeMotionPref(),v=>window.fdeMotionPref(v));
   const f=button(cfg.focused?'退出专注':'专注阅读',()=>{focus();drawer.close()});setPressed(f,cfg.focused);
   rows().append(f,button('恢复默认',()=>{db.pref={};normalize();window.fdeMotionPref('auto');apply(true);settings()}),button('打印 / PDF',()=>{drawer.close();window.print()}));
   rows().append(button('我的书签',bookmarks),button('章节导航',outline),button('全局搜索',()=>{drawer.close();openSearch()}));
   body.append(make('p','Ctrl / ⌘ + K 搜索与命令　·　B 收藏　·　F 专注阅读　·　[ 和 ] 切换章节　·　Esc 关闭窗口。'));
   body.append(make('p','系统开启“减少动态效果”时，优先遵循系统设置。书签与阅读偏好仅保存在当前浏览器。'))
 }
 function buildOutline(parent){
   parent.replaceChildren();
   const title=make('div',null,'railTitle31'),percent=make('span','0%');
   title.append(section==='start'?'阅读路线':'本章大纲',percent);
   const pr=make('div',null,'railBar31');pr.append(make('i',null));
   const links=make('div',null,'outlineList31');
   const items=section==='start'?['ch1','ch2','ch11','ch17','ch18','ch22','ch26','ch31','ch33','ch34']:[section,...all('h3[id]',byId(section)).map(e=>e.id)];
   for(const id of items)links.append(link(id));
   const ctrl=make('div',null,'outline31'),n=Number(section.slice(2))||0;
   if(n)ctrl.append(link(n===1?'start':'ch'+(n-1),n===1?'导读':'上一章'));
   if(n<34)ctrl.append(link('ch'+(n+1),'下一章'));
   ctrl.append(button('书签',bookmarks));
   parent.append(title,pr,links,ctrl);
   if(section==='start'&&parent===body)parent.append(make('p','上述章节适合快速上手。完整目录可从侧栏进入。'))
 }
 function outline(){show('章节导航');buildOutline(body);highlight(body);progress(body)}
 function highlight(parent){
   for(const l of all('.outlineList31 a',parent)){
     const now=l.hash==='#'+active;l.classList.toggle('current31',now);
     if(now){const viewport=l.parentElement,a=l.getBoundingClientRect(),b=viewport.getBoundingClientRect();
       if(a.bottom>b.bottom||a.top<b.top)viewport.scrollTop+=a.top-b.top-15}
   }
 }
 function progress(parent){
   if(parent.hidden)return;
   const rect=byId(section).getBoundingClientRect();
   const end=section==='start'?$('#ch1').getBoundingClientRect().top:rect.bottom;
   const percent=Math.max(0,Math.min(1,(110-rect.top)/Math.max(1,end-rect.top-innerHeight+145)));
   const counter=parent.querySelector('.railTitle31 span');
   if(counter){counter.textContent=Math.round(percent*100)+'%';parent.style.setProperty('--cpr',percent.toFixed(4))}
 }
 window.fdeProgress=()=>{
   if(!rail.hidden&&rail.offsetWidth)progress(rail);
   clearTimeout(persistTimer);persistTimer=setTimeout(remember,500)
 };
 window.fdeSection=(ch,id)=>{
   active=id;section=ch;
   if(ch!==rail.dataset.chapter){rail.dataset.chapter=ch;rail.hidden=ch==='start';if(!rail.hidden)buildOutline(rail)}
   if(!rail.hidden)highlight(rail);
   refresh();window.fdeProgress()
 };
 window.addEventListener('pagehide',remember);
 $('#my31').onclick=bookmarks;$('#read31').onclick=settings;$('#save31').onclick=toggle;$('#index31').onclick=outline;
 all('[data-lab31]').forEach(el=>{el.onclick=()=>window.openFdeLab(el.dataset.lab31)});
 const cmds=[
   ['打开交互实验室',()=>window.openFdeLab('rag'),'RAG'],
   ['浏览项目源码',()=>window.openFdeCode(),'IDE'],
   ['我的书签',bookmarks,''],
   ['收藏或取消收藏当前小节',toggle,'B'],
   ['本章大纲',outline,''],
   ['阅读设置',settings,''],
   ['切换专注阅读',focus,'F'],
   ['切换深浅主题',()=>$('#theme').click(),''],
   ['打印或导出 PDF',()=>window.print(),''],
   ['返回导读',()=>go('start'),'']
 ];
 window.fdeCommands=term=>{
   $('#found').textContent='输入关键词搜索全书，或输入 > 筛选命令。方向键选择，Enter 执行。';
   const needle=term.replace(/^>/,'').trim();
   let choices=db.last?[['继续阅读 · '+name(db.last.id),resume,''],...cmds]:cmds;
   for(const [text,fn,key] of choices){
     if(!(text+' '+key).toLowerCase().includes(needle))continue;
     const b=button('',()=>{search.close();fn()},'cmd31');
     b.append(make('span','›','prefix31'),text);if(key)b.append(make('kbd',key));list.append(b)
   }
   if(!list.childElementCount)$('#found').textContent='没有匹配命令。清除 > 后可搜索手册内容。'
 };
 document.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
   let n=Number(section.slice(2))||0;
   switch(e.key.toLowerCase()){
     case 'b':toggle();break;case 'f':focus();break;
     case '[':go(n>1?'ch'+(n-1):'start');break;
     case ']':go('ch'+Math.min(34,n+1));break;
     default:return
   }
   e.preventDefault()
 });
 if(db.last&&!location.hash){
   const a=$('#start31');a.firstChild.data='继续阅读 ';a.title=name(db.last.id);a.href='#'+db.last.id;
   a.addEventListener('click',e=>{if(db.last){e.preventDefault();resume()}})
 }
 apply();window.fdeSection(section,active);
})();
