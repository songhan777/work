(() => {
'use strict';
const $ = (s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const icon=(name,size=19)=>`<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]||ICONS.BookOpen}</svg>`;
const pad=n=>String(n).padStart(2,'0');
const ib=(i,t,attr='',sz=19)=>`<button type="button" class="iconbtn" title="${t}" aria-label="${t}" ${attr}>${icon(i,sz)}</button>`;
const link=(url,name)=>`<a class="out" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)} ${icon('ExternalLink',15)}</a>`;
const section=(title,extra='')=>`<div class="section-head"><h2>${title}</h2>${extra}</div>`;
const cta=(to,name,i='ArrowRight')=>`<a class="textlink" href="#${to}">${name}${icon(i,16)}</a>`;
const heading=(title,intro='',act='')=>`<div class="page-head"><div><h1>${esc(title)}</h1>${intro?`<p>${esc(intro)}</p>`:''}</div>${act}</div>`;
const crumb=(to,name,now)=>`<div class="crumb"><a href="#${to}">${esc(name)}</a>${icon('ChevronRight',14)}${esc(now)}</div>`;
const group=(items,fn)=>items.map(fn).join('');
const main=$('#content'), modal=$('#modal'), side=$('#side');
let route='',param='',part='',navOpen=false,toastTimer,storageOK=true;
const STORE='netlab.study.v1';
const emptyState=()=>({read:{},stars:{},done:{},answers:{},memo:{},mode:'grid',theme:'light',compact:false,last:''});
let state=emptyState(),damaged=false;
function readStorage(){
 let raw;
 try{raw=localStorage.getItem(STORE)}catch{storageOK=false;return}
 if(!raw)return;
 try{state=parseState(JSON.parse(raw))}
 catch{
  damaged=true;
  toast('本地记录格式异常，已暂停写入。可在“我的学习”中导入备份恢复。');
 }
}
function save(){
 if(damaged)return;
 try{localStorage.setItem(STORE,JSON.stringify(state));storageOK=true}
 catch{if(storageOK)toast('本地保存失败，请在关闭前从“我的学习”导出记录');storageOK=false}
}
function toast(s){const box=$('#toast');box.hidden=false;box.textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.hidden=true,2300)}
const chapters=[
 ['Globe','网络基础','分层、拓扑与网络性能','blue',['model','packet'],'lan'],
 ['Server','网络硬件','网卡、交换机与路由器','teal',['home','enterprise'],'lan'],
 ['SquareTerminal','网络软件','协议栈、套接字与代理','purple',['packet','model'],'tcp'],
 ['ArrowLeftRight','协议与传输','IP、TCP 与 UDP','orange',['tcp','close','compare','dns'],'udp'],
 ['ShieldCheck','加密与安全','证书、TLS 与身份认证','green',['tls','crypto'],'https'],
 ['Route','网络请求全流程','从输入网址到页面渲染','cyan',['request','dns'],'fetch'],
 ['Boxes','现代网络架构','CDN、微服务与云网络','violet',['cdn','enterprise'],'docker'],
 ['Activity','网络故障排查','调试工具与故障定位','rose',['diagnose'],'monitor']
];
const navs=[['home','LayoutDashboard','学习概览'],['learn','BookOpen','网络知识库'],['lab','FlaskConical','交互实验室'],['code','CodeXml','编程实践'],['project','FolderKanban','实战项目'],['quiz','ClipboardCheck','章节测验'],['tools','Wrench','网络工具箱'],['terms','BookA','术语速查'],['resources','Library','学习资源']];
const topics=LESSONS.flatMap((ch,ci)=>ch.topics.map((t,j)=>({...t,key:ch.id+'/'+j,ci,j})));
const labBy=id=>LABS.find(l=>l.id===id);
const size=o=>Object.keys(o).filter(k=>o[k]).length;
const badge=(i,color='blue',s=23)=>`<span class="badge ${color}">${icon(i,s)}</span>`;
const meter=(n,total)=>`<span class="meter" role="progressbar" aria-label="完成进度" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${n}"><i style="width:${n*100/total}%"></i></span>`;
const star=key=>ib('Bookmark',state.stars[key]?'取消收藏':'收藏',`data-star="${key}" aria-pressed="${!!state.stars[key]}"`,18);
const numRead=ch=>ch.topics.filter((_,j)=>state.read[ch.id+'/'+j]).length;
function resumeTopic(){
 const i=topics.findIndex(t=>t.key===state.last);
 const ordered=i<0?topics:topics.slice(i).concat(topics.slice(0,i));
 return ordered.find(t=>!state.read[t.key]);
}
const small=matchMedia('(max-width: 900px)');
const avatar=`<svg viewBox="0 0 40 40" width="35" height="35" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#dceaff"/><path fill="#548cfc" d="M6 35a14 11 0 0 1 28 0 20 20 0 0 1-28 0"/><path fill="#fff" d="M16 23h8v4l-4 4-4-4z"/><rect x="11" y="9" width="18" height="17" rx="8" fill="#ffd8b4"/><path fill="#213661" d="M11 19C6 7 18 3 25 7l4-1-1 4q5 3 1 10l-3-6q-3 2-9-1l-3 1z"/><path d="M17 18v1m7-1v1m-5 3q1 1 3 0" fill="none" stroke="#213661" stroke-linecap="round" stroke-width="1.4"/></svg>`;
function header(){
 document.documentElement.classList.toggle('dark',state.theme==='dark');
 document.body.classList.toggle('compact',!!state.compact);
 $('#topbar').innerHTML=`<div class="brand"><a href="#home" aria-label="NetLab 学习首页">${logo}<strong>NetLab</strong></a>${ib('PanelLeft','切换导航','data-do="menu"',18)}</div>
 <div class="topinner"><button class="search-open" data-do="search" aria-label="搜索">${icon('Search',18)}<span>搜索知识点、协议、实验…</span><kbd>Ctrl K</kbd></button><div class="top-actions"><a href="#saved" title="我的收藏">${icon('Bookmark')}<span>我的收藏</span></a>
 ${ib(state.theme==='dark'?'Sun':'Moon',state.theme==='dark'?'浅色模式':'深色模式','data-do="theme"',20)}<b></b><button class="avatar" title="我的学习" aria-label="我的学习" data-do="profile">${avatar}</button></div></div><span id="reading"></span>`;
 $('#backTop').innerHTML=icon('ArrowUp');
}
function nav(){
 let n=size(state.read);
 side.innerHTML=`<nav><div class="nav-section">学习中心</div>${group(navs,([path,i,name],idx)=>{
  let active=path===route || (path==='lab'&&route==='explore');
  return (idx===6?'<div class="nav-section separated">工具与资源</div>':'')+`<div class="nrow ${active?'active':''}"><a href="#${path}" ${active?'aria-current="page"':''}>${icon(i,20)}${name}</a>${path==='learn'?ib(navOpen?'ChevronDown':'ChevronRight','展开或收起章节',`data-do="sub" aria-expanded="${navOpen}"`,16):''}</div>`+(path==='learn'&&navOpen?`<div class="subnav">${group(LESSONS,(ch,k)=>`<a class="${param===ch.id?'on':''}" href="#learn/${ch.id}">${pad(k+1)}　${chapters[k][1]}</a>`)}</div>`:'')
 })}</nav>
 <a href="#plan" class="side-progress ${route==='plan'?'on':''}"><div><strong>${icon('ChartNoAxesColumn',18)}学习进度</strong><b>${Math.round(n/topics.length*100)}%</b></div>${meter(n,topics.length)}<small>已完成 ${n} / ${topics.length} 小节</small><span>查看学习计划 ${icon('ArrowRight',15)}</span></a>`;
}
function home(){
 const start=resumeTopic(),started=state.last||size(state.read);
 const to=!start?'quiz':started?'learn/'+start.key:'learn/'+LESSONS[0].id;
 return `<div class="hero"><div class="hero-copy"><div class="eyebrow"><i></i> NETWORK EXPLORER</div><h1>计算机网络知识全景指南</h1><p>跟随一次网页请求，探索从硬件连接到加密传输的全过程。</p><div class="actions"><a class="btn primary" href="#${to}">${!start?'复习测验':started?'继续学习':'开始学习'}${icon('ArrowRight',18)}</a><a class="btn" href="#lab/request">${icon('CirclePlay',19)}请求全流程演示</a></div></div>${networkScene()}</div>
 ${mapSection()}${section('热门实验',cta('lab','全部实验','ChevronRight'))}
 <div class="grid three">${group(['tcp','dns','tls'],(id,i)=>labCard(labBy(id),i))}</div>
 ${explorerBanner()}`;
}
function mapSection(){
 const v=state.mode;
 const controls=`<div class="seg">${group([['grid','LayoutGrid','卡片视图'],['map','Network','图谱视图'],['list','List','列表视图']],([id,i,t])=>ib(i,t,`data-view="${id}" aria-pressed="${v===id}"`,16))}</div>`;
 return `<section id="chapterMap">${section(`知识地图 <small>共 ${LESSONS.length} 章</small>`,controls)}${v==='map'?graph():`<div class="chapter-grid ${v}">${group(LESSONS,(ch,k)=>{
 const [i,name,desc,color]=chapters[k],n=numRead(ch);
 return `<article class="chapter card"><a href="#learn/${ch.id}">${badge(i,color,24)}<div><h3>${name}</h3><p>${desc}</p></div><div class="ch-meter">${meter(n,ch.topics.length)}<span>${n} / ${ch.topics.length} 节</span></div></a>${star('learn/'+ch.id)}</article>`;
 })}</div>`}</section>`;
}
function graph(){
 const node=k=>`<a href="#learn/${LESSONS[k].id}">${badge(chapters[k][0],chapters[k][3],19)}${chapters[k][1]}</a>`;
 return `<div class="card graph"><div>${node(0)}</div><div class="split">${node(1)}${node(2)}</div><div>${node(3)}</div><div class="split">${node(4)}${node(6)}</div><div>${node(5)}</div><div>${node(7)}</div>${ib('Expand','放大图谱','data-do="expand"')}</div>`;
}
function labCard(l,k){
 const row=chapters.find(a=>a[4].includes(l.id))||chapters[0];
 const [i,color]=({tcp:['ArrowLeftRight','blue'],dns:['Globe','teal'],tls:['Lock','purple'],packet:['Layers','cyan'],close:['ArrowLeftRight','orange'],compare:['Activity','purple'],request:['Route','blue']})[l.id]||[row[0],row[3]];
 return `<a class="card lab-tile" href="#lab/${l.id}">${badge(i,color)}<div><h3>${l.title}</h3><p>${l.desc}</p></div>${icon('ChevronRight',17)}</a>`;
}
function lab(){
 const l=labBy(param);
 if(!l)return heading('交互实验室','选择一个原理模拟，单步观察每次状态变化。',cta('explore','协议探索实验室'))+`<div class="grid three">${group(LABS,labCard)}</div>`+explorerBanner();
 return crumb('lab','交互实验室',l.title)+`<div class="actions beforelab"><select id="labSelect" aria-label="切换实验">${group(LABS,(x,k)=>`<option value="${x.id}" ${x===l?'selected':''}>${pad(k+1)} · ${x.title}</option>`)}</select>${star('lab/'+l.id)}${cta('explore','协议探索实验室')}</div><div id="demo"></div>`+relatedLab(l.id);
}
function relatedLab(id){
 return section('相关章节')+`<div class="actions">${group(chapters,(a,k)=>a[4].includes(id)?`<a class="btn" href="#learn/${LESSONS[k].id}">${icon(a[0],17)}${a[1]}</a>`:'')}</div>`;
}
function explorerBanner(){
 return `<a href="#explore" class="promo card">${badge('Waypoints','blue',25)}<div><h3>协议探索实验室 · Protocol Explorer</h3><p>切换网络图与时序图，逐包观察协议交互。</p></div>${icon('ArrowRight')}</a>`;
}

// Chapters share the same questions and bookmarks with the review screens.
const termsByName=new Map(TERMS.map((t,k)=>[t[0],k]));
const termRegex=new RegExp('\\b('+TERMS.map(t=>t[0].replaceAll('.','\\.')).sort((a,b)=>b.length-a.length).join('|')+')\\b','g');
const annotate=s=>esc(s).replace(termRegex,v=>`<a class="term" href="#terms/${termsByName.get(v)}" data-term="${termsByName.get(v)}">${v}</a>`);
const ul=arr=>'<ul>'+group(arr,a=>'<li>'+esc(a)+'</li>')+'</ul>';
// Per-topic destinations also work when the reader arrives directly from search.
const connections={
 basics:['lab/home code/lan','lab/enterprise','lab/model lab/packet','tools/bandwidth'],
 hardware:['lab/packet','lab/home','lab/enterprise','lab/home lab/cdn'],
 software:['lab/packet','code/tcp code/udp','code/websocket','code/nginx','code/docker'],
 transport:['code/lan lab/home','lab/dns code/dns','tools/subnet','lab/tcp lab/close code/tcp','lab/compare','lab/request/h3 code/udp','code/websocket code/fetch','tools/protocols tools/ports'],
 security:['code/hash','lab/crypto','lab/tls code/https','code/fetch','lab/enterprise'],
 journey:['lab/dns','lab/request/h2 lab/request/h3','lab/cdn code/curl','lab/request'],
 architecture:['code/http code/fetch','code/docker','lab/cdn code/nginx','lab/enterprise','code/monitor'],
 trouble:['lab/diagnose code/lan','lab/dns code/dns','code/monitor tools/bandwidth','lab/tls code/https','tools/ports','code/http code/curl']
};
const toolsById={subnet:'IPv4 子网计算器',bandwidth:'带宽与下载时间',ports:'常用端口速查',protocols:'网络协议速查'};
function topicLinks(t){
 const links=connections[LESSONS[t.ci].id]?.[t.j]?.split(' ')||[];
 return '<div class="actions topic-links">'+group(links,path=>{
  const [section,id,mode]=path.split('/');
  const label=section==='tools'?toolsById[id]:section==='code'?SAMPLES.find(s=>s.id===id).title:mode?'HTTP/'+mode.slice(1)+' 请求演示':labBy(id).title;
  return `<a class="chip" href="#${path}">${icon(section==='tools'?'Wrench':section==='code'?'CodeXml':'CirclePlay',15)}${esc(label)}</a>`;
 })+'</div>';
}
function flow(steps,topology=false){
 return `<div class="flowbox"><div class="flow ${topology?'topology':''}">${group(steps,(s,j)=>(j?`<span>${icon(topology?'ArrowLeftRight':'ArrowRight',16)}</span>`:'')+`<strong>${esc(s)}</strong>`)}</div>${ib('Expand','放大流程图','data-do="expand"',16)}</div>`;
}
const table=rows=>rows?.length?`<div class="tablewrap"><table>${group(rows,(row,j)=>'<tr>'+group(row,s=>j?'<td>'+annotate(s)+'</td>':'<th>'+esc(s)+'</th>')+'</tr>')}</table></div>`:'';
function quizBox(t){
 const [q,opts,a,reason]=t.quiz,chosen=state.answers[t.key],has=Number.isInteger(chosen);
 return `<div class="quiz-box" data-quiz="${t.key}"><strong>${esc(q)}</strong>
 ${group(opts,(opt,i)=>`<button data-answer="${i}" class="answer ${has&&i===a?'right':chosen===i?'wrong':''}" ${has?'disabled':''}><span>${'ABCD'[i]}</span>${esc(opt)}${has&&i===a?icon('Check',16):''}</button>`)}
 ${has?`<div class="feedback" role="status"><b>${chosen===a?'回答正确':'正确答案为 '+ 'ABCD'[a]}</b>　${esc(reason)}</div><button class="textlink" data-do="retry">${icon('RotateCcw',15)}再试一次</button>`:''}</div>`;
}
const readBtn=t=>`<button data-read="${t.key}" aria-pressed="${!!state.read[t.key]}" class="btn ${state.read[t.key]?'done':'primary'}">${icon('CircleCheck',17)}${state.read[t.key]?'已完成本节':'标记为已学'}</button>`;
function topic(t){
 return `<article class="card topic" id="topic-${t.j}" data-key="${t.key}">
 <div class="row"><h2><span class="num">${pad(t.j+1)}</span>${esc(t.title)}</h2>${star('learn/'+t.key)}</div>
 <div class="summary">${annotate(t.summary)}</div>
 <details open><summary>场景与原理</summary><p>${annotate(t.why)}</p><p class="analogy">${icon('Lightbulb',18)}<span>${annotate(t.analogy)}</span></p>
 ${group(t.detail,s=>'<p>'+annotate(s)+'</p>')}${table(t.table)}${flow(t.steps)}</details>
 <details open><summary>动手观察</summary>${lessonCode(t.example)}<p class="caution"><b>容易忽略的细节</b>　${annotate(t.pitfall)}</p>${topicLinks(t)}</details>
 <details open><summary>随堂练习</summary>${quizBox(t)}</details>
 <div class="row end-topic">${link(t.url,t.source)}${readBtn(t)}</div></article>`;
}
function learn(){
 const ci=LESSONS.findIndex(l=>l.id===param);
 if(ci===-1)return heading('网络知识库','选择一个章节，或在图谱中查看章节之间的联系。',cta('plan','八周学习计划'))+mapSection()+section('章节目录')+`<div class="grid two">${group(LESSONS,(ch,k)=>`<div class="card pad"><a href="#learn/${ch.id}"><h3><span class="num">${pad(k+1)}</span>${ch.title}</h3></a>${group(ch.topics,(t,j)=>`<a class="indexrow" href="#learn/${ch.id}/${j}">${esc(t.title)}${icon(state.read[ch.id+'/'+j]?'CircleCheck':'ChevronRight',15)}</a>`)}</div>`)}</div>`;
 const ch=LESSONS[ci],ts=topics.filter(t=>t.ci===ci),related=chapters[ci],after=LESSONS[ci+1];
 return crumb('learn','网络知识库','第 '+pad(ci+1)+' 章')+heading(ch.title,ch.intro,`<div class="actions">${star('learn/'+ch.id)}${ib('Printer','打印本章或保存为 PDF','data-do="print"')}</div>`)+
 `<div class="reader"><div class="article-body"><div class="actions article-links">${group(related[4],id=>`<a class="chip" href="#lab/${id}">${icon('CirclePlay',16)}${labBy(id).title}</a>`)}<a class="chip" href="#code/${related[5]}">${icon('CodeXml',16)}示例代码</a></div>
 ${group(ts,topic)}
 ${explorerBanner()}
 <div class="row nextrow">${cta('quiz/'+ch.id,'本章测验')}${after?cta('learn/'+after.id,'下一章 · '+after.title):cta('project','开始实战')}</div></div>
 <aside class="outline"><h3>${icon('List',16)}本章目录</h3>${group(ts,t=>`<a href="#learn/${t.key}" data-anchor="${t.j}">${esc(t.title)}<i>${state.read[t.key]?icon('CircleCheck',14):''}</i></a>`)}
 <hr>${cta('quiz/'+ch.id,'章节测验')}${cta('explore','协议探索实验室')}<button class="textlink" data-do="fold">折叠全部小节</button></aside></div>`;
}
function quizPage(){
 const ts=topics.filter(t=>LESSONS[t.ci].id===param),score=rows=>rows.filter(t=>state.answers[t.key]===t.quiz[2]).length;
 const count=ts.filter(t=>Number.isInteger(state.answers[t.key])).length;
 if(ts.length)return crumb('quiz','章节测验',chapters[ts[0].ci][1])+heading(chapters[ts[0].ci][1]+'测验',`已答 ${count} / ${ts.length} 题，答对 ${score(ts)} 题。答案会同步到对应小节。`,cta('learn/'+param,'复习本章'))+
 `<div class="grid">${group(ts,t=>`<section class="card pad"><div class="row"><span class="num">第 ${t.j+1} 题</span>${cta('learn/'+t.key,'查看知识点')}</div>${quizBox(t)}</section>`)}</div>`;
 return heading('章节测验',`共 ${topics.length} 道练习，已答对 ${score(topics)} 道。选择章节开始答题，答错后可查看解析并重试。`)+
 `<div class="grid two">${group(LESSONS,(l,k)=>`<a class="card pad" href="#quiz/${l.id}"><div class="row"><h3>${l.title}</h3>${icon('ChevronRight',16)}</div><p>已答对 ${score(topics.filter(t=>t.ci===k))} / ${l.topics.length} 题</p>${meter(score(topics.filter(t=>t.ci===k)),l.topics.length)}</a>`)}</div>`;
}
function syntax(line){
 const rx=/(#[^!].*$|\/\/.*$)|("[^"]*"|'[^']*')|(\b(?:const|let|var|async|await|function|return|new|def|if|else|elif|for|in|try|with|as|import|from|except|finally|raise|class|while|True|False|None|print|server|listen|location|proxy_pass|services|ports|image|curl|echo|python|node)\b)|(\b\d+\b)/g;
 let start=0,out='';
 for(const m of line.matchAll(rx)){out+=esc(line.slice(start,m.index))+`<span class="syn-${m[1]?'comment':m[2]?'str':m[3]?'key':'num'}">${esc(m[0])}</span>`;start=m.index+m[0].length}
 return out+esc(line.slice(start));
}
function lessonCode(code){
 const lines=code.split('\n');
 if(lines.every(line=>line.includes('  ·  '))){
  return group(lines,line=>codeBox(...line.split('  ·  ')));
 }
 if(code.startsWith('curl ')&&code.includes('/dev/null')){
  return codeBox('Linux / macOS',code)+codeBox('Windows PowerShell',code.replace('curl ','curl.exe ').replace('/dev/null','NUL'));
 }
 return codeBox('示例',code);
}
function codeBox(name,code,download=false){
 return `<div class="codebox"><div class="code-head"><strong>${esc(name)}</strong><div>${download?ib('Download','下载源文件','data-do="download"',16):''}${ib('Copy','复制代码','data-do="copy"',16)}${ib('ChevronUp','折叠或展开代码','data-do="collapse" aria-expanded="true"',17)}</div></div>
 <pre tabindex="0"><code>${code.split('\n').map(s=>'<span class="ln">'+syntax(s)+'</span>').join('\n')}</code></pre></div>`;
}
function codePage(){
 const s=SAMPLES.find(x=>x.id===param);
 if(!s)return heading('编程实践','每个案例都提供可复制和下载的源文件。先阅读运行环境，再在本机终端执行。')+
 `<div class="grid three">${group(SAMPLES,o=>`<a class="card pad" href="#code/${o.id}"><div class="row"><span class="label">${esc(o.lang)}</span>${icon('ArrowUpRight',17)}</div><h3>${esc(o.title)}</h3><p>${esc(o.goal)}</p></a>`)}</div>`;
 return crumb('code','编程实践',s.lang)+heading(s.title,s.goal,star('code/'+s.id))+
 `<div class="paper card pad"><h2>环境与原理</h2><p>${annotate(s.env)}</p><p>${annotate(s.concept)}</p>${flow(s.flow)}
 <h2>源文件</h2>${group(s.files,f=>codeBox(f.name,f.code,true))}
 <h2>运行步骤</h2><ol>${group(s.steps,a=>`<li>${esc(a)}</li>`)}</ol>
 <h3>预期输出</h3><pre class="output">${esc(s.output)}</pre><h2>关键代码</h2>${ul(s.notes)}<h2>常见错误</h2>${ul(s.errors)}
 <h2>扩展练习</h2><p>${esc(s.exercise)}</p>${cta('project','查看实践项目')}</div>`;
}
function checks(id,items){
 return group(items,(v,k)=>`<label class="check"><input type="checkbox" data-task="${id}-${k}" ${state.done[id+'-'+k]?'checked':''}><span>${esc(v)}</span></label>`);
}
const countTasks=(id,items)=>items.filter((_,j)=>state.done[id+'-'+j]).length;
function projects(){
 const i=/^[1-9]\d*$/.test(param)?Number(param)-1:-1,p=PROJECTS[i];
 if(!p)return heading('实战项目','从搭建家庭局域网开始，逐步完成七个项目。按任务推进，并用验收清单检查结果。',cta('plan','八周计划'))+
 `<div class="grid two">${group(PROJECTS,(x,k)=>`<a href="#project/${k+1}" class="card pad"><div class="row"><span class="label">项目 ${pad(k+1)} · ${esc(x.level)}</span><small>${esc(x.time)}</small></div><h3>${esc(x.title)}</h3><p>${esc(x.goal)}</p>${meter(countTasks('p'+k,x.tasks),x.tasks.length)}</a>`)}</div>`;
 const s=SAMPLES.find(x=>x.id===p.sample);
 return crumb('project','实战项目',p.level+' · '+p.time)+heading(p.title,p.goal,star('project/'+param))+
 `<div class="paper card pad"><h2>准备工作</h2><p><b>前置知识　</b>${esc(p.prereq)}</p><p><b>技术选型　</b>${esc(p.stack)}</p>
 <h2>网络拓扑</h2>${flow(p.topology,true)}<h2>系统架构</h2>${flow(p.architecture)}
 <h2>项目目录</h2><pre class="output">${esc(p.tree)}</pre><h2>开发任务</h2>${checks('p'+i,p.tasks)}
 <div class="section-head"><h2>核心实现</h2>${cta('code/'+s.id,'查看运行说明')}</div>
 ${group(s.files,f=>codeBox(f.name,f.code,true))}${i===3?cta('code/nginx','Nginx 配置与反向代理操作步骤'):''}<h2>验收清单</h2>${checks('verify'+i,p.checks)}
 <h2>常见问题</h2>${ul(p.faq)}<h2>拓展方向</h2><p>${esc(p.extend)}</p>
 ${i<PROJECTS.length-1?cta('project/'+(i+2),'下一个项目'):cta('plan','回顾学习成果')}</div>`;
}
function plan(){
 const chapterForWeek=[0,3,5,4,3,6,7,5];
 const total=WEEKS.reduce((a,w)=>a+w.tasks.length,0),n=WEEKS.reduce((a,w,k)=>a+countTasks('w'+k,w.tasks),0);
 return heading('八周学习计划',`已完成 ${n} / ${total} 项计划任务。每周记录一个可以复现的学习成果。`,ib('Printer','打印计划','data-do="print"'))+
 `<div class="road">${group(WEEKS,(w,k)=>`<div class="week"><b>${pad(k+1)}</b><section class="card pad"><div class="row"><h2>${esc(w.title)}</h2><small>${countTasks('w'+k,w.tasks)} / ${w.tasks.length}</small></div>
 ${checks('w'+k,w.tasks)}<textarea rows="2" aria-label="第 ${k+1} 周成果" data-memo="${k}" placeholder="记录本周成果、遇到的问题和解决方法…">${esc(state.memo[k])}</textarea>
 <div class="actions">${cta('learn/'+LESSONS[chapterForWeek[k]].id,chapters[chapterForWeek[k]][1])}${k<7?cta('project/'+(k+1),'项目 '+(k+1)):cta('project','全部项目')}</div></section></div>`)}</div>`;
}

// Protocols are grouped by their role, including protocols that span layers.
const protocolRows=[
 ['Ethernet','链路','以太网帧','hardware/0'],
 ['Wi-Fi','链路','无线局域网帧','hardware/1'],
 ['ARP','邻居解析','本地链路','hardware/0'],
 ['NDP','邻居发现','ICMPv6','hardware/0'],
 ['IPv4','网际','链路层','transport/2'],
 ['IPv6','网际','链路层','transport/2'],
 ['ICMP','网络控制','IP','trouble/2'],
 ['TCP','传输','IP','transport/3'],
 ['UDP','传输','IP','transport/5'],
 ['QUIC','传输','UDP，集成 TLS','transport/5'],
 ['DHCP','配置','UDP','transport/0'],
 ['DNS','名称解析','常见为 UDP 或 TCP','transport/1'],
 ['TLS','安全','常见为 TCP','security/2'],
 ['HTTP/1.1','网页','TCP','journey/1','以文本起始行和字段描述消息，连接可连续复用。'],
 ['HTTP/2','网页','TCP','journey/1','在同一连接上交错传输多个流的二进制帧。'],
 ['HTTP/3','网页','QUIC','journey/1','将 HTTP 语义映射到 QUIC 流，避免 TCP 字节流层面的跨流等待。'],
 ['HTTPS','网页','TLS 或 QUIC','security/2'],
 ['WebSocket','实时消息','常见为 TCP','transport/6'],
 ['SSE','实时消息','HTTP','transport/6'],
 ['SSH','远程管理','TCP','transport/7'],
 ['FTP','文件传输','TCP','transport/7'],
 ['SFTP','文件传输','SSH','transport/7'],
 ['FTPS','文件传输','FTP 与 TLS','transport/7'],
 ['SMTP','邮件','TCP','transport/7'],
 ['IMAP','邮件','TCP','transport/7'],
 ['MQTT','消息','常见为 TCP','transport/7'],
 ['gRPC','远程调用','常见为 HTTP/2','transport/7']
].map(([name,group,via,key,note])=>({name,group,via,key,note:note||TERMS[termsByName.get(name)][2]}));
function toolbox(){
 return heading('网络工具箱','本地计算地址范围与下载时间，按用途对照协议、查询端口。')+
 `<nav class="actions tool-index" aria-label="工具目录">${group(Object.entries(toolsById),([id,title])=>`<a class="chip" href="#tools/${id}">${title}</a>`)}</nav><div id="toolkit"></div>
 <section class="card pad" id="protocols"><h2>网络协议速查</h2><p>按用途对照常见组合。实际承载方式和端口可因版本、部署而变化。</p>
 <div class="searchline"><span>${icon('Search')}</span><input type="search" id="protocolFilter" placeholder="如 网页、QUIC、邮件" aria-label="筛选协议"></div>
 <div class="tablewrap"><table><thead><tr><th>协议或技术</th><th>用途</th><th>常见承载或形式</th><th>工作方式</th><th>详解</th></tr></thead>
 <tbody>${group(protocolRows,r=>`<tr><th scope="row">${esc(r.name)}</th><td>${r.group}</td><td>${esc(r.via)}</td><td>${esc(r.note)}</td><td><a class="textlink" href="#learn/${r.key}" aria-label="学习 ${r.name}">学习${icon('ArrowRight',14)}</a></td></tr>`)}</tbody></table></div>
 <p id="noProtocol" hidden>没有匹配的协议，可尝试其他名称或用途。</p>
 <div class="actions">${link('https://www.rfc-editor.org/rfc/rfc1122.html','互联网分层')}${link('https://www.rfc-editor.org/rfc/rfc9000.html','QUIC')}${link('https://www.rfc-editor.org/rfc/rfc9114.html','HTTP/3')}</div></section>`;
}
function terms(){
 const focus=TERMS[param];
 return heading('术语速查',`收录 ${TERMS.length} 个术语。按缩写、英文全称或中文含义筛选。`,cta('tools/protocols','协议对照表'))+
 `<div class="searchline card">${icon('Search')}<input id="glossary" aria-label="筛选术语" placeholder="如 DNS、域名、传输…"></div><div id="definitions" class="grid two">${group([...TERMS].sort((a,b)=>a[0].localeCompare(b[0])),t=>`<section class="card pad definition ${t===focus?'selected':''}" id="term-${TERMS.indexOf(t)}"><h3>${esc(t[0])}</h3><small>${esc(t[1])}</small><p>${esc(t[2])}</p>${cta('learn/'+t[3],'相关章节')}</section>`)}</div><p id="noDef" hidden>未找到术语，请换个关键词。</p>`;
}
function resources(){
 return heading('学习资源','按学习阶段查阅原始规范和工具文档。外部资源需联网，在新标签页打开。')+explorerBanner()+
 section('官方文档与教程')+`<div class="grid two">${group(REFERENCES,([name,level,desc,url,i],k)=>`<a class="card pad ${param===String(k)?'selected':''}" id="resource-${k}" target="_blank" rel="noopener noreferrer" href="${url}"><div class="row">${badge(i)}<small>${level}　${icon('ExternalLink',15)}</small></div><h3>${name}</h3><p>${desc}</p></a>`)}</div>`;
}
function explore(){
 return crumb('lab','交互实验室','协议探索实验室')+heading('Protocol Explorer','在外部演示站的中文协议列表中选择 HTTP。用“单步”跟随一个包，在“网络”和“时序”之间切换，再核对下方的源地址、目的地址和协议信息。')+
 `<section class="card pad paper"><div class="actions"><a class="btn primary" href="${EXPLORER}" target="_blank" rel="noopener noreferrer">打开 Protocol Explorer ${icon('ExternalLink',16)}</a>${cta('lab/request','在本地模拟网页请求')}</div>
 <p>外部站点会在新窗口打开，需要联网。图中的报文与时间是教学示例。也可以展开下方问题，使用对应的离线实验。</p>
 <h2>带着问题观察</h2>${group([
 ['HTTP','在请求 GET / 之前，客户端先后联系了谁？','在首次访问的演示里，解析器先返回地址。随后客户端与目标服务器完成 TCP 握手，再发送 HTTP 请求。','request'],
 ['TCP','哪一个报文既有 SYN 又有 ACK？','服务端对首次 SYN 的响应同时确认了客户端的序列号，并给出自己的初始序列号。','tcp'],
 ['HTTPS','浏览器何时能够发送受保护的请求？','观察首次完整握手。在常见的 TLS 1.3 证书模式下，客户端验证证书和握手，发送自己的 Finished 后，即可使用应用流量密钥。','tls'],
 ['QUIC','为什么没有独立的 TCP 握手？','QUIC 基于 UDP，传输参数与 TLS 握手集成在 QUIC 建连过程中。在本地 HTTP/3 演示中观察第 8 和第 9 步。','request/h3']
 ],([prot,q,a,id])=>`<details><summary>${prot}　${q}</summary><p>${a}</p>${cta('lab/'+id,'用离线实验复现')}</details>`)}</section>`;
}
const catalog=[];
function index(){
 function words(data){
  if(Array.isArray(data))return data.map(words).join(' ');
  if(data&&typeof data==='object')return Object.values(data).map(words).join(' ');
  return typeof data==='string'?data:'';
 }
 function add(to,name,tag,data){catalog.push({to,name,tag,text:words(data).toLowerCase()})}
 navs.forEach(([path,,name])=>add(path,name,'导航',name));
 LESSONS.forEach((ch,k)=>add('learn/'+ch.id,ch.title,'章节',ch.intro+chapters[k][1]));
 topics.forEach(t=>add('learn/'+t.key,t.title,chapters[t.ci][1],t));
 LABS.forEach(l=>add('lab/'+l.id,l.title,'交互实验',l.desc));
 SAMPLES.forEach(s=>add('code/'+s.id,s.title,'编程实践',s));
 PROJECTS.forEach((p,i)=>add('project/'+(i+1),p.title,'实战项目',p));
 TERMS.forEach((t,i)=>add('terms/'+i,t[0]===t[1]?t[0]:t[0]+' · '+t[1],'术语',t[2]));
 REFERENCES.forEach((t,i)=>add('resources/'+i,t[0],'学习资源',t));
 add('plan','八周学习计划','计划','任务 进度 成果 笔记');
 WEEKS.forEach((w,i)=>add('plan/'+i,'第 '+(i+1)+' 周 · '+w.title,'每周任务',w.tasks));
 add('saved','我的收藏','导航','收藏夹 书签');
 add('explore','Protocol Explorer 协议探索实验室','外部演示','协议时序图 数据包流');
 for(const [key,title] of Object.entries(toolsById))add('tools/'+key,title,'网络工具',key==='subnet'?'CIDR 地址 掩码 网络前缀 广播地址':title);
 for(const port of new Set(PORTS.map(row=>row[0]))){
  const entries=PORTS.filter(row=>row[0]===port);
  add('tools/ports/'+port,port+' · '+entries.map(row=>row[2]).join(' / '),'端口',entries);
 }
 protocolRows.forEach((r,i)=>add('tools/protocols/'+i,r.name,'协议对照',[r.group,r.via,r.note]));
 add('lab/request/h3','HTTP/3 · QUIC 请求演示','交互实验','UDP TLS 1.3');
}
function resultsFor(query){
 const val=query.trim().toLowerCase();
 if(!val)return catalog.filter(x=>['lab/tcp','lab/dns','lab/request','learn/security','plan','explore'].includes(x.to));
 const parts=val.split(/\s+/);
 const score=x=>{
  const name=x.name.toLowerCase(),tag=x.tag.toLowerCase();
  if(x.tag==='端口'&&/^\d+$/.test(val))return x.to==='tools/ports/'+val?7:0;
  if(x.to==='tools/ports/'+val||name===val)return 6;
  if(name.startsWith(val))return 5;
  if(name.includes(val))return 4;
  if(tag.includes(val))return 3;
  if(x.text.includes(val))return 2;
  return parts.every(p=>(name+' '+tag+' '+x.text).includes(p))?1:0;
 };
 return catalog.map(x=>[x,score(x)]).filter(a=>a[1]).sort((a,b)=>b[1]-a[1]).map(a=>a[0]);
}
function resultRow(x,saved=false){
 return `<div class="result"><a href="#${x.to}"><span>${esc(x.tag)}</span>${esc(x.name)}${saved?'':icon('ChevronRight',15)}</a>${saved?star(x.to):''}</div>`;
}
function saved(){
 const rows=catalog.filter(item=>state.stars[item.to]);
 return heading('我的收藏',`共 ${rows.length} 项。收藏保存在当前浏览器中。`)+
 (rows.length?`<div class="card results">${group(rows,x=>resultRow(x,true))}</div>`:`<div class="card empty">${badge('Bookmark')}<h2>还没有收藏</h2><p>在章节、实验或代码页面点击书签，即可在此快速找回。</p>${cta('learn','浏览知识库')}</div>`);
}
function openDialog(html,label,cls=''){
 modal.className=cls;modal.setAttribute('aria-label',label);
 modal.innerHTML=`<div class="modal-head"><h2>${label}</h2>${ib('X','关闭','data-do="dismiss"')}</div>${html}`;
 modal.showModal();
}
function search(){
 openDialog(`<div class="searchline">${icon('Search',20)}<input type="search" id="query" autocomplete="off" aria-label="输入搜索词" placeholder="搜索知识点、协议、实验或代码…"></div><div id="hits" class="results"></div>`,'全站搜索');
 const q=$('#query'), hits=$('#hits');
 function update(){
 const val=q.value.trim().toLowerCase();
 const rows=resultsFor(val);
 hits.scrollTop=0;
 hits.innerHTML=`<small>${val?'找到 '+rows.length+' 项':'常用入口'}</small>`+group(rows,x=>resultRow(x))+(rows.length?'':'<p>没有匹配结果，试试 TCP 或网络。</p>');
 }
 q.oninput=update;update();q.focus();
 modal.onkeydown=e=>{
 if(e.isComposing||!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;
 const items=$$('a',hits),i=items.indexOf(document.activeElement);
 if(e.key==='Enter'){if(document.activeElement===q)items[0]?.click();return}
 e.preventDefault();(items[i+(e.key==='ArrowDown'?1:-1)]||q).focus();
 };
}
function profile(){
 openDialog(`<p>已学 ${size(state.read)} 节，答对 ${topics.filter(t=>state.answers[t.key]===t.quiz[2]).length} 道题，收藏 ${size(state.stars)} 项。</p>
 <div class="actions">${cta('plan','我的学习计划')}${cta('saved','我的收藏')}</div>
 <p>${damaged?'浏览器里的旧记录格式异常，尚未覆盖。当前进度仅在本页保留，可先导出，再导入有效备份恢复自动保存。':storageOK?'进度仅存放在当前浏览器。切换设备、入口文件或清除网站数据可能影响记录，请提前备份。':'本地存储不可用，请在关闭前导出记录。'}</p>
 <div class="actions"><button class="btn" data-do="backup">导出学习记录</button><button class="btn" data-do="import">导入记录</button><input hidden id="importFile" type="file" accept="application/json,.json"></div><div id="restore" role="status"></div>`,'我的学习');
}
// Accept v1 backups from the original release as well as the current settings.
function parseState(obj){
 const valid=emptyState();
 const isRecord=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 if(!isRecord(obj))throw Error('invalid record');
 const taskKeys=new Set();
 function addKeys(prefix,rows){rows.forEach((_,j)=>taskKeys.add(prefix+'-'+j))}
 PROJECTS.forEach((p,k)=>{addKeys('p'+k,p.tasks);addKeys('verify'+k,p.checks)});
 WEEKS.forEach((w,k)=>addKeys('w'+k,w.tasks));
 const rules={
  read:(key,v)=>v===true&&topics.some(t=>t.key===key),
  stars:(key,v)=>v===true&&catalog.some(x=>x.to===key),
  answers:(key,v)=>Number.isInteger(v)&&v>=0&&topics.some(t=>t.key===key&&v<t.quiz[1].length),
  memo:(key,v)=>WEEKS.some((_,k)=>String(k)===key)&&typeof v==='string',
  done:(key,v)=>taskKeys.has(key)&&typeof v==='boolean'
 };
 for(const [field,accept] of Object.entries(rules)){
  if(!isRecord(obj[field]))throw Error(field);
  for(const [key,value] of Object.entries(obj[field])){
   if(!accept(key,value))throw Error(field);
   valid[field][key]=value;
  }
 }
 if(topics.some(t=>t.key===obj.last))valid.last=obj.last;
 if(['grid','map','list'].includes(obj.mode))valid.mode=obj.mode;
 if(obj.theme==='dark')valid.theme='dark';
 valid.compact=obj.compact===true;
 return valid;
}
function parseBackup(raw){
 const backup=JSON.parse(raw);
 if(backup?.type!==STORE)throw Error('invalid file');
 return parseState(backup.data);
}
async function restore(file){
 const status=$('#restore');
 if(!file||!status)return;
 status.textContent='正在校验备份…';
 try{
 const valid=parseBackup(await file.text());
 if(!status.isConnected)return;
 status.innerHTML=`<p>备份含 ${size(valid.read)} 个已学小节、${Object.keys(valid.answers).length} 道已答题和 ${size(valid.memo)} 条周记。恢复会替换本地进度、阅读位置、答题、收藏、笔记与显示偏好。</p><button class="btn primary">确认恢复</button>`;
 $('button',status).onclick=()=>{
  state=valid;damaged=false;save();modal.close();
  if(location.hash==='#home')render();else location.hash='home';
  toast(storageOK?'已恢复学习记录':'记录已载入，浏览器未能持久保存');
 };
 }catch{status.textContent='备份格式或内容无效，本地进度未更改。请选择 NetLab 导出的 JSON 文件。'}
}
function download(name,code){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([code],{type:'text/plain;charset=utf-8'}));
 a.href=url;a.download=name.split('/').pop();a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function copy(code){
 try{await navigator.clipboard.writeText(code);toast('代码已复制')}
 catch{const a=document.createElement('textarea');a.value=code;document.body.append(a);a.select();const ok=document.execCommand('copy');a.remove();toast(ok?'代码已复制':'请选中代码手动复制')}
}
function position(){
 const y=scrollY,h=document.documentElement.scrollHeight-innerHeight;
 $('#backTop').hidden=y<420;$('#reading').style.width=(h>0&&route==='learn'&&param?100*y/h:0)+'%';
 if(route==='learn'&&param){
 const articles=$$('.topic'),here=articles.filter(a=>a.getBoundingClientRect().top<165).pop()||articles[0];
 if(!here)return;
 $$('[data-anchor]').forEach(a=>a.classList.toggle('on','topic-'+a.dataset.anchor===here.id));
 if(state.last!==here.dataset.key){state.last=here.dataset.key;save()}
 }
}
const pages={home,learn,lab,code:codePage,project:projects,quiz:quizPage,plan,terms,resources,saved,explore,tools:toolbox};
function focusLinkTarget(){
 if(!param)return;
 if(route==='learn'&&part){
  const article=document.getElementById('topic-'+part);
  if(article){
   $$('details',article).forEach(item=>item.open=true);
   updateFold();
  }
  return article;
 }
 if(route==='terms'){
  const entry=document.getElementById('term-'+param);
  if(entry?.hidden){$('#glossary').value='';$('#glossary').dispatchEvent(new Event('input',{bubbles:true}))}
  return entry;
 }
 if(route==='plan'&&/^\d+$/.test(param))return $$('.week')[Number(param)];
 if(route==='resources')return document.getElementById('resource-'+param);
 if(route==='tools'&&Object.hasOwn(toolsById,param)){
  if(part&&/^\d+$/.test(part)){
   const input=param==='ports'?$('#ports input[name=query]'):param==='protocols'?$('#protocolFilter'):null;
   if(input){
    if(param==='ports')$('#ports select').value='0';
    input.value=param==='ports'?part:protocolRows[Number(part)]?.name||'';
    input.dispatchEvent(new Event('input',{bubbles:true}));
   }
  }
  return document.getElementById(param);
 }
}
function jump(){
 const target=focusLinkTarget();
 if(target){
  if(!target.hasAttribute('href'))target.tabIndex=-1;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'start'});
 }else scrollTo(0,0);
 position();
}
function render(keep=false){
 window.stopLab?.();modal.close();$('#termTip').hidden=true;
 document.body.classList.remove('show-nav');
 const old=route;
 [route,param='',part='']=(location.hash.slice(1)||'home').split('/');
 if(!Object.hasOwn(pages,route))route='home';
 if(old!==route)navOpen=route==='learn';
 header();nav();
 main.innerHTML=pages[route]();
 if($('#demo'))mountLab($('#demo'),param,part==='h3'?2:part==='h2'?1:0);
 if($('#toolkit'))mountTools($('#toolkit'));
 document.title=(route==='home'?'计算机网络知识全景指南':$('h1',main)?.textContent||labBy(param)?.title||'学习空间')+' · NetLab';
 if(!keep){main.focus({preventScroll:true});jump()}else position();
}
function toggleStar(b){
 const key=b.dataset.star;
 if(state.stars[key])delete state.stars[key];else state.stars[key]=true;
 save();toast(state.stars[key]?'已加入我的收藏':'已取消收藏');
 if(route==='saved')render(true);else{b.setAttribute('aria-pressed',!!state.stars[key]);b.title=state.stars[key]?'取消收藏':'收藏';b.setAttribute('aria-label',b.title)}
}
function setRead(b){
 const key=b.dataset.read,t=topics.find(x=>x.key===key);
 if(state.read[key])delete state.read[key];else state.read[key]=true;
 save();nav();b.outerHTML=readBtn(t);
 const tick=$('[data-anchor="'+t.j+'"] i');if(tick)tick.innerHTML=state.read[key]?icon('CircleCheck',14):'';
 toast(state.read[key]?'已完成本节，进度已更新':'已恢复为未学习');
}
function attempt(b){
 const block=b.closest('[data-quiz]'),key=block.dataset.quiz;
 if(b.dataset.answer!==undefined)state.answers[key]=+b.dataset.answer;else delete state.answers[key];
 save();
 block.outerHTML=quizBox(topics.find(t=>t.key===key));
 if(route==='quiz'){
  const questions=topics.filter(t=>LESSONS[t.ci].id===param);
  const count=questions.filter(t=>Number.isInteger(state.answers[t.key])).length;
  const right=questions.filter(t=>t.quiz[2]===state.answers[t.key]).length;
  $('.page-head p').textContent=`已答 ${count} / ${questions.length} 题，答对 ${right} 题。答案会同步到对应小节。`;
 }
}

document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]'),b=e.target.closest('button');
 if(a){
 if(a.classList.contains('skip')){e.preventDefault();main.focus();return}
 modal.close();document.body.classList.remove('show-nav');
 if(a.hash===location.hash){e.preventDefault();if(route==='lab'&&part)render();else jump()}
 return;
 }
 if(e.target===$('#veil'))document.body.classList.remove('show-nav');
 if(!b)return;
 const d=b.dataset;
 if(d.star)return toggleStar(b);
 if(d.read)return setRead(b);
 if('answer'in d||d.do==='retry')return attempt(b);
 if(d.view){state.mode=d.view;save();$('#chapterMap').outerHTML=mapSection();return}
 const box=b.closest('.codebox');
 switch(d.do){
 case 'menu': if(small.matches)document.body.classList.toggle('show-nav');else{state.compact=!state.compact;save();document.body.classList.toggle('compact',state.compact)}break;
 case 'sub':navOpen=!navOpen;nav();break;
 case 'theme':state.theme=state.theme==='dark'?'light':'dark';save();header();position();break;
 case 'search':search();break;
 case 'profile':profile();break;
 case 'dismiss':modal.close();break;
 case 'backup':download('netlab-progress.json',JSON.stringify({type:STORE,data:state},null,2));break;
 case 'import':$('#restore').replaceChildren();$('#importFile').value='';$('#importFile').click();break;
 case 'expand':openDialog(b.parentElement.outerHTML,'放大查看','zoom');break;
 case 'print':window.print();break;
 case 'collapse':{const pre=$('pre',box);pre.hidden=!pre.hidden;b.innerHTML=icon(pre.hidden?'ChevronDown':'ChevronUp',17);b.setAttribute('aria-expanded',!pre.hidden);break}
 case 'copy':copy($('code',box).textContent);break;
 case 'download':download($('strong',box).textContent,$('code',box).textContent);break;
 case 'fold':{
 const shouldOpen=!$('.topic details[open]');
 $$('.topic details').forEach(x=>x.open=shouldOpen);updateFold();break}
 }
});
function updateFold(){
 const button=$('[data-do=fold]');
 if(button)button.textContent=$('.topic details[open]')?'折叠全部小节':'展开全部小节';
}
main.addEventListener('toggle',e=>{
 if(e.target.matches('.topic details')){updateFold();position()}
},true);
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.id==='labSelect')location.hash='lab/'+el.value;
 if(el.id==='importFile')restore(el.files[0]);
 if(el.dataset.task){
 state.done[el.dataset.task]=el.checked;save();
 if(route==='plan'){
 const card=el.closest('.card');
 $('small',card).textContent=$$('input:checked',card).length+' / '+$$('input',card).length;
 $('.page-head p').textContent='已完成 '+$$('.week input:checked').length+' / '+$$('.week input').length+' 项计划任务。每周记录一个可以复现的学习成果。';
 }
 }
});
document.addEventListener('input',e=>{
 const el=e.target;
 if('memo'in el.dataset){state.memo[el.dataset.memo]=el.value;save()}
 if(el.id==='glossary'){
 $$('.definition').forEach(x=>x.hidden=!x.textContent.toLowerCase().includes(el.value.trim().toLowerCase()));
 $('#noDef').hidden=!!$('.definition:not([hidden])');
 }
 if(el.id==='protocolFilter'){
 const table=$('#protocols .tablewrap');table.scrollTop=0;table.scrollLeft=0;
 const terms=el.value.trim().toLowerCase().split(/\s+/);
 $$('#protocols tbody tr').forEach((row,i)=>{
  const {name,group,via,note}=protocolRows[i];
  const corpus=[name,group,via,note].join(' ').toLowerCase();
  row.hidden=!terms.every(t=>corpus.includes(t));
 });
 $('#noProtocol').hidden=!!$('#protocols tbody tr:not([hidden])');
 }
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')document.body.classList.remove('show-nav');
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!modal.open)search()}
});
const tip=$('#termTip');
function showTerm(e){
 const el=e.target.closest?.('.term');if(!el)return;
 const [short,long,meaning]=TERMS[el.dataset.term],r=el.getBoundingClientRect();
 tip.innerHTML=`<strong>${esc(short)} · ${esc(long)}</strong><br>${esc(meaning)}`;tip.hidden=false;
 tip.style.left=Math.max(10,Math.min(innerWidth-tip.offsetWidth-12,r.left-10))+'px';
 tip.style.top=(r.bottom+tip.offsetHeight+15>innerHeight?r.top-tip.offsetHeight-8:r.bottom+8)+'px';
}
['mouseover','focusin'].forEach(ev=>document.addEventListener(ev,showTerm));
['mouseout','focusout'].forEach(ev=>document.addEventListener(ev,()=>tip.hidden=true));
modal.addEventListener('close',()=>{modal.onkeydown=null;modal.innerHTML=''});
modal.addEventListener('click',e=>{
 if(e.target!==modal)return;
 const r=modal.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
});
$('#backTop').onclick=()=>scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
let printDetails=null;
window.addEventListener('beforeprint',()=>{
 if(printDetails)return;
 printDetails=$$('main details:not([open])');
 printDetails.forEach(x=>x.open=true);
 for(const note of $$('.week textarea')){
  const full=document.createElement('p');
  full.className='print-note';
  full.textContent=note.value||'本周成果 ______________________________';
  note.after(full);
 }
});
window.addEventListener('afterprint',()=>{
 printDetails?.forEach(x=>x.open=false);printDetails=null;
 $$('.print-note').forEach(el=>el.remove());
});
window.addEventListener('scroll',()=>{tip.hidden=true;position()},{passive:true});
window.addEventListener('hashchange',()=>{
 const parts=location.hash.slice(1).split('/');
 if(route==='learn'&&parts[0]===route&&parts[1]===param&&param){part=parts[2]||'';jump();return}
 if(route==='tools'&&parts[0]===route){param=parts[1]||'';part=parts[2]||'';jump();return}
 render();
});
history.scrollRestoration='manual';
index();readStorage();render();
})();
