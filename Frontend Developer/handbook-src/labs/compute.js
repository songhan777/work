// 单机模型逐步展示消息、分组归约和向量检索，不依赖浏览器 GPU。
const teal='#08766b', orange='#b95027', dark='#163349', muted='#536c80', snow='#d8f2eb', gray='#e4ebf1'
const txt=(x,y,s,c=dark,px=14,align='middle')=>
  `<text x="${x}" y="${y}" style="font-size:${px}px;text-anchor:${align};fill:${c}">${esc(s)}</text>`
const edge=(a,b,c=muted,w=1.5,style='')=>
  `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${w}" ${style}/>`
const circle=(x,y,r,c)=>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const box=(x,y,w,h,c)=>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${c}"/>`
const fixed=(x,p=3)=>Number(x.toFixed(p)).toString()
const indices=(xs,fn)=>xs.flatMap((v,i)=>fn(v,i)?[i]:[])
const key=i=>'ABCDEFGH'[i]

add({
  id:'transfer',sec:'07.2',title:'Worker 转移与版本校验',
  summary:'追踪缓冲区所有权，逐项扫描最高分，并检查计算完成时结果是否还属于当前查询。',
  fields:[['xs','分数数组','6 4 9 9 3','1–14 个整数，范围 −99 至 99'],['rev','发送版本','3','1–999'],['current','回包时版本','3','不小于发送版本']],
  alt:['-5 -2 -8 -2','8','9'],
  time:'O(n)',space:'O(1) 附加',
  note:'模拟转移一个独占的 ArrayBuffer。缓冲区原有 4n 字节，转移时只交接所有权。Worker 扫描 n 项，只保存最佳下标，同分取第一个。忽略启动与排队耗时。',
  code:`// 独占缓冲。主线程交出所有权后，旧视图失效
function send(w: Worker, rev: number,
              buf: ArrayBuffer) {
  w.postMessage({ rev, buf }, [buf])
}
// Worker 收到消息后的处理函数
function scan(rev: number, buf: ArrayBuffer) {
  const a = new Float32Array(buf)
  let best = -1
  for (let i = 0; i < a.length; i++)
    if (best < 0 || a[i] > a[best]) best = i
  return { rev, best } // 只发回版本和下标
}
// 主线程收到结果时
function accept(current: number,
                r: { rev: number, best: number }) {
  return current === r.rev ? r.best : null
}`,
  run(v,emit) {
    const a=nums(v.xs,14,-99,99), rev=int(v.rev,1,999,'发送版本'), cur=int(v.current,rev,999,'回包版本')
    let phase=0,best=-1,i=-1
    function frame(line,msg){
      const sent=phase>=1, returned=phase>=2, accepted=cur===rev
      const owner=sent?'Worker':'主线程', color=accepted?teal:orange
      let scene=box(3,5,140,88,sent?gray:snow)+box(317,5,140,88,sent?snow:gray)
        +txt(73,28,'主线程')+txt(387,28,'Worker')
        +txt(73,54,sent?'旧视图已失效':'缓冲区可用',sent?muted:teal)
        +txt(387,54,sent?'缓冲区可用':'等待接收',sent?teal:muted)
        +txt(73,80,'当前 v'+(returned?cur:rev),dark,13)
        +txt(387,80,sent?'处理 v'+rev:'—',dark,13)
        +txt(230,20,a.length*4+' B',sent?teal:muted)
        +edge([153,30],[305,30],sent?teal:muted,2)
        +`<path d="M297 24L308 30L297 36Z" fill="${sent?teal:muted}"/>`
      if(returned)scene+=edge([155,70],[307,70],color,2)+`<path d="M163 64L152 70L163 76Z" fill="${color}"/>`+txt(230,62,'v'+rev+' · 下标 '+best,color)
      emit(line,msg,{'所有者':owner,'当前 i':i<0?'—':i,'最佳下标':best<0?'—':best},
        svg(460,100,scene,'主线程和 Worker 的所有权转移')+
        row('同一缓冲区的内容',a,[i],[best],indices(a,(_,j)=>i>=0&&j>i),true))
    }
    frame([2,3],'发送前只有主线程持有缓冲区，分数按 Float32 排列。')
    phase=1;frame(4,'通过转移列表交出缓冲区，不再从主线程读取原视图。')
    frame([8,9],'Worker 创建新视图，最佳下标初始化为 -1。')
    for(let j=0;j<a.length;j++){
      i=j
      const improved=best<0||a[i]>a[best]
      if(improved)best=i
      frame([10,11],`检查下标 ${i} 的 ${a[i]}。${improved?'更新最佳下标为 '+best+'。':'不超过已有最大值，保留原答案。'}`)
    }
    i=-1;phase=2
    frame(12,`Worker 回传 v${rev} 和下标 ${best}，无需回传整块数据。`)
    frame(17,cur===rev?`版本匹配。提交首个最高分的下标 ${best}。`:`当前已是 v${cur}，拒绝提交迟到的 v${rev} 结果。`)
  }
})

add({
  id:'reduction',sec:'07.3',title:'GPU 分组直方图归约',
  summary:'按工作组统计像素的局部桶，再按列合并。最后一组可能只有部分线程拥有输入。',
  fields:[['xs','像素所属桶','2 1 2 0 1 2 1 3 3 2 1','0 到桶数减一，最多 20 项'],['w','工作组大小','4','1–10，最多 8 组'],['b','桶数','4','2–6']],
  alt:['0 0 0 0 0 0 1','3','2'],
  time:'O(n + GB)',space:'O(GB)',
  note:'n 个像素，G 组，B 个桶。局部计数需要 n 次累加，清零与合并各处理 GB 个位置。这是总工作量。GPU 同组冲突需原子操作或其他归约，跨组汇总需等待局部结果。',
  code:`function histogram(xs: number[], w: number,
                   bins: number) {
  const groups = Math.ceil(xs.length / w)
  const local = Array.from({ length: groups },
    () => new Array<number>(bins).fill(0))
  for (let i = 0; i < xs.length; i++) {
    const g = Math.floor(i / w)
    local[g][xs[i]]++
  }
  const sum = new Array<number>(bins).fill(0)
  for (let b = 0; b < bins; b++)
    for (const counts of local)
      sum[b] += counts[b]
  return sum
}`,
  run(v,emit){
    const b=int(v.b,2,6,'桶数'),w=int(v.w,1,10,'工作组大小')
    const xs=nums(v.xs,20,0,b-1),groups=Math.ceil(xs.length/w)
    check(groups<=8,'组数超过 8，请增大工作组或减少输入。')
    const local=Array.from({length:groups},()=>Array(b).fill(0)), total=Array(b).fill(0)
    let processed=0,merged=0
    const frame=(line,msg,hot=-1,col=-1)=>{
      const group=Math.floor(hot/w), cells=local.map((a,i)=>['组 '+i,...a])
      const marked=col<0?[]:hot<0?local.map((_,i)=>[i,col+1]):[[group,col+1]]
      const done=local.flatMap((a,i)=>indices(a,(_,j)=>j<merged).map(j=>[i,j+1]))
      emit(line,msg,{'已扫描':processed+'/'+xs.length,'组数':groups,'已归约':merged+'/'+b},
        row('像素桶号',xs,[hot],indices(xs,(_,i)=>i<processed),indices(xs,(_,i)=>i>=processed))+
        grid(['局部',...total.map((_,j)=>'桶 '+j)],cells,marked,done)+
        row('全局计数',total.map((x,j)=>j<merged?x:'·'),[merged?col:-1],indices(total,(_,j)=>j<merged),[],true))
    }
    frame([3,4,5],`向上取整得到 ${groups} 个工作组。每个工作组独立初始化 ${b} 个计数器。`)
    xs.forEach((bucket,i)=>{
      const g=Math.floor(i/w)
      local[g][bucket]++;processed++
      frame([6,7,8],`像素 ${i} 属于组 ${g}，桶 ${bucket} 的局部计数增加至 ${local[g][bucket]}。`,i,bucket)
    })
    frame(10,`所有工作组就绪。最后一组实际处理 ${xs.length-(groups-1)*w} 个像素，开始按列求和。`)
    for(let k=0;k<b;k++){
      const counts=local.map(a=>a[k])
      total[k]=counts.reduce((x,y)=>x+y,0);merged++
      frame([11,12,13],`桶 ${k} 合并组内结果，${counts.join(' + ')} = ${total[k]}。`,-1,k)
    }
    frame(14,`归约结果为 [${total.join(', ')}]，总计 ${total.reduce((x,y)=>x+y,0)}，与像素数相等。`)
  }
})

add({
  id:'cosine',sec:'07.4',title:'向量归一化与精确近邻',
  summary:'在单位圆上比较文档与查询的方向。逐项计算点积，保留首个最高分。',
  fields:[['docs','二维文档向量','1 0; 0 1; -2 1; 5 6','分号分隔 1–8 组，坐标为 −99 至 99 的整数'],['q','查询向量','3 4','两个整数，不能为零向量']],
  alt:['1 1; 50 50; -3 -2; 1 0','1 1'],
  time:'O(nd)',space:'O(d) 附加',
  note:'n 份文档，d 个维度，演示取 d=2。归一化将向量投到单位圆。分数相等时取先出现者，浮点运算可能产生极小差异。若单位向量已缓存，扫描只需 O(1) 附加空间。',
  code:`function unit(a: number[]) {
  const len = Math.sqrt(a.reduce((s,x)=>s+x*x,0))
  if (!len) throw Error('不能归一化零向量')
  return a.map(x => x / len)
}
function nearest(docs: number[][], q: number[]) {
  const u = unit(q)
  let id = -1, best = -Infinity
  for (let i = 0; i < docs.length; i++) {
    const a = unit(docs[i])
    let s = 0
    for (let j = 0; j < u.length; j++)
      s += u[j] * a[j]
    if (s > best) { best = s; id = i }
  }
  return { id, best }
}`,
  run(v,emit) {
    function vec(s) {
      const a=nums(s,2,-99,99)
      check(a.length===2&&(a[0]||a[1]),'每个向量必须包含两个整数，且不能同时为 0。')
      return a
    }
    const docs=v.docs.split(/[;；]/).map(vec)
    check(docs.length<=8,'请最多提供 8 个向量。')
    const q=vec(v.q), norm=a=>Math.sqrt(a[0]**2+a[1]**2), unit=a=>a.map(x=>x/norm(a))
    const u=unit(q), vs=docs.map(unit), scores=[]
    let id=-1,best=-Infinity
    const fmt=a=>'('+a.map(x=>fixed(x)).join(', ')+')'
    function frame(line,msg,i=-1,s=null,j=-1){
      const org=[110,111], xy=z=>[110+88*z[0],111-88*z[1]]
      let scene=`<circle cx="110" cy="111" r="88" fill="#f6fbfa" stroke="#b3cecb"/>`+
        edge([12,111],[208,111],gray)+edge([110,13],[110,209],gray)
      scene+=txt(245,16,'查询 '+fmt(u),teal,14,'start')
      vs.forEach((z,k)=>{
        const c=k===i?orange:k===id?teal:muted
        const y=37+k*23
        scene+=txt(246,y,key(k),c,13)+txt(266,y,'('+docs[k].join(', ')+')',c,13,'start')
          +txt(439,y,k===i&&s!=null?fixed(s,5):scores[k]!=null?fixed(scores[k],5):'—',c,14,'end')
        if(k<scores.length||k===i){
          const p=xy(z)
          scene+=edge(org,p,k===id?teal:'#c5d3d6',1.6)+circle(...p,4,c)
        }
      })
      scene+=edge(org,xy(u),teal,3)+circle(...xy(u),6,teal)
      if(i>=0){
        scene+=edge(org,xy(vs[i]),orange,2.5,'stroke-dasharray="6 3"')+circle(...xy(vs[i]),4,orange)
        if(j===1)scene+=edge(xy(vs[i]),xy(u.map(x=>x*s)),orange,1.3,'stroke-dasharray="3 3"')
      }else if(id>=0) scene+=circle(...xy(vs[id]),4,orange)
      emit(line,msg,{'比较文档':i>=0?key(i):'—','首位':id>=0?key(id):'—','最高分':id>=0?fixed(best,5):'—'},
        svg(455,218,scene,'青色为查询方向，橙色为当前比较或最终最佳文档')+
        row('青色为查询，橙色为当前文档',i>=0?['查询 '+fmt(u),key(i)+' '+fmt(vs[i])]:['查询 '+fmt(u)]))
    }
    frame([2,3,4,7],`将查询向量 ${fmt(q)} 除以长度 ${fixed(norm(q))}，单位方向为 ${fmt(u)}。`)
    for(const [i,a] of vs.entries()){
      frame([2,4,10],`将文档 ${key(i)} 归一化到单位圆，得到 ${fmt(a)}。`,i)
      let s=0
      for(let j=0;j<2;j++){
        s+=a[j]*u[j]
        frame([12,13],`第 ${j+1} 维累加 ${fixed(u[j])} × ${fixed(a[j])}，点积暂为 ${fixed(s,5)}。`,i,s,j)
      }
      const better=s>best
      scores[i]=s
      if(better){best=s;id=i}
      frame(14,better?`${key(i)} 以 ${fixed(s,5)} 暂列第一。`:'当前分数不超过最高分，保留原候选。',i,s,1)
    }
    frame(16,`最相似的是文档 ${key(id)}（下标 ${id}），余弦相似度约 ${fixed(best,5)}。`)
  }
})


add({
  id:'hnsw',sec:'07.4',title:'HNSW 双层候选搜索',
  summary:'在固定的双层图上先贪心导航，再扩展底层候选。切换示例比较搜索宽度和漏召回。',
  fields:[['q','查询点 x y','5 4','两个 0–10 的整数'],['ef','候选上限 ef','1','1–8，越宽通常要检查越多点'],['entry','高层入口','A','A、D 或 F']],
  alt:['5 4','2','A'],
  time:'O(V² + E)',space:'O(V)',
  note:'只模拟 HNSW 的查询，固定二维坐标与预建边，不含建图。V 为节点数，E 为边数。为便于跟踪，本例线性寻找最近待查点并有序插入候选，生产实现常用堆。最终穷举核对另计。',
  code:`// 固定图的 0..7 分别为 A..H
const points = [[1,2],[4,1],[8,2],[9,6],
                [7,9],[3,8],[1,6],[5,5]]
const topLayer = [0,3,5]
const links = [[1,6],[0,2],[1,3,7],[2,4],
               [3,5,7],[4,6,7],[5,0],[2,4,5]]
function search(q: number[], ef: number, cur: number) {
  const d = (i: number) =>
    (points[i][0]-q[0])**2+(points[i][1]-q[1])**2
  for (const i of topLayer)
    if (d(i) < d(cur)) cur = i
  const todo = new Set([cur]), seen = new Set([cur])
  const best = [cur]
  while (todo.size) {
    let a = todo.values().next().value!
    for (const i of todo) if (d(i) < d(a)) a = i
    todo.delete(a)
    if (d(a) > d(best[best.length-1])) break
    for (const b of links[a]) {
      if (seen.has(b)) continue
      seen.add(b)
      const far = best[best.length-1]
      if (best.length === ef && d(b) >= d(far))
        continue
      let j = best.length
      while (j && d(best[j-1]) > d(b)) j--
      best.splice(j, 0, b)
      if (best.length > ef) best.pop()
      todo.add(b)
    }
  }
  return best[0]
}`,
  run(v,emit){
    const q=nums(v.q,2,0,10), ef=int(v.ef,1,8,'ef'),top=[0,3,5], points=[[1,2],[4,1],[8,2],[9,6],[7,9],[3,8],[1,6],[5,5]]
    const adj=[[1,6],[0,2],[1,3,7],[2,4],[3,5,7],[4,6,7],[5,0],[2,4,5]]
    check(q.length===2,'查询点需要 x 和 y 两个坐标。')
    const entry=v.entry.trim().toUpperCase()
    check(/^[ADF]$/.test(entry),'入口只能是 A、D 或 F。')
    let cur='ABCDEFGH'.indexOf(entry)
    const d=i=>(points[i][0]-q[0])**2+(points[i][1]-q[1])**2
    const todo=new Set(),seen=new Set(),best=[]
    const xy=([x,y])=>[35+x*24,191-y*17]
    let low=false,visited=0
    function frame(line,msg,a=-1,b=-1){
      const u=low?best[0]:cur
      let scene=box(35,21,240,170,'#f3f8f8')
      for(let i=0;i<=10;i+=2){
        const p=xy([i,0]),t=xy([0,i])
        scene+=edge(p,xy([i,10]),gray,1)+edge(t,xy([10,i]),gray,1)
          +txt(p[0],215,i,muted,12)+txt(11,t[1]+4,i,muted,12)
      }
      const edges=low?adj.map((xs,i)=>xs.filter(z=>z>i).map(z=>[i,z])).flat():[[0,3],[3,5],[5,0]]
      for(const [i,j] of edges)scene+=edge(xy(points[i]),xy(points[j]),'#9db7bd',1.7)
      if(a>=0&&b>=0&&a!==b)scene+=edge(xy(points[a]),xy(points[b]),orange,2.8)
      const [qx,qy]=xy(q)
      scene+=edge(xy(points[u]),[qx,qy],teal,1.6,'stroke-dasharray="5 3"')
      for(let i=0;i<points.length;i++){
        const [x,y]=xy(points[i])
        if(!low&&!top.includes(i))continue
        const color=i===b?orange:i===u?teal:i===a?dark:seen.has(i)?'#748b9b':'#d5e3e7'
        scene+=circle(x,y,12,color)+txt(x,y+4.5,key(i),color==='#d5e3e7'?dark:'white')
      }
      scene+=`<circle cx="${qx}" cy="${qy}" r="16" fill="none" stroke="${orange}" stroke-width="2" stroke-dasharray="3 2"/>`
      scene+=txt(304,35,low?'底层 · 扩展':'高层 · 导航',dark,15,'start')+
        txt(304,64,`目标 (${q.join(', ')})`,orange,14,'start')+
        txt(304,92,'最近 '+key(u)+' · d²='+d(u),teal,14,'start')+
        txt(304,120,'橙圈表示查询点',muted,13,'start')+
        txt(304,144,'候选按 d² 升序',muted,13,'start')+
        txt(304,168,'相等时保留先到者',muted,13,'start')
      emit(line,msg,{'层级':low?'底层':'高层','底层发现':seen.size,'已扩展':visited,'最佳 d²':d(u)},
        svg(457,222,scene,'双层近邻图，橙圈为查询点')+row('待检查集合',[...todo].map(key))+
        row('候选与距离平方',best.map(i=>key(i)+' · '+d(i)),[best.indexOf(b)],[0]))
    }
    frame([2,3,4],`高层从 ${key(cur)} 进入。高层三个点两两相连，使用距离平方避免开方。`)
    for(const i of top){
      if(i===cur)continue
      const old=cur
      if(d(i)<d(cur))cur=i
      frame([10,11],`比较 ${key(i)} 的 ${d(i)} 和 ${key(old)} 的 ${d(old)}，${old===cur?'保留':'移动到'} ${key(cur)}。`,old,i)
    }
    low=true;todo.add(cur);seen.add(cur);best.push(cur)
    frame([12,13],`从 ${key(cur)} 下沉至底层。最多保留 ${ef} 个候选。`)
    while(todo.size){
      let a=todo.values().next().value
      for(const i of todo)if(d(i)<d(a))a=i
      todo.delete(a)
      frame([15,16,17],`从待检查集合中选出最近的 ${key(a)}，距离平方为 ${d(a)}。`,a)
      if(d(a)>d(best.at(-1))){
        frame(18,'最近的待查点仍比候选表末位更远，提前停止扩展。',a)
        break
      }
      visited++
      for(const b of adj[a]){
        if(seen.has(b))continue
        seen.add(b)
        frame([19,20,21],`沿 ${key(a)} → ${key(b)} 发现新节点，距离平方为 ${d(b)}。`,a,b)
        if(best.length===ef&&d(b)>=d(best.at(-1))){
          frame([22,23,24],`候选已满，${key(b)} 不比最远的 ${key(best.at(-1))} 更近，跳过。`,a,b)
          continue
        }
        let j=best.length
        while(j&&d(best[j-1])>d(b))j--
        best.splice(j,0,b)
        const lost=best.length>ef?best.pop():null
        todo.add(b)
        frame([26,27,28,29],`${key(b)} 加入待查和候选。${lost==null?'':'候选表移除 '+key(lost)+'，其待查资格仍保留。'}`,a,b)
      }
    }
    const optimum=Math.min(...points.map((_,i)=>d(i))),winners=indices(points,(_,i)=>d(i)===optimum).map(key)
    frame(32,`返回 ${key(best[0])}。全量扫描最近为 ${winners.join('、')}，d² = ${optimum}。${d(best[0])===optimum?'本次找到了精确最近邻。':'本次漏召回，试着调高 ef。'}`)
  }
})

add({
  id:'rrf',sec:'07.4',title:'RRF 倒数排名融合',
  summary:'将词法与向量召回的名次转换为分数，观察两路靠前和单路第一谁更有优势。',
  fields:[['text','词法榜','A B C D','按名次输入 1–6 个不同编号，用空格隔开'],['semantic','向量榜','E C B F','每个编号 1–4 位字母或数字，合并至多 10 个编号'],['c','平滑常数 c','60','0–999，越大越弱化名次差距']],
  alt:['A B C D','E C B F','0'],
  time:'O(L + U log U)',space:'O(U)',
  note:'L 为两榜条目之和，U 为不同编号数。假设 Map 更新均摊常数，最终按比较排序估算。名次从 1 开始，未出现不贡献分数，同分以首次出现为先。',
  code:`function rrf(lists: string[][], c: number) {
  const scores = new Map<string, number>()
  for (const list of lists) {
    for (let i = 0; i < list.length; i++) {
      const key = list[i]
      const gain = 1 / (c + i + 1)
      const value = (scores.get(key) ?? 0) + gain
      scores.set(key, value)
    }
  }
  return [...scores].sort((a,b) => b[1] - a[1])
}`,
  run(v,emit){
    function parse(s) {
      const a=s.trim().split(/[，,\s]+/)
      check(a.length<=6&&a.every(x=>/^[0-9A-Za-z]{1,4}$/.test(x)),'每份榜单输入 1–6 个编号，每个编号为 1–4 位字母或数字。')
      check(new Set(a).size===a.length,'同一个榜单不能重复出现相同编号。')
      return a
    }
    const lists=[parse(v.text),parse(v.semantic)],c=int(v.c,0,999,'平滑常数')
    const keys=[...new Set(lists.flat())]
    check(keys.length<=10,'合并后编号不能超过 10 个。')
    const scores=new Map(),parts=new Map(keys.map(k=>[k,[0,0]]))
    let count=0
    function frame(line,msg,s=-1,i=-1,final=false){
      const order=final?[...scores.keys()].sort((a,b)=>scores.get(b)-scores.get(a)):keys
      const cur=s<0?'':lists[s][i],max=2/(c+1)
      let body=txt(50,15,'词法贡献',teal,13,'start')+txt(161,15,'向量贡献',dark,13,'start')+txt(434,15,'累计分',muted,13,'end')
      order.forEach((k,j)=>{
        const y=25+j*22, [a,b]=parts.get(k).map(x=>x/max*280)
        body+=txt(43,y+13,k,k===cur?orange:dark,13,'end')+box(51,y,280,16,gray)
        if(a)body+=box(51,y,a,16,teal)
        if(b)body+=box(51+a,y,b,16,dark)
        body+=txt(434,y+13,(scores.get(k)??0).toFixed(6),k===cur?orange:dark,13,'end')
      })
      emit(line,msg,{'已处理':count+'/'+lists.flat().length,'文档数':scores.size,'当前项':cur||'—'},
        row('词法榜',lists[0],[s===0?i:-1],indices(lists[0],(_,j)=>j<count))+
        row('向量榜',lists[1],[s===1?i:-1],indices(lists[1],(_,j)=>j+lists[0].length<count))+
        svg(445,30+order.length*22,body,'每个文档的两榜贡献与融合分'))
    }
    frame(2,'每个文档从零分开始。条形最大长度对应两路均排第一。')
    for(const [s,list] of lists.entries())for(const [i,k] of list.entries()){
      const gain=1/(c+i+1)
      frame([5,6],`${s?'向量':'词法'}榜中 ${k} 排第 ${i+1}，贡献 1 / (${c} + ${i+1}) ≈ ${gain.toFixed(6)}。`,s,i)
      scores.set(k,(scores.get(k)??0)+gain);parts.get(k)[s]=gain;count++
      frame([7,8],`${k} 的融合分现在为 ${scores.get(k).toFixed(6)}。`,s,i)
    }
    const order=[...scores].sort((a,b)=>b[1]-a[1])
    frame(11,'按融合分降序排列，最终顺序为 '+order.map(([k])=>k).join(' → ')+'。',-1,-1,true)
  }
})

