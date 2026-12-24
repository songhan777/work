const ids=n=>Array.from({length:n},(_,i)=>i)
const green='#08766b',orange='#c0542b'
add({
  id:'bitset',sec:'01.1',title:'位集多条件过滤',
  summary:'用编号表示商品，每 8 个商品占一个字节。对库存、地区两个条件逐字节按位与，找出同时命中的商品。',
  fields:[['n','商品总数','18','1 至 32，商品编号从 0 开始'],['a','有库存的编号','0 2 3 5 7 8 13 16 17','空格或逗号分隔，允许留空'],['b','地区可配送的编号','0 3 6 9 13 15 17','条件独立，编号须小于商品总数']],
  alt:['10','0 2 4 6 8','1 3 5 7 9'],
  time:'O(a+b+⌈n/8⌉)',space:'O(⌈n/8⌉)',
  note:'n 为商品总数，a、b 为两份编号列表的长度。建表需逐项置位并初始化字节。已建索引仅需对齐后的字节逐个取交集。返回位集，展示时另做一次编号解码。',
  code:`function intersect(n: number, a: number[],
                   b: number[]) {
  function pack(list: number[]) {
    const bits = new Uint8Array(Math.ceil(n / 8))
    for (const id of list) {
      const byte = Math.floor(id / 8)
      bits[byte] |= 1 << (id % 8)
    }
    return bits
  }
  const x = pack(a), y = pack(b)
  for (let j = 0; j < x.length; j++)
    x[j] &= y[j]
  return x
}`,
  run(v,emit){
    const n=int(v.n,1,32,'商品总数'),a=nums(v.a,32,0,n-1,true),b=nums(v.b,32,0,n-1,true)
    const m=Math.ceil(n/8),x=new Uint8Array(m),y=new Uint8Array(m),found=[]
    let packed=0,done=0,original=null
    function show(line,msg,byte=0,bit=-1,t=-1){
      const rows=[['库存'],['配送'],['交集']],hot=[],ones=[]
      const indexes=ids(8).reverse().map(i=>byte*8+i)
      indexes.forEach((id,j)=>{
        rows.forEach((r,k)=>{
          const value=id>=n?'—':k===2&&byte>=done?'·':((k===1?y[byte]:(original??x)[byte])>>(id%8))&1
          r.push(value)
          if(t===k&&id%8===bit)hot.push([k,j+1])
          if(value===1)ones.push([k,j+1])
        })
      })
      emit(line,msg,{'字节':(byte+1)+'/'+m,'已置位操作':packed,'已求交':done+'/'+m,'命中':found.length},
        grid(['编号',...indexes.map(id=>id<n?id:'—')],rows,hot,ones)+
        row('工作区 x · 最右侧是每字节最低位',Array.from(x,word=>word.toString(2).padStart(8,'0')),[byte],ids(done))+
        row('同时命中的编号',found,[],ids(found.length)))
    }
    show(4,'先在 x、y 中分别置位。0 号在第一个字节的最右边，横线表示未使用的位。')
    ;[a,b].forEach((list,t)=>{
      const dest=t?y:x
      for(const id of list){
        const j=Math.floor(id/8),k=id%8
        dest[j]|=1<<k;packed++
        show([6,7],(t?'配送':'库存')+'条件命中 '+id+'，将字节 '+j+' 的第 '+k+' 位设为 1。',j,k,t)
      }
    })
    original=x.slice()
    for(let j=0;j<m;j++){
      x[j]&=y[j];done++
      for(const k of ids(8))if(x[j]&(1<<k))found.push(j*8+k)
      show(13,'字节 '+j+' 按位与，只有两个条件都为 1 才会保留。结果覆盖 x 的当前字节。',j)
    }
    show(14,'交集位集为 ['+[...x].join(', ')+']，解码后命中 '+(found.join('、')||'空集')+'。',m-1)
  }
})

function heapView(timer,ready,tasks,active){
  let body=''
  for(const [t,h] of [timer,ready].entries()){
    const x=t?252:2
    body+='<rect x="'+x+'" y="1" width="246" height="167" fill="#f4f8fa" rx="10"/><text x="'+(x+123)+'" y="22" font-weight="bold">'+(t?'就绪堆 · 到期时间':'延迟堆 · 可执行时间')+'</text>'
    if(!h.length)body+='<text x="'+(x+123)+'" y="99" fill="#5d7781">空</text>'
    const at=i=>{
      const d=Math.floor(Math.log2(i+1))
      return [x+123+(i+1.5-1.5*2**d)*(244/2**d),47+d*48]
    }
    h.forEach((id,i)=>{
      if(!i)return
      const [u,v]=at((i-1)>>1),[p,q]=at(i)
      body+='<path stroke="#98b5bd" stroke-width="2" d="M'+u+' '+v+'L'+p+' '+q+'"/>'
    })
    h.forEach((id,i)=>{
      const [p,q]=at(i)
      body+='<rect x="'+(p-27)+'" y="'+(q-15)+'" width="54" height="30" rx="8" fill="'+(id===active?orange:i===0?green:'#d9e9ef')+'"/><text x="'+p+'" y="'+(q+5)+'" fill="'+(id===active||i===0?'#fff':'#163349')+'">'+String.fromCharCode(65+id)+' · '+tasks[id][t]+'</text>'
    })
  }
  return svg(500,170,body,'延迟堆按可执行时间排序，就绪堆按到期时间排序')
}
add({
  id:'scheduler',sec:'02.3',title:'调度器双最小堆',
  summary:'延迟任务在可执行时刻转入就绪堆。每次取出绝对到期时间最早的任务，同一时刻按输入顺序打破平局。',
  fields:[['tasks','任务列表','0:10:1 1:4:2 1:9:1 0:8:3 8:12:1','可执行时刻:到期时刻:耗时，单位 ms。最多 7 个任务，时刻 0 至 99，耗时 1 至 20']],
  alt:['6:11:2 0:8:2 0:8:1 6:7:2'],time:'O(n log n)',space:'O(n)',
  note:'n 个任务各进出两个二叉堆一次，单次堆操作 O(log n)。这里从已知任务表离线模拟，每次执行一个不可中断的工作单元，省略 React 的让步、取消与回调续接。到期只影响优先级。',
  code:`function schedule(jobs: number[][]) {
  function heap(by: number) {
    const a: number[] = []
    function less(i: number, j: number) {
      return (jobs[i][by] - jobs[j][by] || i-j) < 0
    }
    function push(i: number) {
      let k = a.push(i) - 1
      while (k > 0) {
        const p = Math.floor((k-1)/2)
        if (!less(i, a[p])) break
        a[k] = a[p]
        k = p
      }
      a[k] = i
    }
    function pop() {
      const top = a[0], last = a.pop()!
      if (a.length) {
        let k = 0
        while (2*k+1 < a.length) {
          let j = 2*k+1
          if (j+1 < a.length && less(a[j+1], a[j]))
            j++
          if (!less(a[j], last)) break
          a[k] = a[j]
          k = j
        }
        a[k] = last
      }
      return top
    }
    return { a, push, pop }
  }
  const timer = heap(0), ready = heap(1)
  jobs.forEach((_, i) => timer.push(i))
  const order: number[] = []
  let t = 0
  while (timer.a.length || ready.a.length) {
    if (!ready.a.length)
      t = Math.max(t, jobs[timer.a[0]][0])
    while (timer.a.length &&
           jobs[timer.a[0]][0] <= t) {
      ready.push(timer.pop())
    }
    const i = ready.pop()
    order.push(i)
    t += jobs[i][2]
  }
  return order
}`,
  run(v,emit){
    const tokens=v.tasks.trim().split(/[\s,，]+/)
    check(tokens.length<=7,'至多输入 7 个任务。')
    const jobs=tokens.map((s,i)=>{
      check(/^\d+[:：]\d+[:：]\d+$/.test(s),'每项请写成 可执行时刻:到期时刻:耗时，用空格分隔。')
      const [at,end,cost]=s.split(/[:：]/).map(Number)
      check(at<=end&&end<=99&&cost>=1&&cost<=20,'第 '+(i+1)+' 项需满足 0 ≤ 可执行时刻 ≤ 到期时刻 ≤ 99，耗时为 1 至 20。')
      return [at,end,cost]
    })
    function heap(by){
      const a=[],less=(i,j)=>(jobs[i][by]-jobs[j][by]||i-j)<0
      function push(i){
        let k=a.push(i)-1
        while(k>0){
          const p=(k-1)>>1
          if(!less(i,a[p]))break
          a[k]=a[p];k=p
        }
        a[k]=i
      }
      function pop(){
        const top=a[0],last=a.pop()
        if(a.length){
          let k=0
          while(2*k+1<a.length){
            let j=2*k+1
            if(j+1<a.length&&less(a[j+1],a[j]))j++
            if(!less(a[j],last))break
            a[k]=a[j];k=j
          }
          a[k]=last
        }
        return top
      }
      return {a,push,pop}
    }
    const timer=heap(0),ready=heap(1),order=[],names=ids(jobs.length).map(i=>String.fromCharCode(65+i))
    let t=0
    function show(line,msg,id=-1){
      emit(line,msg,{'时刻 ms':t,'延迟':timer.a.length,'就绪':ready.a.length,'完成':order.length},
        heapView(timer.a,ready.a,jobs,id)+
        row('任务 · 可执行 / 到期 / 耗时',jobs.map((a,i)=>names[i]+' '+a.join('/')),[id],order)+
        row('执行顺序',order.map(i=>names[i]),[],ids(order.length)))
    }
    show(35,'先建立两个空堆，堆顶分别表示最早可执行和最早到期的任务。')
    jobs.forEach((_,i)=>{timer.push(i);show([8,15,36],names[i]+' 按可执行时刻 '+jobs[i][0]+' 进入延迟堆，沿父链调整。',i)})
    while(timer.a.length||ready.a.length){
      if(!ready.a.length&&jobs[timer.a[0]][0]>t){
        t=jobs[timer.a[0]][0]
        show([40,41],'没有可运行任务，时钟推进至 '+t+' ms。')
      }
      while(timer.a.length&&jobs[timer.a[0]][0]<=t){
        const i=timer.pop();ready.push(i)
        show([42,43,44],names[i]+' 已可执行，移出延迟堆，按到期时刻 '+jobs[i][1]+' 插入就绪堆。',i)
      }
      const i=ready.a[0]
      show(46,'选择就绪堆顶 '+names[i]+'，到期时刻 '+jobs[i][1]+' ms。'+(t>=jobs[i][1]?'已经到期，仍需执行。':''),i)
      ready.pop();order.push(i);t+=jobs[i][2]
      show([47,48],names[i]+' 耗时 '+jobs[i][2]+' ms，完成后再检查新就绪的任务。')
    }
    show(50,'顺序 '+order.map(i=>names[i]).join(' → ')+'，对应下标 ['+order.join(', ')+']，在 '+t+' ms 完成。')
  }
})

add({
  id:'revision',sec:'02.6',title:'异步结果版本校验',
  summary:'新查询递增版本，响应返回时只提交最新请求。改变延迟，让较旧请求更晚返回。',
  fields:[['tasks','查询时间线','0:12 2:3 4:5 7:1','发起时刻:返回耗时，单位 ms。按发起时间升序输入，最多 8 个，每个数 0 至 99']],
  alt:['0:3 3:6 4:5 10:1'],time:'每次事件 O(1)',space:'版本检查 O(1)',
  note:'只保留当前版本与画面版本。模拟器按事件时刻排序，另用 O(n log n) 时间与 O(n) 记录。新查询保留上次提交的画面，直到最新响应到达。真实应用还应保护错误及加载状态。',
  code:`type QueryEvent = {
  at: number, id: number, start: boolean
}
function latest(requests: number[][]) {
  const events: QueryEvent[] = []
  requests.forEach(([at, cost], i) => {
    const id = i + 1
    events.push({ at, id, start: true })
    events.push({ at: at+cost, id, start: false })
  })
  events.sort((a,b) => a.at-b.at ||
    Number(b.start)-Number(a.start) || a.id-b.id)
  let version = 0, screen = 0
  for (const e of events) {
    if (e.start) version++
    else if (e.id === version) screen = e.id
  }
  return screen
}`,
  run(v,emit){
    const raw=v.tasks.trim().split(/[\s,，]+/)
    check(raw.length<=8,'请将查询限制在 8 个以内。')
    let prev=-1
    const events=[],jobs=raw.map((s,i)=>{
      check(/^\d+[:：]\d+$/.test(s),'每项由发起时刻和耗时构成，例如 0:12 2:3。')
      const [at,cost]=s.split(/[:：]/).map(Number),id=i+1
      check(at>=prev&&at<=99&&cost<=99,'发起时间须非降序，发起时刻和耗时均为 0 至 99 的整数。')
      prev=at
      events.push({at,id,start:true},{at:at+cost,id,start:false})
      return [at,at+cost]
    })
    events.sort((a,b)=>a.at-b.at||Number(b.start)-Number(a.start)||a.id-b.id)
    const finalT=events.at(-1).at,px=t=>53+t*321/Math.max(1,finalT)
    let version=0,screen=0,t=0,skipped=0
    const statuses=jobs.map(()=>'待发起'),history=[]
    function draw(line,msg,id=0){
      let body=''
      jobs.forEach(([start,end],i)=>{
        const y=36+i*24,text=statuses[i]
        const hue=text==='已提交'?green:text==='已丢弃'?orange:text==='请求中'?'#507a98':'#c1cfd3'
        body+='<text x="23" y="'+(y+5)+'">v'+(i+1)+'</text><rect x="'+px(start)+'" y="'+(y-7)+'" width="'+Math.max(2,px(end)-px(start))+'" height="14" rx="4" fill="'+hue+'"/><text x="432" y="'+(y+5)+'" fill="'+(id===i+1?orange:'#163349')+'">'+end+' '+text+'</text>'
      })
      body+='<path stroke="'+orange+'" stroke-dasharray="4 2" stroke-width="1.8" d="M'+px(t)+' 21v'+jobs.length*24+'"/><text x="'+px(t)+'" y="14" fill="'+orange+'">'+t+' ms</text>'
      emit(line,msg,{'时间 ms':t,'当前版本':version||'—','画面版本':screen||'—','丢弃':skipped},
        svg(484,26+24*jobs.length,body,'横条从发起到返回，右侧标注返回时间与状态')+
        row('已提交的画面版本',history.map(k=>'v'+k),[],ids(history.length)))
    }
    draw([11,12],'时间从左往右。同一时刻先发起新请求，再处理返回，平局按版本顺序。')
    for(const event of events){
      const {id,at,start}=event;t=at
      if(start){
        version++
        statuses[id-1]='请求中'
        draw(15,'发起 v'+id+'，最新请求版本更新为 '+version+'。',id)
      }else if(id===version){
        screen=id;history.push(id);statuses[id-1]='已提交'
        draw(16,'v'+id+' 返回，版本与最新请求一致，可以提交。',id)
      }else{
        skipped++;statuses[id-1]='已丢弃'
        draw(16,'v'+id+' 返回时最新请求已经是 v'+version+'，丢弃旧结果。',id)
      }
    }
    draw(18,'最后展示 v'+screen+'，共有 '+skipped+' 个过期响应被丢弃。')
  }
})
add({
  id:'bitap',sec:'04.3',title:'Bitap 精确子串匹配',
  summary:'用 Shift-And 同时推进多个前缀。每一位表示相应长度的前缀恰好在当前字符处结束。',
  fields:[['text','文本','ababaabab','最多 28 个 UTF-16 码元，允许留空'],['pat','模式','aab','最多 12 个 UTF-16 码元，允许留空']],
  alt:['前端算法手册','前端算发'],time:'O(n + m)',space:'O(σ)',
  note:'n、m 为文本与模式码元数，σ 为模式中的不同码元个数，Map 平均读写按常数估计。单字位运算限定短模式，仅演示精确匹配，不含 Fuse.js 的错字容忍或打分。',
  code:`function shiftAnd(text: string, p: string) {
  if (!p.length) return 0
  if (p.length > 31) throw RangeError('pattern')
  const mask = new Map<string, number>()
  for (let i = 0; i < p.length; i++) {
    const old = mask.get(p[i]) ?? 0
    mask.set(p[i], old | (1 << i))
  }
  const target = 1 << (p.length - 1)
  let state = 0
  for (let i = 0; i < text.length; i++) {
    const next = (state << 1) | 1
    state = next & (mask.get(text[i]) ?? 0)
    if (state & target) return i - p.length + 1
  }
  return -1
}`,
  run(v,emit){
    const {text,pat:p}=v
    check(text.length<=28&&p.length<=12,'请将文本控制在 28 个 UTF-16 码元以内，模式不超过 12 个码元。')
    const mask=new Map(),indexes=ids(p.length),showChar=c=>/[\ud800-\udfff]/.test(c)?c.charCodeAt(0).toString(16).toUpperCase():c===' '?'␣':c
    const bits=x=>indexes.map(k=>(x>>k)&1)
    let i=-1,state=0,next=0
    function draw(line,msg,char='',at=-1,hit=false){
      const code=mask.get(char)??0
      const rows=[['模式',...p.split('').map(showChar)],['掩码',...bits(code)],['推进',...bits(next)],['状态',...bits(state)]]
      const done=[]
      for(const k of indexes)for(const r of [1,2,3])if(rows[r][k+1]===1)done.push([r,k+1])
      emit(line,msg,{'文本下标':i<0?'—':i,'掩码种类':mask.size,'状态值':state,'活跃前缀':bits(state).filter(Boolean).length},
        row('文本 · 下标按 UTF-16 码元计算',text.split('').map(showChar),hit?[]:[i],hit?indexes.map(k=>i-p.length+1+k):[],[],true)+
        (p.length?grid(['位号',...indexes],rows,at>=0?[[0,at+1]]:hit?[[3,p.length]]:[],done):row('模式',[])))
    }
    draw(1,'低位在左，位号 k 对应长度 k+1 的模式前缀。')
    if(!p.length){draw(2,'空模式始终返回 0。');return}
    for(let j=0;j<p.length;j++){
      mask.set(p[j],(mask.get(p[j])??0)|(1<<j))
      draw([6,7],'将字符“'+showChar(p[j])+'”的掩码在第 '+j+' 位设为 1。',p[j],j)
    }
    const target=1<<(p.length-1)
    for(i=0;i<text.length;i++){
      next=(state<<1)|1
      draw(12,'推进已有前缀，同时尝试新起点。当前字符为“'+showChar(text[i])+'”。',text[i])
      state=next&(mask.get(text[i])??0)
      draw(13,'将推进值与字符掩码按位与，仅保留匹配的前缀。',text[i])
      if(state&target){draw(14,'最高目标位变为 1，首次匹配起点为 '+(i-p.length+1)+'。',text[i],-1,true);return}
    }
    i=text.length-1
    draw(16,'没有命中完整模式，返回 −1。',text[i]??'')
  }
})

