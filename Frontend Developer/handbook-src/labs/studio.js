const byId=id=>document.getElementById(id)
const root=byId('studio')
byId('arCode').append(root.querySelector('.ar-analysis'))
const ui=Object.fromEntries([...root.querySelectorAll('[id^=ar]')].map(x=>[x.id.slice(2),x]))
const on=()=>!root.hidden
const chapters={'01':'基础数据结构与算法','02':'渲染、更新与调度','03':'缓存、网络与实时流','04':'大列表、搜索与树','05':'几何、动画与可视化','06':'富文本协作与表格','07':'构建、并行与 AI','09':'评测方法','10':'实测与选型'}
const keys={binary:'binary search lower bound 二分查找',topk:'heap 优先队列 前 k 大',peaks:'deque 滑动窗口 最大值',merge:'merge sort',quick:'quick sort',layout:'重排 reflow',lis:'diff Vue 虚拟 dom',cleanup:'Vue effect watch 响应式',lanes:'React Fiber',slices:'scheduler yield',freshness:'HTTP TTL ETag',bucket:'token bucket 限速',flight:'singleflight dedup Promise',resume:'tus 分块 重连',window:'virtual list 虚拟滚动 长列表',fenwick:'树状数组 Fenwick BIT',locate:'Fenwick BIT 树状数组',invert:'全文检索 分词 segmenter',edit:'模糊搜索 动态规划 DP',euler:'子树 祖先',segment:'区间 延迟标记',masonry:'waterfall 排版',linebreak:'DP 断行',viewport:'画布 缩放',blur:'图像 滤镜',spring:'动画 阻尼',ease:'动画 easing',envelope:'min max 采样',graph:'拓扑排序 公式 表格 有向无环图 DAG',scc:'环 连通分量',shaking:'Tree Shaking 构建 剪枝',transfer:'并行 Worker',reduction:'GPU 并行',cosine:'余弦相似度 向量',hnsw:'ANN 近似最近邻',rrf:'排序 混合搜索',percentile:'性能 P95 P75',balance:'成本 建表 查找',rebase:'OT 协同编辑',crdt:'冲突 收敛'}
const labMap=new Map(labs.map((d,i)=>[d.id,Object.assign(d,{i,ch:d.sec.slice(0,2)})]))
const href=id=>'#lab/'+id
const section=d=>'#s-'+d.sec.replace('.','-')
let current,frames=[],pos=0,timer=0,dirty=false,activeLines=[],returnTo='#top'
const historyFor=new Map()
const inputs=()=>[...ui.Fields.querySelectorAll('input')].map(el=>el.value)
const valuesEqual=(a,b)=>a.length===b.length&&a.every((s,i)=>String(s)===String(b[i]))
let loaded=[]
const drawer=matchMedia('(max-width:1060px)')
function toggleDrawer(open){
  ui.Side.classList.toggle('open',open)
  ui.Open.setAttribute('aria-expanded',String(open))
  ui.Shade.hidden=!open
  if(open) {focusCurrent();ui.Search.focus()}
}
ui.Open.onclick=()=>toggleDrawer(true)
ui.Shade.onclick=ui.Close.onclick=()=>{toggleDrawer(false);ui.Open.focus()}
drawer.addEventListener('change',()=>toggleDrawer(false))
function jumpButton(d){return '<a href="'+href(d.id)+'">'+esc(d.title)+'</a>'}
for(const h of document.querySelectorAll('main h3[id]')){
  const group=labs.filter(d=>section(d)==='#'+h.id)
  if(!group.length)continue
  const wrap=document.createElement('div')
  wrap.className='ar-inline'
  wrap.innerHTML='<b>分步演示</b>'+group.map(jumpButton).join('')
  h.after(wrap)
}
for(const x of document.querySelectorAll('[data-lab]')) {
  const link=document.createElement('div')
  link.className='ar-inline'
  link.innerHTML='<a href="'+href(x.dataset.lab)+'">自定义输入、逐步执行与代码对照</a>'
  x.after(link)
}
for(const [id,title] of Object.entries(chapters)){
  ui.Filter.add(new Option(id+'  '+title,id))
}
function focusCurrent(){
  const a=ui.List.querySelector('[aria-current=true]')
  if(!a)return
  const b=a.getBoundingClientRect(),r=ui.List.getBoundingClientRect()
  if(b.top<r.top+5||b.bottom>r.bottom-5)ui.List.scrollTop+=b.top-r.top-60
}
function list(){
  const words=ui.Search.value.trim().toLowerCase().split(/\s+/)
  const shown=labs.filter(d=>{
    const text=[d.id,d.sec,d.title,d.summary,d.note,chapters[d.ch],keys[d.id],d.lines[0]].join(' ').toLowerCase()
    return (!ui.Filter.value||ui.Filter.value===d.ch)&&words.every(w=>text.includes(w))
  })
  ui.Count.textContent=shown.length+' / '+labs.length
  let group=''
  ui.List.innerHTML=shown.map(d=>{
    let head=d.ch!==group?'<div class="ar-section"><b>'+d.ch+'</b>'+chapters[d.ch]+'</div>':''
    group=d.ch
    return head+'<a href="'+href(d.id)+'" aria-current="'+(current===d)+'"><small>'+String(d.i+1).padStart(2,'0')+'</small>'+esc(d.title)+'</a>'
  }).join('')||'<div class="ar-section">没有匹配项。请换个词或切换章节。</div>'
}
ui.Search.oninput=ui.Filter.onchange=()=>{list();ui.List.scrollTop=0}
ui.Search.onkeydown=e=>{if(e.key==='Enter')ui.List.querySelector('a')?.click()}
ui.List.onclick=e=>{if(e.target.closest('a'))toggleDrawer(false)}
function highlight(text){
  const re=/\/\/.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:async|await|const|let|for|while|if|return|new|class|public|private|type|function|else|of|in|as|export|true|false|void|null|undefined|throw|continue|break|interface|readonly|number|boolean|string|extends|static|yield)\b|\b\d+(?:\.\d+)?\b|[a-zA-Z_$][\w$]*(?=\s*\()/g
  let out='',j=0
  for(const m of text.matchAll(re)){
    const s=m[0],c=s.startsWith('//')?'comment':/^["'`]/.test(s)?'str':/^\d/.test(s)?'num':/^(?:if|while|for|return)$/.test(s)?'kw':/^\s*\(/.test(text.slice(m.index+s.length))?'fn':'kw'
    out+=esc(text.slice(j,m.index))+'<span class="'+c+'">'+esc(s)+'</span>'
    j=m.index+s.length
  }
  return out+esc(text.slice(j))
}
function code(){
  ui.Lines.innerHTML=current.lines.map((s,i)=>'<div class="ar-source" data-line="'+(i+1)+'"><span>'+highlight(s)+'</span></div>').join('')
  ui.Lines.scrollTop=0;activeLines=[]
}
let restoreCopy
ui.Copy.onclick=async()=>{
  const text=current.code
  let copied=false
  try{await navigator.clipboard.writeText(text);copied=true}
  catch{
    const t=document.createElement('textarea');t.value=text
    Object.assign(t.style,{position:'fixed',left:'0',top:'0',opacity:0})
    document.body.append(t);t.select()
    try{copied=document.execCommand('copy')}catch{}
    t.remove()
    if(!copied){
      const range=document.createRange()
      range.selectNodeContents(ui.Lines)
      const sel=getSelection();sel.removeAllRanges();sel.addRange(range)
    }
  }
  ui.Copy.textContent=copied?'已复制':'已选中，手动复制'
  clearTimeout(restoreCopy)
  restoreCopy=setTimeout(()=>ui.Copy.textContent='复制代码',1700)
}
function controls(){
  const end=pos===frames.length-1
  ui.Prev.disabled=ui.First.disabled=dirty||pos===0
  ui.Next.disabled=ui.Last.disabled=dirty||end
  ui.Seek.disabled=ui.Play.disabled=dirty||frames.length<2
  ui.State.textContent=dirty?'等待应用':timer?'播放中':end?'执行完成':pos?'已暂停':'就绪'
  ui.State.classList.toggle('playing',!!timer)
  ui.Play.innerHTML='<svg aria-hidden="true" viewBox="0 0 20 20"><path d="'+(timer?'M4 3H8V17H4ZM12 3H16V17H12Z':'M4 2L18 10L4 18Z')+'"/></svg>'+(timer?'暂停':end?'重新播放':'自动播放')
  ui.Play.setAttribute('aria-pressed',String(!!timer))
  ui.Alt.textContent=valuesEqual(inputs(),current.alt)?'切回示例':'换组示例'
}
// Measure representative frames once so a growing queue doesn't move the controls.
function frameText(f){
  ui.Stats.innerHTML=f.stats.map(([k,v])=>'<div><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>').join('')
  ui.Msg.textContent=f.msg
  ui.MobileLine.textContent=f.lines.map(n=>'L'+n+'  '+current.lines[n-1].trim()).join('\n')
}
function reserve(){
  if(!on()||!frames.length)return
  const box=ui.Visual.parentElement
  box.style.minHeight=''
  const by=fn=>frames.reduce((a,b)=>fn(a)>fn(b)?a:b)
  const samples=new Set([frames[0],frames.at(-1),frames[Math.floor(frames.length/2)],by(f=>f.html.length),by(f=>f.msg.length),by(f=>f.lines.length)])
  let h=0
  for(const f of samples){
    ui.Visual.innerHTML=f.html
    frameText(f)
    h=Math.max(h,box.offsetHeight)
  }
  box.style.minHeight=h+'px'
}
let resizeWait
addEventListener('resize',()=>{
  clearTimeout(resizeWait)
  resizeWait=setTimeout(()=>{if(on()){reserve();paint()}},150)
})
function paint(){
  const f=frames[pos]
  if(!f)return
  ui.Step.textContent=(pos+1)+' / '+frames.length
  ui.Seek.value=String(pos)
  ui.Seek.setAttribute('aria-valuetext','第 '+(pos+1)+' 步，共 '+frames.length+' 步')
  const oldGrid=ui.Visual.querySelector('.ar-grid')
  const x=oldGrid?.scrollLeft||0,y=oldGrid?.scrollTop||0
  ui.Visual.innerHTML=f.html
  const g=ui.Visual.querySelector('.ar-grid')
  if(g){
    g.scrollTop=y;g.scrollLeft=x
    const cell=g.querySelector('.hot')
    if(cell){
      const a=cell.getBoundingClientRect(),b=g.getBoundingClientRect()
      if(a.bottom>b.bottom||a.top<b.top+28)g.scrollTop+=a.top-b.top-b.height/2
      if(a.right>b.right||a.left<b.left)g.scrollLeft+=a.left-b.left-b.width/2
    }
  }
  frameText(f)
  activeLines.forEach(l=>l.classList.remove('active'))
  activeLines=f.lines.map(n=>ui.Lines.children[n-1])
  activeLines.forEach(l=>l.classList.add('active'))
  ui.LineNo.textContent='行 '+f.lines.join('、')
  const first=activeLines[0],last=activeLines.at(-1)
  if(first.offsetTop<ui.Lines.scrollTop+6||last.offsetTop+last.offsetHeight>ui.Lines.scrollTop+ui.Lines.clientHeight-10)
    ui.Lines.scrollTop=Math.max(0,Math.min(first.offsetTop-7,(first.offsetTop+last.offsetTop+last.offsetHeight-ui.Lines.clientHeight)/2))
  controls()
}
function stop(){
  clearInterval(timer);timer=0
  if(current)controls()
}
function seek(i){
  if(dirty)return
  stop()
  pos=Math.max(0,Math.min(frames.length-1,i))
  paint()
}
function play(){
  if(dirty||frames.length<2)return
  if(timer){stop();return}
  if(pos===frames.length-1){pos=0;paint()}
  timer=setInterval(()=>{
    if(++pos>=frames.length-1){pos=frames.length-1;stop()}
    paint()
  },1000/Number(ui.Speed.value))
  controls()
}
ui.First.onclick=()=>seek(0)
ui.Prev.onclick=()=>seek(pos-1)
ui.Next.onclick=()=>seek(pos+1)
ui.Last.onclick=()=>seek(frames.length-1)
ui.Seek.oninput=()=>seek(+ui.Seek.value)
ui.Play.onclick=play
ui.Speed.onchange=()=>{if(timer){stop();play()}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
function status(text='',pending=false){
  ui.Error.hidden=!text
  ui.Error.classList.toggle('pending',pending)
  ui.Error.textContent=text
}
function apply(values,at=0,initial=false){
  stop()
  try{
    const data=trace(current,values)
    frames=data;loaded=values.map(String);pos=Math.min(at,frames.length-1)
    for(const [i,f] of [...ui.Fields.querySelectorAll('input')].entries())f.value=loaded[i]
    dirty=false;status()
    ui.Seek.max=String(frames.length-1)
    reserve()
    ui.Lines.scrollTop=0
    paint()
  }catch(e){
    if(initial)throw e
    dirty=true;status(e.message+' 图中保留上次有效输入的结果。');controls()
  }
}
ui.Form.onsubmit=e=>{e.preventDefault();apply(inputs())}
ui.Form.oninput=()=>{
  dirty=!valuesEqual(inputs(),loaded)
  stop();status(dirty?'输入已修改。按回车或点“应用输入”从头开始。':'',true)
}
ui.Alt.onclick=()=>apply(valuesEqual(inputs(),current.alt)?current.defaults:current.alt)
ui.Default.onclick=()=>apply(current.defaults)
function openLab(d){
  current=d
  document.body.classList.add('ar-mode');root.hidden=false
  document.title=d.title+' · 前端算法技术手册'
  byId('arBookTop').href=href(d.id)
  byId('arHomeEntry').href=href(d.id)
  ui.ToBook.href=returnTo
  ui.Title.textContent=d.title;ui.Summary.textContent=d.summary
  ui.Index.textContent='演示 '+String(d.i+1).padStart(2,'0')+' / '+labs.length
  ui.Chapter.textContent=d.sec+'　'+chapters[d.ch]+' ↗'
  ui.Chapter.href=ui.Read.href=section(d)
  ui.PrevLab.disabled=!d.i;ui.NextLab.disabled=d.i===labs.length-1
  ui.Time.textContent=d.time;ui.Space.textContent=d.space;ui.Note.textContent=d.note
  ui.Fields.innerHTML=d.fields.map(([k,label,def,hint],i)=>{
    const big=d.fields.length===1||String(def).length>12
    const width=big?Math.min(275,Math.max(185,String(def).length*7.7)):String(def).length>5?160:98
    return '<label style="--grow:'+(big?3:1)+';--min:'+width+'px">'+esc(label)+'<input name="'+esc(k)+'" type="text" autocomplete="off" maxlength="320" spellcheck="false" aria-label="'+esc(label)+'"><small>'+esc(hint||'')+'</small></label>'
  }).join('')
  code();ui.Copy.textContent='复制代码'
  const prior=historyFor.get(d.id)
  apply(prior?.values||d.defaults,prior?.pos||0,true)
  if(prior?.draft){
    ui.Fields.querySelectorAll('input').forEach((f,i)=>f.value=prior.draft[i])
    ui.Form.oninput()
  }
  list();focusCurrent()
  window.scrollTo(0,0)
}
function neighbor(step){
  const next=labs[current.i+step]
  if(next){ui.Search.value='';ui.Filter.value='';location.hash=href(next.id)}
}
ui.PrevLab.onclick=()=>neighbor(-1)
ui.NextLab.onclick=()=>neighbor(1)
function route(){
  const hash=location.hash
  stop();toggleDrawer(false)
  if(current&&on())historyFor.set(current.id,{values:loaded,pos,draft:dirty?inputs():null})
  if(!hash||hash.startsWith('#lab/')){
    const d=labMap.get(hash.slice(5))||labMap.get('binary')
    if(ui.Filter.value&&ui.Filter.value!==d.ch)ui.Filter.value=''
    openLab(d)
    if(!ui.List.querySelector('[aria-current=true]')){ui.Search.value='';list();focusCurrent()}
  }else{
    document.body.classList.remove('ar-mode');root.hidden=true
    document.title='前端算法技术手册'
    const el=byId(hash.slice(1))||byId('top')
    returnTo='#'+el.id
    if(el.id==='top')window.scrollTo(0,0)
    else el.scrollIntoView({block:'start'})
  }
}
document.addEventListener('click',e=>{
  if(!on()){
    const a=e.target.closest('a[href^="#lab/"]')
    if(a){
      const container=a.closest('.ar-inline')
      const before=container?.previousElementSibling
      returnTo=before?.id?'#'+before.id:'#top'
      if(!before){
        const seen=[...document.querySelectorAll('main h2[id],main h3[id]')].findLast(h=>h.getBoundingClientRect().top<140)
        if(seen)returnTo='#'+seen.id
      }
    }
  }
})
document.addEventListener('keydown',e=>{
  if(!on()||e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return
  const t=e.target.tagName
  if(e.key==='Escape'){
    if(ui.Side.classList.contains('open'))toggleDrawer(false)
    else if(t==='INPUT'||t==='SELECT')e.target.blur()
    else if(timer)stop()
    else location.hash=returnTo
    return
  }
  if(e.key==='/'&&t!=='INPUT'){e.preventDefault();if(drawer.matches)toggleDrawer(true);ui.Search.focus();ui.Search.select();return}
  if(t==='INPUT'||t==='SELECT'||ui.Side.classList.contains('open'))return
  if(e.key===' '&&t!=='BUTTON'){e.preventDefault();play()}
  else if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
    e.preventDefault()
    seek(e.key==='ArrowLeft'?pos-1:e.key==='ArrowRight'?pos+1:e.key==='Home'?0:frames.length-1)
  }
})
window.addEventListener('hashchange',route)
route()

