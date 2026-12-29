/* Project a read-only editor from the existing snippets. No mutations to the
 * original pre/code children; clipboard, print and search use the same text. */
(() => {
  'use strict';
  if (window.openFdeCode) return;
  const $ = (s, p=document)=>p.querySelector(s), all=(s,p=document)=>[...p.querySelectorAll(s)];
  function el(tag, cls, text) {
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!==undefined)n.textContent=text;
    return n;
  }
  const motion=()=>window.fdeMotion?.() ?? !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const art={
    min:'M6 9l6 6 6-6',down:'M12 4v11m-5-5 5 5 5-5M4 15v5h16v-5',open:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
    term:'M4 6l6 6-6 6m9-1h7',play:'M7 4v16l12-8z',pause:'M8 5v14M16 5v14',
    folder:'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM4 10h16',
    docs:'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h4',code:'M8 7l-5 5 5 5m8 0 5-5-5-5m-2-3-4 16',
    db:'M4 7c0-5 16-5 16 0S4 12 4 7m0 0v10c0 5 16 5 16 0V7m0 5c0 5-16 5-16 0',
    cfg:'M4 6h3m4 0h9M4 12h9m4 0h3M4 18h3m4 0h9M9 4v4m6 2v4m-6 2v4',
    tree:'M3 4h18v16H3zM9 4v16m-4-9h2m-2-3h2', find:'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0m-1 5 6 6',
    x:'M6 6l12 12M6 18 18 6',prev:'M5 15l7-7 7 7',copy:'M9 9h11v11H9zM5 15H4V4h11v1',
    diff:'M8 3v10m-3-3 3 3 3-3m5 11V11m-3 3 3-3 3 3M3 18h6m-3-3v6m9-15h6',back:'M10 5l-7 7 7 7m-6-7h11q6 0 6-6'
  };
  const icon=n=>'<svg class="ce-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+art[n]+'"/></svg>';
  const btn=(a,i,name,label='')=>'<button type="button" data-ce="'+a+'" aria-label="'+name+'" title="'+name+'">'+
     (i?icon(i):'')+(label?'<span>'+label+'</span>':'')+'</button>';
  const shell=/^(bash|sh|powershell)$/;
  const fileIcon=s=>/\.(md|txt)$/.test(s)?'docs':s.endsWith('.sql')?'db':/\.(py|html|css|js|cjs|svg)$/.test(s)?'code':'cfg';
  const files=new Map();
  const blocks=all('main .snippet').map((box,i)=>{
    const code=$('pre code',box), lang=code.className.replace('language-',''), section=box.closest('section');
    const source=box.closest('details.source,details.v3-source');
    const key=source?.id||'snippet-'+(i+1);
    const ver=source?(key.startsWith('v3src-')?'V3':'V2'):'';
    const path=source?key.replace(/^(v3)?src-/,''):'CH'+section.id.slice(2).padStart(2,'0')+' · 示例 '+(i+1)+'.'+
      ({python:'py',powershell:'ps1',javascript:'js',markdown:'md',text:'txt'}[lang]||lang);
    const item={box,code,source,section,path,lang,key,ver,
      get text(){return this.raw??=code.textContent;},
      get lines(){return this.rows??=this.text.replace(/\n$/,'').split('\n');}};
    files.set(key,item);
    box.dataset.ceIndex=i;
    const bar=$('.codebar',box);
    bar.firstChild.replaceWith(el('span','ce-type',bar.firstChild.textContent));
    $('.copy',bar).insertAdjacentHTML('beforebegin',
      (shell.test(lang)?btn('terminal','play','逐行回放命令，不执行'):'')+
      btn('fold','min','折叠代码')+btn('download','down','下载当前文件')+btn('open','open','全屏代码阅读器'));
    $('[data-ce="fold"]',bar).setAttribute('aria-expanded','true');
    if (!box.closest('.wraptext,.ops-template') && lang!=='markdown') {
      const pre=code.parentElement;
      pre.classList.add('ce-numbered');
      pre.dataset.lines=Array.from({length:item.lines.length},(_,n)=>n+1).join('\n');
      pre.tabIndex=0;
      pre.setAttribute('aria-label',path+'，单击行可聚焦');
    }
    return item;
  });
  const sources=blocks.filter(f=>f.source);
  const starter=blocks.find(f=>f.section.id==='ch26'&&shell.test(f.lang))||blocks.find(f=>shell.test(f.lang));
  function download(f) {
    const a=el('a');
    a.download=f.path.split('/').at(-1);
    a.href=URL.createObjectURL(new Blob([f.text],{type:'application/octet-stream'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  function fold(box,closed) {
    box.classList.toggle('ce-folded',closed);
    const b=$('[data-ce="fold"]',box);
    b.title=closed?'展开代码':'折叠代码';
    b.setAttribute('aria-label',b.title);
    b.setAttribute('aria-expanded',String(!closed));
  }
  for (const [id,file] of [['#download-v3','backend/api.py'],['#download','app/core.py']]) {
    if (!$(id)) continue;
    const b=el('button','btn ce-launch');
    b.type='button';
    b.innerHTML=icon('code')+'浏览源码';
    b.setAttribute('aria-haspopup','dialog');
    b.onclick=()=>window.openFdeCode(file);
    $(id).parentNode.append(b);
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('#list button,a[href^="#src-"],a[href^="#v3src-"]'))
      all('.snippet.ce-folded').forEach(box=>fold(box,false));
    const box=e.target.closest('.snippet[data-ce-index]');
    if(!box)return;
    const f=blocks[box.dataset.ceIndex], pre=e.target.closest('pre.ce-numbered');
    if(pre && getSelection().isCollapsed){
      const style=getComputedStyle(pre), h=parseFloat(style.lineHeight);
      const n=Math.floor((e.clientY-pre.getBoundingClientRect().top+pre.scrollTop-parseFloat(style.paddingTop))/h);
      const off=pre.dataset.hit===String(n)||n<0||n>=f.lines.length;
      pre.dataset.hit=off?'':n;
      pre.style.setProperty('--ce-active',off?'-80px':n*h+'px');
      return;
    }
    const a=e.target.closest('[data-ce]')?.dataset.ce;
    if(a==='fold')fold(box,!box.classList.contains('ce-folded'));
    if(a==='download')download(f);
    if(a==='open'||a==='terminal')show(f,a==='terminal');
  },true);

  // Build Pygments line projections lazily. Never interpret source or search terms as HTML.
  function tokens(f) {
    if (f.tokens) return f.tokens;
    const out=[[]], walker=document.createTreeWalker(f.code,NodeFilter.SHOW_TEXT);
    let node;
    while((node=walker.nextNode())){
      const cls=node.parentNode===f.code?'':node.parentNode.className;
      node.data.split('\n').forEach((s,n)=>{
        if(n)out.push([]);
        if(s)out.at(-1).push([cls,s]);
      });
    }
    return f.tokens=out;
  }
  const pairs=[
    ['app/api.py','backend/api.py'],['app/core.py','backend/chat.py'],['app/retrieval.py','backend/rag.py'],
    ['app/local_model.py','backend/models.py'],['app/schema.sql','backend/001_initial.sql'],
    ['app/workflow.py','backend/worker.py'],['app/console.html','frontend/index.html'],
    ['evaluate_v2.py','tests_v3/evaluate.py'],['tests/test_api.py','tests_v3/live.py'],
    ['tests/test_enhanced.py','tests_v3/test_rag.py'],['requirements.txt','requirements-v3.txt']
  ];
  // Exact longest common subsequence, bounded by the embedded project files.
  function diff(old,latest) {
    const a=old.lines,b=latest.lines;
    const dp=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
    for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
      dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
    let i=0,j=0;
    const rows=[];
    while(i<a.length||j<b.length){
      if(i<a.length&&j<b.length&&a[i]===b[j])rows.push([i++,j++,'']);
      else if(j===b.length||(i<a.length&&dp[i+1][j]>=dp[i][j+1]))rows.push([i++,-1,'del']);
      else rows.push([-1,j++,'add']);
    }
    if(old.text.endsWith('\n')!==latest.text.endsWith('\n'))rows.push([-1,-1,latest.text.endsWith('\n')?'add':'del']);
    return rows;
  }
  let dlg,view,q,side,tree,tabs,meta,pathEl,strip,picker,pos,head,font;
  let file,compare,peer,line,term,timer,next,hunks,drawer,tween;
  const opened=[],saved=new Map(), small=matchMedia('(max-width:820px)');
  const ce=a=>$('[data-ce="'+a+'"]',dlg);
  function nameButton(node,glyph,label) {
    node.innerHTML=icon(glyph);node.title=label;node.setAttribute('aria-label',label);
  }
  function init(){
    dlg=el('dialog');dlg.id='fdeCode';dlg.setAttribute('aria-label','项目代码阅读器');
    dlg.innerHTML='<div class="ce-top">'+btn('files','tree','切换文件目录和搜索')+
      '<b>源码阅读器</b><span class="ce-dot">只读</span>'+btn('find','find','搜索文件和代码 (Ctrl + F)')+
      btn('terminal','term','命令演示','命令演示')+btn('compare','diff','对比 V2 与 V3','版本对比')+btn('exit','x','关闭代码阅读器')+
      '</div><div class="ce-work"><button class="ce-shade" type="button" data-ce="hide" aria-label="收起文件侧栏" tabindex="-1"></button>'+
      '<div class="ce-side"><label class="ce-search">'+icon('find')+
      '<input type="search" aria-label="跨文件搜索" class="ce-browser-search" placeholder="搜索文件或代码" autocomplete="off" spellcheck="false"></label>'+
      '<div class="ce-count" role="status"></div><div class="ce-tree"></div></div>'+
      '<div class="ce-editor"><div class="ce-tabs" aria-label="已打开的文件"></div><div class="ce-tools"><span class="ce-filename"></span>'+
      btn('decrease','','减小字号','A−')+btn('increase','','增大字号','A+')+btn('download','down','下载当前文件')+btn('copy','copy','复制当前文件')+
      '<label class="ce-link">'+icon('back')+'<span>原文</span><select aria-label="跳转至关联章节"></select></label></div>'+
      '<div class="ce-strip"></div><div class="ce-pages"></div><div class="ce-foot"><span class="ce-status" role="status"></span>'+
      '<span class="ce-position"></span></div></div></div>';
    document.body.append(dlg);
    [view,q,side,tree,tabs,meta,pathEl,strip,picker,pos,head]=['pages','browser-search','side','tree','tabs','status','filename','strip','link select','position','count'].map(c=>$('.ce-'+c,dlg));
    font=14;
    try{font=Math.min(22,Math.max(11,Number(localStorage.getItem('fde.codeFont'))||14));}catch{}
    adjust(0);
    dlg.addEventListener('click',action);
    dlg.addEventListener('close',()=>{
      if(dlg.open)return;
      halt(); remember(); tween?.kill();
      view.replaceChildren();tree.replaceChildren();
      document.documentElement.classList.remove('ce-open');
    });
    dlg.addEventListener('keydown',e=>{
      if((e.ctrlKey||e.metaKey)&&['k','f'].includes(e.key.toLowerCase())){
        e.preventDefault();e.stopPropagation();toggle(true,true);
      }
      if(e.key==='Escape'&&drawer&&small.matches){
        e.preventDefault();e.stopPropagation();toggle(false);ce('files').focus();
      }
    });
    q.oninput=renderTree;
    q.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Enter'){e.preventDefault();$('button[data-key]',tree)?.click();}
      if(e.key==='ArrowDown'){e.preventDefault();$('button[data-key]',tree)?.focus();}
    };
    picker.onchange=()=>{
      const target=picker.value==='@'?file.source||file.box:document.getElementById(picker.value);
      if(!target)return;
      dlg.close();
      for(let d=target.closest('details');d;d=d.parentElement?.closest('details'))d.open=true;
      fold(file.box,false);
      if(target.id)location.hash=target.id;
      target.scrollIntoView({block:'start'});
    };
    small.addEventListener('change',()=>{if(dlg.open)toggle(!small.matches);});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)halt();});
    document.addEventListener('fde:motion',()=>{if(!motion()){halt();tween?.progress(1);}});
  }
  function toggle(on,focus=false){
    drawer=on;side.hidden=!on;side.inert=!on;
    dlg.classList.toggle('ce-drawer',on);
    ce('files').setAttribute('aria-expanded',String(on));
    $('.ce-editor',dlg).inert=on&&small.matches;
    if(on&&focus){q.focus();q.select();}
  }
  function adjust(by){
    font=Math.min(22,Math.max(11,font+by));
    dlg.style.setProperty('--ce-size',font+'px');
    ce('decrease').disabled=font===11;ce('increase').disabled=font===22;
    if(by)try{localStorage.setItem('fde.codeFont',String(font));}catch{}
    if(file)status();
  }

  function item(f,name,n=0) {
    const b=el('button','ce-file');
    b.dataset.key=f.key;b.dataset.line=n;b.title=f.ver+' '+f.path;
    b.innerHTML=icon(fileIcon(f.path));b.append(el('span','',name));
    if(f===file)b.setAttribute('aria-current','true');
    return b;
  }
  function renderTree(){
    tree.replaceChildren();
    const needle=q.value.trim().toLowerCase();
    if(needle){
      let total=0;
      const results=el('div');
      for(const f of [...sources.filter(x=>x.ver==='V3'),...sources.filter(x=>x.ver==='V2')]){
        const name=f.ver+' / '+f.path;
        if(f.path.toLowerCase().includes(needle)&&++total<=150)results.append(item(f,name));
        f.lines.forEach((text,n)=>{
          const ix=text.toLowerCase().indexOf(needle);
          if(ix<0||++total>150)return;
          const hit=item(f,name+' · '+(n+1),n+1), sample=el('span','ce-sample');
          sample.append((ix>18?'…':'')+text.slice(Math.max(0,ix-18),ix),el('mark','',text.slice(ix,ix+needle.length)),text.slice(ix+needle.length,ix+needle.length+48));
          hit.append(sample);results.append(hit);
        });
      }
      head.textContent=total?total+' 处匹配'+(total>150?' · 显示前 150 处':''):'没有匹配的文件或代码';
      tree.append(results);return;
    }
    head.textContent='项目文件  /  '+sources.length;
    const branch=(parent,label,open)=>{
      const folder=el('details','ce-folder'),summary=el('summary');
      folder.open=open;summary.innerHTML=icon('folder');summary.append(label);
      folder.append(summary);parent.append(folder);return folder;
    };
    for(const ver of ['V3','V2']){
      const group=sources.filter(f=>f.ver===ver);
      const root=branch(tree,ver+(ver==='V3'?'  部署项目':'  教学项目')+' · '+group.length,(file.ver||'V3')===ver);
      const nodes=new Map([['',root]]);
      for(const f of group){
        let path='';
        const names=f.path.split('/'),base=names.pop();
        for(const name of names){
          const parent=nodes.get(path);path+=name+'/';
          if(!nodes.has(path))nodes.set(path,branch(parent,name,f.ver===file.ver&&file.path.startsWith(path)));
        }
        nodes.get(path).append(item(f,base));
      }
    }
    const current=$('[aria-current]',tree);
    if(current){
      const y=current.getBoundingClientRect().top-tree.getBoundingClientRect().top;
      tree.scrollTop=y+40<tree.clientHeight?0:Math.max(0,y-100);
    }
  }
  function remember(){
    const area=view.firstElementChild;
    if(!compare&&!term&&area&&file)saved.set(file.key,[area.scrollLeft,area.scrollTop,line]);
  }
  function select(f,n=0,run=false){
    remember();halt();
    if(!opened.includes(f))opened.push(f);
    file=f;compare=false;term=run;
    if(small.matches)toggle(false);
    renderTabs();renderTree();renderView(n);
    if(run&&motion()&&!document.hidden)play();
  }
  function show(f,run=false){
    if(!dlg)init();
    if(!dlg.open){
      q.value='';
      document.documentElement.classList.add('ce-open');
      dlg.showModal();toggle(!small.matches);
      ce('exit').focus({preventScroll:true});
      if(motion()&&window.gsap)tween=window.gsap.fromTo(dlg,{opacity:.6,y:12},{opacity:1,y:0,duration:.24,ease:'power3.out',clearProps:'opacity,transform'});
    }
    select(f,0,run);
  }
  function renderTabs(){
    tabs.replaceChildren();
    opened.forEach(f=>{
      const tab=el('div','ce-tab'),target=item(f,(f.ver?f.ver+' / ':'')+f.path.split('/').at(-1)),x=el('button','ce-delete');
      x.dataset.closeKey=f.key;x.setAttribute('aria-label','关闭 '+f.path);x.innerHTML=icon('x');
      tab.append(target,x);tab.classList.toggle('ce-current',f===file);tabs.append(tab);
    });
    const active=$('.ce-current',tabs);
    tabs.scrollLeft=active.offsetLeft-Math.max(0,(tabs.clientWidth-active.offsetWidth)/2);
    pathEl.textContent=file.path;pathEl.title=file.path;
    picker.replaceChildren(new Option('阅读位置',''),new Option('返回当前源码或示例','@'));
    picker.options[0].disabled=true;picker.selectedIndex=0;
    const chapters=new Set([file.section]);
    if(file.source)for(const a of all('main a[href="#'+file.key+'"]')){
      const chapter=a.closest('section');if(chapter)chapters.add(chapter);
    }
    for(const c of chapters)picker.append(new Option(c.id.slice(2)+' · '+$('h2',c).textContent,c.id));
    ce('compare').disabled=!file.source;
  }
  function status(){
    meta.textContent=compare?'对比视图':term?'命令演示':(file.ver||'示例')+' · '+file.lang.toUpperCase()+' · '+file.lines.length+' 行';
    pos.textContent=(line?'Ln '+line+'   ·   ':'')+font+' px';
  }
  function focus(n,center){
    const area=view.firstElementChild,row=area?.children[n-1];
    if(!row)return;
    $('.ce-focus',view)?.classList.remove('ce-focus');row.classList.add('ce-focus');
    line=n;
    if(center){
      area.scrollTop=row.offsetTop-area.clientHeight*.4;
      if(q.value&&!compare&&!term){
        let start=file.lines[n-1].toLowerCase().indexOf(q.value.trim().toLowerCase());
        if(start>=0){
          const range=document.createRange(),walker=document.createTreeWalker(row,NodeFilter.SHOW_TEXT);
          let node;
          while((node=walker.nextNode())){
            if(start<node.length){
              range.setStart(node,start);range.setEnd(node,start+1);
              area.scrollLeft+=range.getBoundingClientRect().left-area.getBoundingClientRect().left-area.clientWidth*.35;
              break;
            }
            start-=node.length;
          }
        }
      }
    }
    status();
  }
  function renderView(n=0){
    halt();strip.replaceChildren();view.replaceChildren();
    const area=el('pre','ce-screen');
    area.tabIndex=0;area.setAttribute('aria-label',file.path);view.append(area);
    line=0;
    ce('compare').setAttribute('aria-pressed',String(compare));
    ce('terminal').setAttribute('aria-pressed',String(term));
    for(const a of ['download','copy']){
      const title=(a==='download'?'下载':'复制')+'当前文件 '+file.path;
      ce(a).title=title;ce(a).setAttribute('aria-label',title);
    }
    const assembled=document.createDocumentFragment();
    const row=(num,pieces,cls='')=>{
      const r=el('span','ce-row'+(cls?' ce-'+cls:''));
      r.dataset.gutter=num;
      for(const [type,text] of pieces)r.append(type?el('span',type,text):document.createTextNode(text));
      assembled.append(r);
    };
    if(compare){
      const old=file.ver==='V2'?file:peer,latest=file.ver==='V3'?file:peer,changes=diff(old,latest);
      area.classList.add('ce-unified');hunks=[];
      let ins=0,del=0;
      const col=i=>(i<0?'':String(i+1)).padStart(3,' ');
      changes.forEach(([i,j,type],index)=>{
        if(type&&!changes[index-1]?.[2])hunks.push(index+1);
        if(type==='add')ins++;
        if(type==='del')del++;
        const content=j>=0?tokens(latest)[j]:i>=0?tokens(old)[i]:[['','末尾换行符']];
        row(col(i)+'  '+col(j)+'  '+(type==='add'?'+':type==='del'?'−':' '),content,type);
      });
      const which=el('select','ce-partner');
      which.setAttribute('aria-label','选择 '+peer.ver+' 对比文件');
      for(const f of sources.filter(r=>r.ver===peer.ver))which.append(new Option(f.ver+' / '+f.path,f.key,false,f===peer));
      which.onchange=()=>{peer=files.get(which.value);renderView();};
      const actions=el('div','ce-changes');
      actions.innerHTML='<span>V2 → V3　+'+ins+' −'+del+'</span>'+btn('prior','prev','上一处变化')+btn('next','min','下一处变化');
      strip.append(which,actions);
      ce('next').disabled=ce('prior').disabled=!hunks.length;
    }else{
      if(term){
        strip.innerHTML='<span>命令逐行演示 · 不执行</span><div class="ce-changes">'+
          btn('run','play','播放')+btn('step','min','下一行')+btn('again','back','回到第一行')+'</div>';
        area.classList.add('ce-replay');next=1;
      }
      file.lines.forEach((_,i)=>row(String(i+1),tokens(file)[i]));
    }
    area.append(assembled);
    const resume=saved.get(file.key);
    if(compare){
      if(hunks.length)focus(hunks[0],true);
    }else if(term){
      [...area.children].forEach((child,i)=>child.hidden=i>0);focus(1,true);
    }else if(n)focus(n,true);
    else if(resume){area.scrollTo(resume[0],resume[1]);focus(resume[2],false);}
    status();
  }
  function halt(){
    clearTimeout(timer);timer=null;
    if(dlg&&ce('run'))nameButton(ce('run'),'play','播放');
  }
  function reveal(){
    const rows=view.firstElementChild.children;
    if(next>=rows.length)renderView();
    else{rows[next++].hidden=false;focus(next,true);}
    if(next>=file.lines.length)halt();
  }
  function play(){
    if(document.hidden||!dlg.open)return;
    if(next>=file.lines.length)renderView();
    if(file.lines.length<2){meta.textContent='已显示全部命令';return;}
    nameButton(ce('run'),'pause','暂停');
    const step=()=>{reveal();if(timer&&next<file.lines.length)timer=setTimeout(step,950);};
    timer=setTimeout(step,950);
  }
  async function copy(){
    const f=file;
    try{await navigator.clipboard.writeText(f.text);}
    catch{
      const field=el('textarea','ce-text');field.value=f.text;dlg.append(field);field.select();
      let copied=false;try{copied=document.execCommand('copy');}catch{}
      if(!copied){
        field.classList.add('ce-manual');field.setAttribute('aria-label','按 Ctrl+C 复制，移出焦点可返回');field.select();
        field.onblur=()=>field.remove();meta.textContent='已选中，请按 Ctrl+C';return;
      }
      field.remove();
    }
    if(file===f){
      meta.textContent='已复制当前文件';
      setTimeout(()=>{if(meta.textContent==='已复制当前文件')status();},1700);
    }
  }
  function action(e){
    const row=e.target.closest('.ce-row');
    if(row&&getSelection().isCollapsed){focus([...row.parentNode.children].indexOf(row)+1,false);return;}
    const b=e.target.closest('button');if(!b)return;
    const {key,line:n,ce:a,closeKey}=b.dataset;
    if(key){
      const fromTree=tree.contains(b);
      select(files.get(key),Number(n));if(fromTree)view.firstElementChild.focus({preventScroll:true});
      return;
    }
    if(closeKey){
      const i=opened.indexOf(files.get(closeKey));
      if(i<0)return;
      const [removed]=opened.splice(i,1);
      if(!opened.length)dlg.close();
      else if(removed===file)select(opened[Math.max(0,i-1)]);
      else renderTabs();
      return;
    }
    switch(a){
      case 'exit':dlg.close();break;
      case 'files':toggle(!drawer);break;
      case 'hide':toggle(false);break;
      case 'find':toggle(true,true);break;
      case 'download':download(file);break;
      case 'copy':copy();break;
      case 'decrease':adjust(-1);break;
      case 'increase':adjust(1);break;
      case 'terminal':
        if(term)select(file);
        else select(shell.test(file.lang)?file:starter,0,true);
        break;
      case 'compare':{
        remember();term=false;compare=!compare;
        const idx=file.ver==='V2'?0:1;
        const pair=pairs.find(v=>v[idx]===file.path);
        const path=pair?pair[1-idx]:file.path;
        const prefix=idx?'src-':'v3src-';
        peer=files.get(prefix+path)||files.get(prefix+'README.md');
        renderView();break;
      }
      case 'prior':focus(hunks.filter(n=>n<line).at(-1)||hunks.at(-1),true);break;
      case 'next':focus(hunks.find(n=>n>line)||hunks[0],true);break;
      case 'run':if(timer)halt();else play();break;
      case 'step':halt();reveal();break;
      case 'again':renderView();break;
    }
  }
  window.openFdeCode=path=>{
    const key=String(path||'').replace(/^#/,'').replace(/^(example-project|v3)\//i,'').replace(/^(legacy-v2|v2)\//i,'src-');
    show(files.get(key)||files.get('v3src-'+key)||files.get('src-'+key)||files.get('v3src-backend/api.py')||sources[0]);
  };
})();
