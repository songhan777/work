// 第五章。所有图形依据本帧的数值状态构建，不依赖外部资源。

  const ink='#15384a', jade='#007367', coral='#b94c28', grey='#526d7c',
        hair='#c8d9de', sky='#eaf2f6', sea='#d9f1eb', sand='#ffeddf'
  const fmt=(n,d=2)=>String(+n.toFixed(d))
  const rect=(x,y,w,h,fill,stroke='none',r=3,extra='')=>
    `<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${Math.max(0,h)}" fill="${fill}" stroke="${stroke}" rx="${r}" ${extra}/>`
  const label=(x,y,s,c=ink,size=13,anchor='middle',weight=500)=>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="central" fill="${c}" font-size="${size}" font-weight="${weight}">${String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}</text>`
  const line=(x,y,a,b,c=hair,w=1,dash='')=>
    `<line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="${c}" stroke-width="${w}" stroke-dasharray="${dash || 'none'}" />`
  const dot=(x,y,c=jade,r=4)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="white" stroke-width="1.5"/>`
  const poly=(pts,c,w=2,fill='none')=>pts.length<2?'':`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="${fill}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`
  const fig=(alt,body,h=196)=>svg(420,h,body,alt)
  function numeric(s,name,min,max,int=true){
    if(!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(String(s).trim()) || +s<min || +s>max || (int&&!Number.isInteger(+s)))
      throw Error(`${name}需为 ${min} 至 ${max} 的${int?'整数':'数值'}`)
    return +s
  }
  function seq(s,name,min,max,n=16,least=1){
    const ss=String(s).trim().split(/\s*[,，]\s*|\s+/)
    if(ss.length>n || ss.length<least || !ss[0]) throw Error(`${name}请输入 ${least} 至 ${n} 项，用逗号分隔`)
    return ss.map(x=>numeric(x,name,min,max))
  }

  add({
    id:'masonry',sec:'05.1',title:'瀑布流最低列分配',
    summary:'等宽卡片依次放进当前最低的列，平局时选择最左列。',
    fields:[['h','卡片高度','4, 7, 3, 5, 4, 6, 5, 8','1～20，最多 14 张'],['c','列数','3','2～6 列']],
    alt:['4 7 3 5','3'],
    time:'O(nc)',space:'O(c)',
    note:'n 张卡片各扫描 c 列，只保留列高。若列数很多，维护最小堆可降至 O(c + n log c)。',
    code:`function masonry(a: number[], cols: number) {
  const bottom = Array<number>(cols).fill(0)
  for (const height of a) {
    let k = 0
    for (let i = 1; i < cols; i++) {
      if (bottom[i] < bottom[k]) k = i
    }
    bottom[k] += height
  }
  return bottom
}`,
    run(v,emit) {
      const a=seq(v.h,'高度',1,20,14), c=int(v.c,2,6,'列数')
      const bottom=Array(c).fill(0), placed=[]
      // 预估最终画幅，便于逐帧比较高度
      const end=bottom.slice()
      for(const x of a) end[end.indexOf(Math.min(...end))]+=x
      const scale=142/Math.max(...end), w=400/c
      function view(k=-1, j=-1, fresh=false) {
        let b=''
        bottom.forEach((d,i)=>{
          const x=10+i*w
          b+=rect(x+3,25,w-6,148,k===i?sand:sky)+label(x+w/2,11,'列 '+(i+1),i===k?coral:grey)
          b+=label(x+w/2,185,d,k===i?coral:ink,14,'middle',700)
        })
        placed.forEach(([i,y,h],t)=>{
          const hot=fresh && t===placed.length-1, x=10+i*w
          b+=rect(x+4,27+y*scale,w-8,Math.max(1,h*scale-1),hot?coral:(t%2?jade:'#236278'),'white',2)
          if(h*scale>=13) b+=label(x+w/2,27+(y+h/2)*scale-1,'#'+(t+1),'white',12)
        })
        return fig('卡片按编号从上到下排列，底部为各列累计高度',b)+row('依次放入',a,j<0?[]:[j],placed.map((_,i)=>i))
      }
      emit(2,'每列从高度 0 开始。卡片内为序号，底部为列高。',{列数:c,已放置:0},view())
      a.forEach((h,j)=>{
        let k=0
        for(let i=1;i<c;i++) if(bottom[i]<bottom[k]) k=i
        emit([4,5,6],`第 ${j+1} 张高 ${h}，第 ${k+1} 列最矮，从高度 ${bottom[k]} 开始排。`,{目标列:k+1,已放置:j},view(k,j))
        placed.push([k,bottom[k],h])
        bottom[k]+=h
        emit(8,`放入后，第 ${k+1} 列底部变为 ${bottom[k]}。`,{已放置:j+1,最大高度:Math.max(...bottom)},view(k,j,true))
      })
      emit(10,`各列最终高度为 ${bottom.join('、')}。`,{已放置:a.length,最大高度:Math.max(...bottom)},view())
    }
  })

  add({
    id:'linebreak',sec:'05.1',title:'动态规划均衡换行',
    summary:'枚举每行起点，最小化各行剩余宽度的平方和。末行同样计分。',
    fields:[['a','不可拆块宽度','6, 2, 2, 6','1～30，最多 9 块'],['w','行宽上限','10','1～60，不小于最宽块']],
    alt:['4 3 2 4 4 2 2','9'],
    time:'O(n²)',space:'O(n)',
    note:'n 个块至多尝试 n(n+1)/2 个区间。向前累加行宽，每次转移只需常数工作，另存前驱以复原分行。',
    code:`function wrap(a: number[], w: number) {
  const cost = Array(a.length + 1).fill(Infinity)
  const prev: number[] = []
  cost[0] = 0
  for (let j = 1; j <= a.length; j++) {
    let width = 0
    for (let i = j - 1; i >= 0; i--) {
      width += a[i]
      if (width > w) break
      const trial = cost[i] + (w - width) ** 2
      if (trial < cost[j]) {
        cost[j] = trial
        prev[j] = i
      }
    }
  }
  const ends: number[] = []
  for (let j = a.length; j; j = prev[j])
    ends.push(j)
  return { cost: cost[a.length], ends: ends.reverse() }
}`,
    run(v,emit) {
      const a=seq(v.a,'块宽',1,30,9),w=int(v.w,1,60,'行宽')
      check(Math.max(...a)<=w,'有块超过行宽，请增大行宽或拆分超长块。')
      const cost=Array(a.length+1).fill(Infinity), prev=[]
      cost[0]=0
      const getEnds=j=>{const out=[];for(;j;j=prev[j])out.unshift(j);return out}
      function view(j=0,i=-1,width=0){
        const ends=getEnds(i<0?j:i)
        if(i>=0) ends.push(j)
        let b=label(10,11,'前缀最优分行',jade,13,'start')+label(406,11,i<0?'行宽 '+w:'橙色为试排',i<0?grey:coral,13,'end')
        const h=Math.min(39,150/a.length),s=310/Math.max(w,width)
        let start=0
        for(let t=0;t<Math.max(1,ends.length);t++) {
          const y=30+h*t, trial=i>=0 && t===ends.length-1
          b+=rect(16,y,w*s,h-3,sky,hair)
          let x=0
          for(let k=start;k<(ends[t]??0);k++){
            const l=a[k]*s
            b+=rect(16+x,y,l,h-3,trial?coral:jade,'white')
            if(l>17) b+=label(16+x+l/2,y+(h-3)/2,a[k],'white',12)
            x+=l
          }
          b+=label(400,y+(h-3)/2,fmt(x/s)+' / '+w,trial?coral:grey,13,'end')
          start=ends[t]
        }
        b+=line(16+w*s,24,16+w*s,30+h*Math.max(1,ends.length),ink,1.5,'4 3')
        return fig('每行右侧标明已用宽度与行宽上限',b,Math.max(100,38+h*Math.max(1,ends.length)))+
          row('块宽',a,a.map((_,k)=>k).filter(k=>i>=0&&k>=i&&k<j),a.map((_,k)=>k).filter(k=>k<j))+
          row('最小代价',cost.map(n=>isFinite(n)?n:'∞'),[j],[],[],true)
      }
      emit([2,4],'空前缀代价为 0。按块数从小到大求出每个前缀的最优解。',{已排:0,代价:0},view())
      for(let j=1;j<=a.length;j++){
        let width=0
        for(let i=j-1;i>=0;i--){
          width+=a[i]
          if(width>w){
            emit([8,9],`这一行宽 ${width}，超过 ${w}。再往前只会更宽，结束当前枚举。`,{前缀:j,最优:cost[j]},view(j,i,width))
            break
          }
          const trial=cost[i]+(w-width)**2, better=trial<cost[j]
          if(better){cost[j]=trial;prev[j]=i}
          emit(better?[10,12,13]:[10,11],`试排第 ${i+1}～${j} 块。${cost[i]} + (${w} − ${width})² = ${trial}，${better?'更新最低代价。':'保持原方案。'}`,{前缀:j,试排:trial,最优:cost[j]},view(j,i,width))
        }
      }
      const ends=getEnds(a.length)
      emit([18,19,20],`沿前驱回溯，分行结束于第 ${ends.join('、')} 块，最小总代价 ${cost[a.length]}。`,{行数:ends.length,代价:cost[a.length]},view(a.length))
    }
  })

  add({
    id:'snap',sec:'05.2',title:'吸附与迟滞',
    summary:'进入参考线的距离为 6 像素，保持吸附的距离放宽到 10 像素。',
    fields:[['a','拖动轨迹 x','94 97 104 106 110 113 120','整数 −200～200，最多 20 个'],['g','参考线 x','100 116','整数 −200～200，最多 6 条'],['z','缩放倍数','2','0.25～5']],
    alt:['10 16 24 28 31 38 44 55','20 40','1'],
    time:'O(ng)',space:'O(1)',
    note:'固定 g 条参考线，n 次输入每次至多扫一遍。只保留当前吸附位置，不计输出轨迹。',
    code:`function snap(path: number[], guides: number[],
              zoom: number) {
  const out: number[] = []
  let lock: number | undefined
  for (const raw of path) {
    if (lock === undefined ||
        Math.abs(raw - lock) * zoom > 10) {
      lock = undefined
      let min = 6
      for (const x of guides) {
        const d = Math.abs(raw - x) * zoom
        if (d < min || (d === min &&
            (lock === undefined || x < lock))) {
          lock = x
          min = d
        }
      }
    }
    out.push(lock ?? raw)
  }
  return out
}`,
    run(v,emit){
      const path=seq(v.a,'轨迹',-200,200,20),g=seq(v.g,'参考线',-200,200,6),z=numeric(v.z,'缩放',.25,5,false)
      const lo=Math.min(...path,...g)-12/z,hi=Math.max(...path,...g)+12/z,X=x=>22+(x-lo)*376/(hi-lo)
      let held, out=[]
      function view(raw){
        let b=label(16,14,'原始位置  '+raw,coral,14,'start',700)+label(404,14,'预览位置  '+(held??raw),jade,14,'end',700)
        for(const x of g)b+=rect(X(x-6/z),44,X(6/z)-X(-6/z),88,sea,'none',0)
        if(held!==undefined)b+=rect(X(held-10/z),40,X(10/z)-X(-10/z),96,'none',jade,4,'stroke-dasharray="5 3"')
        b+=line(20,62,400,62,grey)+line(20,114,400,114,grey)
        g.forEach(x=>{b+=line(X(x),35,X(x),141,x===held?jade:grey,1.5,'3 2')})
        b+=line(X(raw),62,X(held??raw),114,coral,2)+dot(X(raw),62,coral,7)+rect(X(held??raw)-14,102,28,24,jade,'white')
        b+=label(210,162,'浅色带内可吸附，虚线框内保持吸附',grey)
        return fig('上方为原始输入，下方为吸附后的卡片位置',b,179)+row('预览轨迹',out,[out.length-1])
      }
      emit([3,4],'先看原始轨迹。两条轨道使用同一世界坐标，实际距离要乘缩放倍数。',{缩放:z,吸附:'无'},view(path[0]))
      for(const raw of path){
        const old=held,keep=held!==undefined&&Math.abs(raw-held)*z<=10
        if(!keep){
          held=undefined
          let min=6
          for(const x of g){
            const d=Math.abs(raw-x)*z
            if(d<min||(d===min&&(held===undefined||x<held))){held=x;min=d}
          }
        }
        out.push(held??raw)
        const msg=keep?`距已锁定的 ${held} 仅 ${fmt(Math.abs(raw-held)*z)} px，保持吸附。`:
          (old!==undefined?'已超出原吸附范围。':'')+(held===undefined?'没有参考线落在 6 px 内，使用原始坐标。':`参考线 ${held} 距离 ${fmt(Math.abs(raw-held)*z)} px，吸附到此。`)
        emit(keep?[6,7,19]:held===undefined?[11,19]:[14,15,19],msg,{输入:raw,吸附:held??'无',输出:held??raw},view(raw))
      }
      emit(21,`输出轨迹为 ${out.join('、')}。`,{点数:path.length,终点:out.at(-1)},view(path.at(-1)))
    }
  })

  add({
    id:'aabb',sec:'05.2',title:'AABB 矩形碰撞',
    summary:'分别查看矩形在 X、Y 轴上的投影。贴边不算重叠。',
    fields:[['a','矩形 A','8, 12, 48, 35','x, y, 宽, 高，坐标 0～100，尺寸 1～100'],['b','矩形 B','41, 30, 36, 26','x, y, 宽, 高，坐标 0～100，尺寸 1～100']],
    alt:['10 15 30 35','40 25 28 32'],
    time:'O(1)',space:'O(1)',note:'每对矩形只做两次区间裁剪，宽高必须为正。逐对检查 n 个矩形时需要 O(n²) 次比较。',
    code:`type Box = [number, number, number, number]
function collide(a: Box, b: Box) {
  const [x, y, w, h] = a
  const [u, v, s, t] = b
  const left = Math.max(x, u)
  const right = Math.min(x + w, u + s)
  const top = Math.max(y, v)
  const bottom = Math.min(y + h, v + t)
  const dx = Math.max(0, right - left)
  const dy = Math.max(0, bottom - top)
  return dx > 0 && dy > 0
}`,
    run(v,emit) {
      const a=seq(v.a,'矩形 A',0,100,4,4),b=seq(v.b,'矩形 B',0,100,4,4)
      check(Math.min(a[2],a[3],b[2],b[3])>0,'矩形的宽和高必须大于 0。')
      const [x,y,w,h]=a,[u,r,s,t]=b,
            L=Math.max(x,u),R=Math.min(x+w,u+s),T=Math.max(y,r),B=Math.min(y+h,r+t),
            dx=Math.max(0,R-L),dy=Math.max(0,B-T),hit=dx>0&&dy>0
      const x0=Math.min(x,u),y0=Math.min(y,r),W=Math.max(x+w,u+s)-x0,H=Math.max(y+h,r+t)-y0
      const z=Math.min(303/W,137/H),X=n=>222+(n-x0-W/2)*z,Y=n=>117+(n-y0-H/2)*z
      function view(step){
        let body=line(41,36,398,36)+line(41,36,41,196)
        ;[a,b].forEach(([x,y,w,h],i)=>{
          const c=i?coral:jade
          body+=rect(X(x),Y(y),w*z,h*z,c,c,0,'fill-opacity=".15" stroke-width="2"')
          if(step>=1)body+=line(X(x),10+i*10,X(x+w),10+i*10,c,5)
          if(step>=2)body+=line(11+i*10,Y(y),11+i*10,Y(y+h),c,5)
        })
        if(step>=1&&dx)body+=line(X(L),30,X(R),30,ink,5)
        if(step>=2&&dy)body+=line(31,Y(T),31,Y(B),ink,5)
        if(step===3&&hit)body+=rect(X(L),Y(T),dx*z,dy*z,ink,'none',0)
        return fig('青色矩形 A、橙色矩形 B 以及深色交集',body+label(95,207,'■  矩形 A',jade)+label(215,207,'■  矩形 B',coral)+label(335,207,'■  交集',ink),222)
      }
      emit([3,4],'从左上角和宽高还原两个矩形，Y 坐标向下增加。',{A面积:w*h,B面积:s*t},view(0))
      emit([5,6,9],`横轴取较大的左端 ${L} 和较小的右端 ${R}，交集宽度为 ${dx}。`,{左:L,右:R,交宽:dx},view(1))
      emit([7,8,10],`纵轴取较大的上端 ${T} 和较小的下端 ${B}，交集高度为 ${dy}。`,{上:T,下:B,交高:dy},view(2))
      emit(11,hit?`两个投影都有正长度，重叠面积为 ${dx} × ${dy} = ${dx*dy}。`:'至少一轴交集长度为 0，矩形未重叠。',{交宽:dx,交高:dy,面积:dx*dy},view(3))
    }
  })

  add({
    id:'viewport',sec:'05.3',title:'视口逆变换与裁剪',
    summary:'将宽 800 px 的屏幕映回世界坐标，分别判断节点与相邻连线是否可见。',
    fields:[['a','节点横坐标','50 155 350 400 550','−1000～1000，按连线顺序，2～12 个'],['tx','水平平移','-200','−1000～1000 px'],['z','缩放','2','0.5～5 倍'],['pad','预留','0','0～150 px']],
    alt:['50 550','-200','2','0'],
    time:'O(n)',space:'O(1)',
    note:'单轴投影，所有点在同一条水平线上。计算范围只需常数时间，扫描 n 个点和 n−1 段边，计数不存结果。',
    code:`function cull(xs: number[], tx: number,
              z: number, pad: number) {
  const lo = (-pad - tx) / z
  const hi = (800 + pad - tx) / z
  let nodes = 0, edges = 0
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i]
    if (x >= lo && x <= hi) nodes++
    if (i === 0) continue
    const u = xs[i - 1]
    if (Math.max(x, u) >= lo &&
        Math.min(x, u) <= hi) edges++
  }
  return { nodes, edges }
}`,
    run(v,emit){
      const a=seq(v.a,'节点',-1000,1000,12,2),tx=int(v.tx,-1000,1000,'平移'),z=numeric(v.z,'缩放',.5,5,false),p=int(v.pad,0,150,'预留')
      const l=(-p-tx)/z,h=(800+p-tx)/z,min=Math.min(l,...a),max=Math.max(h,...a),X=x=>16+(x-min)*388/(max-min)
      const incl=x=>x>=l&&x<=h, seg=i=>Math.max(a[i],a[i-1])>=l&&Math.min(a[i],a[i-1])<=h
      let nodes=0,edges=0
      function view(i=-1,edge=false){
        let b=rect(X(l),40,X(h)-X(l),115,sand,coral,0)+rect(X(-tx/z),40,X((800-tx)/z)-X(-tx/z),115,sea,jade,0)
        b+=label(16,17,'左界 '+fmt(l),ink,14,'start')+label(404,17,'右界 '+fmt(h),ink,14,'end')
        b+=line(14,98,406,98,hair,2)
        for(let j=1;j<a.length;j++){
          const y=48+94*(j-1)/Math.max(1,a.length-2)
          const active=j===i&&edge,done=j<i||active
          b+=line(X(a[j-1]),98,X(a[j-1]),y,hair)+line(X(a[j]),98,X(a[j]),y,hair)
          b+=line(X(a[j-1]),y,X(a[j]),y,active?coral:done&&seg(j)?jade:hair,active?4:2.5)
        }
        a.forEach((x,j)=>{b+=dot(X(x),98,j===i?coral:j<i&&incl(x)?jade:grey,j===i?7:5)})
        b+=label(210,178,'青色为屏内范围，橙框含预留量',grey)
        return fig('横轴为世界坐标，错开相邻边便于查看',b)+row('节点 x',a,[i],a.map((x,j)=>incl(x)&&j<i?j:-1))
      }
      emit([3,4],`反向平移，再除以 ${z}。保留世界坐标区间 [${fmt(l)}, ${fmt(h)}]。`,{左界:fmt(l),右界:fmt(h)},view())
      a.forEach((x,i)=>{
        if(incl(x)) nodes++
        emit([7,8],`节点 ${x} ${incl(x)?'落在保留区间内。':'位于保留区间外。'}`,{节点:nodes,连线:edges},view(i))
        if(i){
          if(seg(i)) edges++
          emit([10,11,12],`连线 ${a[i-1]} → ${x} ${seg(i)?'与区间相交，需要绘制。':'完全在区间外，跳过。'}`,{节点:nodes,连线:edges},view(i,true))
        }
      })
      emit(14,`保留 ${nodes} 个节点和 ${edges} 条边。跨越视口的线段也能被检出。`,{节点:nodes,连线:edges},view(a.length))
    }
  })

  add({
    id:'layered',sec:'05.3',title:'有向图分层布局',
    summary:'从入度为零的节点向后传播，按最长前驱路径确定列号。',
    fields:[['edges','有向边','AB AC BD CE DE EF','用 A～H 写起点与终点，AB 表示 A → B，空格分隔，最多 12 条']],
    alt:['AB AC BD CD DB DE'],
    time:'O(V + E)',space:'O(V + E)',
    note:'V 个节点，E 条边。用邻接表和队列算层号，另行绘制简化示意图。未出队的节点可能成环或受上游环阻塞。',
    code:`function layer(edges: string[]) {
  const out = new Map<string, string[]>()
  const need = new Map<string, number>()
  const depth = new Map<string, number>()
  for (const [a,b] of edges) {
    if (!out.has(a)) out.set(a, [])
    out.get(a)!.push(b)
    need.set(a, need.get(a) ?? 0)
    need.set(b, (need.get(b) ?? 0) + 1)
  }
  const q = [...need.keys()].filter(x => !need.get(x))
  for (const x of q) depth.set(x, 0)
  for (let i = 0; i < q.length; i++) {
    const x = q[i]
    for (const y of out.get(x) ?? []) {
      const d = (depth.get(x) ?? 0) + 1
      depth.set(y, Math.max(depth.get(y) ?? 0, d))
      need.set(y, need.get(y)! - 1)
      if (!need.get(y)) q.push(y)
    }
  }
  return q.map(x => [x, depth.get(x)])
}`,
    run(v,emit){
      const edges=v.edges.trim().toUpperCase().split(/[,\s，]+/)
      check(edges.length<=12 && edges.every(e=>/^[A-H]{2}$/.test(e)&&e[0]!==e[1]),'请用 AB AC 这样的边，字母 A～H，起点和终点不同，最多 12 条。')
      check(new Set(edges).size===edges.length,'有向边重复，请删去重复项。')
      const out={},need={},depth={}
      for(const [a,b] of edges){
        ;(out[a]??=[]).push(b)
        need[a]??=0
        need[b]=(need[b]??0)+1
      }
      const names=Object.keys(need),q=names.filter(x=>!need[x])
      q.forEach(x=>depth[x]=0)
      function view(head,hot='',blocked=false){
        const groups=[]
        for(const x of q)(groups[depth[x]]??=[]).push(x)
        const pending=names.filter(x=>!q.includes(x))
        const cols=groups.length
        if(pending.length)groups.push(pending)
        const H=Math.max(180,38+Math.max(...groups.map(g=>g.length))*32),pos={}
        let b='',nodes=''
        groups.forEach((g,k)=>{
          const x=14+(k+.5)*392/groups.length, w=392/groups.length-6
          b+=rect(x-w/2,27,w,H-33,k===cols?(blocked?sand:sky):'#eff8f6')
          b+=label(x,13,k===cols?(blocked?'受阻':'待定'):'层 '+k,k===cols?grey:jade,13)
          g.forEach((node,j)=>{
            const y=31+(j+.5)*(H-42)/g.length
            pos[node]=[x,y]
            const fill=node===hot.at(-1)?coral:q.includes(node)?jade:grey
            nodes+=dot(x,y,fill,14)+label(x,y,node,'white',14,'middle',700)
          })
        })
        for(const [a,c] of edges){
          const [x,y]=pos[a],[u,r]=pos[c],angle=Math.atan2(r-y,u-x),dx=Math.cos(angle),dy=Math.sin(angle)
          const color=hot===a+c?coral:need[a]?'#a3b6c2':'#488579'
          const ex=u-14*dx,ey=r-14*dy
          b+=line(x,y,ex,ey,color,hot===a+c?3:1.5)
          b+=poly([[ex-6*dx+3*dy,ey-6*dy-3*dx],[ex,ey],[ex-6*dx-3*dy,ey-6*dy+3*dx]],color,1.8)
        }
        return fig('已定层的点按层号排列，最右侧显示未确定层号的点',b+nodes,H)+row('就绪队列',q.slice(head),[0])
      }
      emit([8,9,11,12],`先把入度为零的节点 ${q.join('、')||'（无）'} 放入第 0 层。`,{节点:names.length,边:edges.length,就绪:q.length},view(0))
      for(let i=0;i<q.length;i++){
        const x=q[i]
        emit([13,14],`取出 ${x}，它的层号为 ${depth[x]}。`,{已处理:i+1,层号:depth[x]},view(i+1,x))
        for(const y of out[x]??[]){
          depth[y]=Math.max(depth[y]??0,depth[x]+1)
          if(!--need[y])q.push(y)
          emit([16,17,18,19],`${x} → ${y}，${y} 至少在第 ${depth[y]} 层。${need[y]?'还有 '+need[y]+' 个前驱。':'前驱已全部处理，确定层号。'}`,{候选层:depth[y],剩余入度:need[y]},view(i+1,x+y))
        }
      }
      const blocked=names.filter(x=>need[x])
      emit(22,blocked.length?`${blocked.join('、')} 因环而受阻，不能确定层号。`:`各节点层号为 ${q.map(x=>x+'='+depth[x]).join('，')}。`,{已分层:q.length,受阻:blocked.length},view(q.length,'',true))
    }
  })

  add({
    id:'blur',sec:'05.4',title:'两遍可分离卷积',
    summary:'对单通道图先横向后纵向平滑。边缘处用最靠近的像素补齐。',
    fields:[['pic','方形像素阵列','0 0 0 / 0 255 0 / 0 0 0','每行用 / 分开，3×3～5×5，灰度 0～255']],
    alt:['0 0 255 255 / 0 0 255 255 / 0 0 255 255 / 0 0 255 255'],
    time:'O(WH)',space:'O(WH)',
    note:'宽 W、高 H。固定 3 个系数时每像素每遍只读 3 项。换为长度 k 的可分离核，时间为 O(WHk)。',
    code:`function smooth(src: number[][]) {
  const h = src.length, w = src[0].length
  for (const horizontal of [true, false]) {
    const out = src.map(line => line.map(() => 0))
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const m = src[y][x]
        const a = horizontal
          ? src[y][Math.max(0, x - 1)]
          : src[Math.max(0, y - 1)][x]
        const b = horizontal
          ? src[y][Math.min(w - 1, x + 1)]
          : src[Math.min(h - 1, y + 1)][x]
        out[y][x] = (a + 2 * m + b) / 4
      }
    }
    src = out
  }
  return src
}`,
    run(v,emit){
      let src=v.pic.split('/').map(r=>seq(r,'每行灰度',0,255,5,3))
      const n=src.length
      check(n>=3&&n<=5&&src.every(r=>r.length===n),'请用 / 分开行，行数与列数相同，边长 3～5。')
      function view(out,H,x=-1,y=-1){
        let b=label(100,13,H?'输入像素':'横向结果',grey)+label(320,13,H?'横向结果':'纵向结果',jade)
        const w=Math.min(48,180/n)
        for(let d=0;d<2;d++)for(let r=0;r<n;r++)for(let c=0;c<n;c++){
          const px=(d?out:src)[r][c],X=100+220*d+(c-n/2)*w,Y=30+r*w
          const mid=x===c&&y===r,adj=!d&&x>=0&&(H?r===y&&Math.abs(c-x)<=1:c===x&&Math.abs(r-y)<=1)
          const p=Math.round(px),fill=px==null?sky:`rgb(${p},${p},${p})`
          b+=rect(X+1,Y+1,w-3,w-3,fill,mid?coral:adj?'#29af99':hair,3,adj||mid?'stroke-width="3"':'')
          b+=label(X+w/2,Y+w/2,px==null?'·':Math.round(px),p<130?'white':ink,n>4?12:14)
        }
        return fig('左侧为本遍输入，右侧为本遍输出。中心和目标橙框，相邻项绿框。',b,35+n*w)
      }
      const blank=()=>Array.from({length:n},()=>Array(n).fill(null))
      emit([2,3,4],'使用 [1, 2, 1] / 4 滤波。图内数值取整显示，计算始终保留小数。',{边长:n,已写:0},view(blank(),true))
      for(const H of [true,false]){
        const out=blank()
        for(let y=0;y<n;y++)for(let x=0;x<n;x++){
          const m=src[y][x],a=H?src[y][Math.max(0,x-1)]:src[Math.max(0,y-1)][x],b=H?src[y][Math.min(n-1,x+1)]:src[Math.min(n-1,y+1)][x]
          const value=out[y][x]=(a+2*m+b)/4
          emit(H?[9,12,14]:[10,13,14],`${H?'横向':'纵向'}计算 (${x}, ${y})，(${a} + 2 × ${m} + ${b}) / 4 = ${value}。`,{方向:H?'横向':'纵向',像素:`${x},${y}`,已写:y*n+x+1},view(out,H,x,y))
        }
        emit(H?17:19,H?'横向处理结束。将右侧整幅结果作为下一遍输入。':'完成纵向平滑，右侧为最终图像。',{写入总数:(H?1:2)*n*n,中心值:out[n>>1][n>>1]},view(out,H))
        src=out
      }
    }
  })

  function motion(points,i,end,goal,tag) {
    const min=Math.min(...points,goal),max=Math.max(...points,goal),span=max-min||1
    const X=v=>28+364*(v-min)/span,Y=v=>177-86*(v-min)/span,
          T=j=>28+364*j/end
    let b=line(28,38,392,38,hair,4)+label(18,12,tag,jade,13,'start')+
          label(402,12,'位置 '+fmt(points[i]),ink,14,'end',700)
    b+=line(X(goal),22,X(goal),54,coral,2,'3 2')+dot(X(points[i]),38,jade,11)
    b+=line(28,177,392,177)+line(28,91,392,91)+line(28,Y(goal),392,Y(goal),coral,1.5,'4 3')
    b+=label(18,69,'位置曲线',grey,13,'start')+label(402,69,'目标 '+goal,coral,13,'end')
    const p=points.slice(0,i+1).map((x,j)=>[T(j),Y(x)])
    b+=poly(p,jade,2.5)+dot(...p.at(-1),coral,5)+line(T(i),Y(points[i]),T(i),182,coral,1,'2 3')
    b+=label(28,193,'起点',grey,12)+label(392,193,'结束',grey,12)
    return fig('上方为当前物体与目标位置，下方是已经走过的位置曲线',b,205)
  }
  add({
    id:'ease',sec:'05.5',title:'平滑插值',
    summary:'按已过时间计算平滑步进函数，观察两端减速与中间加速。',
    fields:[['x','起点','0','−500～500'],['y','终点','200','−500～500'],['d','总时长','400','100～2000 毫秒']],
    alt:['120','-40','800'],
    time:'O(1) / 帧',space:'O(1)',
    note:'只使用起点、终点与当前时间。演示每 25 ms 采样一次，播放速度不影响模拟时间。',
    code:`function ease(x: number, y: number,
              elapsed: number, duration: number) {
  const u = Math.min(1, Math.max(0, elapsed / duration))
  const progress = u * u * (3 - 2 * u)
  return x + (y - x) * progress
}`,
    run(v,emit){
      const x=int(v.x,-500,500,'起点'),y=int(v.y,-500,500,'终点'),d=int(v.d,100,2000,'总时长'),n=Math.ceil(d/25)
      const points=Array.from({length:n+1},(_,i)=>{
        const u=Math.min(1,i*25/d)
        return x+(y-x)*u*u*(3-2*u)
      })
      points.forEach((p,i)=>{
        const t=Math.min(d,i*25),u=t/d,e=u*u*(3-2*u)
        emit(i===0?3:i===n?5:[3,4,5],i===n?`经过 ${d} ms，物体停在 ${y}。`:`时间比例 ${fmt(100*u,1)}%，位移比例 ${fmt(100*e,1)}%。`,{毫秒:t,位置:fmt(p),进度:fmt(100*e,1)+'%'},motion(points,i,n,y,'缓入缓出'))
      })
    }
  })

  add({
    id:'spring',sec:'05.5',title:'阻尼弹簧积分',
    summary:'固定步长，先更新速度再更新位置。改变阻尼，比较回弹与缓慢靠近。',
    fields:[['x','起点','0','−300～300'],['goal','目标','100','−300～300'],['c','阻尼','12','0～60，24 为临界阻尼'],['v','初速度','0','−500～500 单位/秒']],
    alt:['160','0','24','-120'],
    time:'O(t)',space:'O(1)',
    note:'质量 1，刚度 144。t 次固定积分只维护当前位置与速度，每步 1/120 秒。演示 1 秒，每帧推进 4 步。',
    code:`function spring(x: number, goal: number,
                c: number, v: number, t: number) {
  const dt = 1 / 120
  for (let i = 0; i < t; i++) {
    const a = 144 * (goal - x) - c * v
    v += a * dt
    x += v * dt
  }
  return { x, v }
}`,
    run(p,emit){
      let x=int(p.x,-300,300,'起点'),v=int(p.v,-500,500,'初速度')
      const goal=int(p.goal,-300,300,'目标'),c=int(p.c,0,60,'阻尼'),dt=1/120
      const points=[x],speeds=[v]
      for(let i=1;i<=120;i++){
        v+=(144*(goal-x)-c*v)*dt
        x+=v*dt
        if(i%4===0){points.push(x);speeds.push(v)}
      }
      const tag=c===0?'无阻尼':c<24?'欠阻尼':c===24?'临界阻尼':'过阻尼'
      points.forEach((pos,i)=>{
        const s=speeds[i]
        const msg=i===0?'从初始位置开始。橙色虚线表示目标位置。':i===30?
          `1 秒后位置 ${fmt(pos)}，速度 ${fmt(s)}。离目标还差 ${fmt(Math.abs(goal-pos))}。`:
          `已积分 ${4*i} 步，当前位移差 ${fmt(goal-pos)}，下一步加速度 ${fmt(144*(goal-pos)-c*s)}。`
        emit(!i?3:i===30?9:[5,6,7],msg,{秒:fmt(i/30,3),位置:fmt(pos),速度:fmt(s)},motion(points,i,30,goal,tag))
      })
    }
  })

  function chart(a,bins,keep,hot=[],triangle=[],band=[],txt='') {
    const min=Math.min(...a),max=Math.max(...a),X=i=>34+i*373/a.length,Y=x=>min===max?102:161-(x-min)*122/(max-min),P=i=>[X(i),Y(a[i])]
    let b=label(16,13,txt,grey,13,'start')+label(404,13,'已保留 '+keep.length,jade,13,'end')
    if(band.length)b+=rect(X(band[0]),30,X(band[1])-X(band[0]),140,sand,'none',0)
    for(const k of bins)b+=line(X(k),30,X(k),170,hair,1,'3 3')
    for(const y of new Set([min,max]))b+=line(34,Y(y),407,Y(y),hair)+label(30,Y(y),y,grey,11,'end')
    b+=poly(a.map((_,i)=>P(i)),'#87a9b6',1.7)
    if(triangle.length) {
      const [x,y]=triangle[2]
      b+=poly([...triangle,triangle[0]],coral,1.6,'#f5c4a380')+dot(x,y,coral,4)
    }
    b+=poly(keep.map(P),jade,2.5)
    a.forEach((_,i)=>{b+=dot(...P(i),keep.includes(i)?jade:'#839eaa',keep.includes(i)?5:3.5)})
    for(const i of hot)b+=dot(...P(i),coral,5.8)
    b+=label(68,186,'● 原始值',grey)+label(209,186,'● 当前比较',coral)+label(344,186,'● 已保留',jade)
    return fig('等时间间距的原始信号与采样结果，高亮当前桶',b,200)+row('保留值',keep.map(i=>a[i]))
  }
  const series='10 15 88 9 14 37 20 3 60 21 17 55 42 50 11'
  add({
    id:'envelope',sec:'05.6',title:'按桶保留极值',
    summary:'每个时间桶保留最高与最低样本，按原始时间顺序写回。',
    fields:[['a','等间隔样本',series,'−99～999，最多 24 项'],['b','列数','4','1～12 列']],
    alt:['10 610 5 11 8 22','2'],
    time:'O(n)',space:'O(1)',
    note:'扫描 n 项，每次只维护当前桶与两个极值下标。输出单独存放，b 列最多返回 min(n, 2b) 项。',
    code:`function envelope(a: number[], cols: number) {
  const out: number[] = []
  let col = -1, lo = -1, hi = -1
  function flush() {
    if (lo < 0) return
    out.push(a[Math.min(lo, hi)])
    if (lo !== hi) out.push(a[Math.max(lo, hi)])
  }
  for (let i = 0; i < a.length; i++) {
    const next = Math.floor(i * cols / a.length)
    if (next !== col) {
      flush()
      col = next
      lo = hi = i
    } else {
      if (a[i] < a[lo]) lo = i
      if (a[i] > a[hi]) hi = i
    }
  }
  flush()
  return out
}`,
    run(v,emit){
      const a=seq(v.a,'样本',-99,999,24),cols=int(v.b,1,12,'列数'),n=a.length,keep=[]
      const bins=Array.from({length:cols+1},(_,i)=>i*n/cols)
      let col=-1,lo=-1,hi=-1
      emit([2,3],`把时间范围 [0, ${n}) 均分为 ${cols} 桶。当前尚未保留样本。`,{样本:n,桶数:cols},chart(a,bins,keep,[],[],[],'按时间分桶'))
      const view=hot=>chart(a,bins,keep,hot,[],[bins[col],bins[col+1]],'第 '+(col+1)+' 桶')
      function flush(final=false){
        keep.push(Math.min(lo,hi))
        if(lo!==hi)keep.push(Math.max(lo,hi))
        emit(final?[20,6,7]:[12,6,7],lo===hi?'最高、最低在同一位置，只保留一次。':`按时间顺序保留 ${a[Math.min(lo,hi)]}、${a[Math.max(lo,hi)]}。`,{桶:col+1,保留:keep.length},view([]))
      }
      for(let i=0;i<n;i++){
        const j=Math.floor(i*cols/n),first=j!==col
        if(first){
          if(col>=0)flush()
          col=j;lo=hi=i
        }else{
          if(a[i]<a[lo])lo=i
          if(a[i]>a[hi])hi=i
        }
        emit(first?[10,13,14]:[16,17],`样本 ${i} 的值为 ${a[i]}。桶内最低 ${a[lo]}，最高 ${a[hi]}。`,{桶:col+1,最小:a[lo],最大:a[hi]},view([i]))
      }
      flush(true)
      emit(21,`从 ${n} 项保留 ${keep.length} 项，维持每个桶内极值的时序。`,{原始:n,保留:keep.length},chart(a,bins,keep,[],[],[],'极值折线'))
    }
  })

  add({
    id:'lttb',sec:'05.6',title:'LTTB 三角形采样',
    summary:'锁定首尾点，逐桶挑出与上一保留点、下一桶均值组成最大三角形的样本。',
    fields:[['a','等间隔样本',series,'−99～999，3～24 项'],['b','保留个数','6','至少 3，不超过样本数']],
    alt:['3 4 5 6 7 8 9 10 11','4'],
    time:'O(n + b)',space:'O(b)',
    note:'n 个样本、保留 b 项。各桶分别参与均值与面积计算，输出占 O(b)，其余只用常数空间。并列取最早的点。',
    code:`function lttb(a: number[], b: number) {
  const n = a.length, keep = [0]
  const edge = (k: number) =>
    1 + Math.floor(k * (n - 2) / (b - 2))
  for (let k = 0; k < b - 2; k++) {
    const l = edge(k), r = edge(k + 1)
    const end = Math.min(n, edge(k + 2))
    let x = 0, y = 0
    for (let i = r; i < end; i++) {
      x += i
      y += a[i]
    }
    x /= end - r
    y /= end - r
    const p = keep[keep.length - 1]
    let best = -1, selected = l
    for (let i = l; i < r; i++) {
      const area = Math.abs((i - p) * (y - a[p])
        - (a[i] - a[p]) * (x - p))
      if (area > best) {
        best = area
        selected = i
      }
    }
    keep.push(selected)
  }
  keep.push(n - 1)
  return keep.map(i => a[i])
}`,
    run(v,emit) {
      const a=seq(v.a,'样本',-99,999,24,3),n=a.length,b=int(v.b,3,n,'保留个数')
      const edge=k=>1+Math.floor(k*(n-2)/(b-2))
      const bins=Array.from({length:b-1},(_,i)=>edge(i)),keep=[0]
      const low=Math.min(...a),high=Math.max(...a)
      const point=(x,y)=>[34+x*373/n,low===high?102:161-(y-low)*122/(high-low)]
      emit([2,3,4],`保留首点和末点，中间 ${n-2} 个样本分为 ${b-2} 桶。`,{输入:n,目标:b},chart(a,bins,keep,[],[],[],'从首点开始'))
      for(let k=0;k<b-2;k++){
        const l=edge(k),r=edge(k+1),end=Math.min(n,edge(k+2)),p=keep.at(-1),title='第 '+(k+1)+' 桶'
        let x=0,y=0
        for(let i=r;i<end;i++){x+=i;y+=a[i]}
        x/=end-r;y/=end-r
        emit([9,13,14],`下一桶均值点为 (${fmt(x)}, ${fmt(y)})。本桶在下标 [${l}, ${r}) 内选点。`,{桶:k+1,候选:r-l},chart(a,bins,keep,[],[],[r,end],'计算下一桶均值'))
        let best=-1,selected=l
        for(let i=l;i<r;i++){
          const area=Math.abs((i-p)*(y-a[p])-(a[i]-a[p])*(x-p)),better=area>best
          if(better){best=area;selected=i}
          const tri=[point(p,a[p]),point(i,a[i]),point(x,y)]
          emit(better?[18,21,22]:[18,19,20],`样本 ${i} 的三角形面积为 ${fmt(area/2)}。${better?'更新候选。':'保留之前的候选。'}`,{样本:i,最大面积:fmt(best/2),候选:selected},chart(a,bins,keep,[i],tri,[l,r],title+'  ·  比较面积'))
        }
        keep.push(selected)
        emit(25,`第 ${k+1} 桶选中下标 ${selected}，值为 ${a[selected]}。`,{桶:k+1,保留:keep.length},chart(a,bins,keep,[],[],[l,r],title+'  ·  选点'))
      }
      keep.push(n-1)
      emit([27,28],`补上末点，保留 ${b} 项。橙色三角形用于选点，最终折线未必保留全部尖峰。`,{原始:n,保留:keep.length},chart(a,bins,keep,[],[],[],'采样折线'))
    }
  })

  add({
    id:'sat',sec:'05.2',title:'分离轴定理 SAT',
    summary:'把两个凸多边形投到每条边的法线方向。只要出现一条分离轴，就能排除碰撞。',
    fields:[['a','多边形 A','0 0, 60 0, 0 55','每对为 x y，依次填写 3～6 个顶点，0～99'],['b','多边形 B','30 10, 80 20, 65 60, 20 50','沿外轮廓顺序，需严格凸且无共线顶点']],
    alt:['0 0, 60 0, 0 55','55 20, 72 40, 35 46'],
    time:'O(m²)',space:'O(1)',
    note:'m 为两图顶点总数。每条边产生一个候选轴，每次扫描全部顶点。不存投影数组，输入凸性校验单独进行。贴边视为分离。',
    code:`type Point = [number, number]
function sat(a: Point[], b: Point[]) {
  for (const p of [a, b]) {
    for (let i = 0; i < p.length; i++) {
      const u = p[i], v = p[(i+1) % p.length]
      const x = u[1] - v[1], y = v[0] - u[0]
      const bounds = (shape: Point[]) => {
        let lo = Infinity, hi = -Infinity
        for (const [s,t] of shape) {
          const d = s*x + t*y
          lo = Math.min(lo,d)
          hi = Math.max(hi,d)
        }
        return [lo, hi]
      }
      const [l, r] = bounds(a)
      const [s, t] = bounds(b)
      if (r <= s || t <= l) return false
    }
  }
  return true
}`,
    run(v,emit){
      function parse(s,name){
        const a=seq(s,name,0,99,12,6)
        check(a.length%2===0,'每个顶点需要一对 x、y 坐标。')
        const p=[]
        for(let i=0;i<a.length;i+=2)p.push([a[i],a[i+1]])
        let turn=0
        p.forEach(([x,y],i)=>{
          const j=(i+1)%p.length,[u,w]=p[j]
          p.forEach(([X,Y],k)=>{
            if(k===i||k===j)return
            const sign=Math.sign((u-x)*(Y-y)-(w-y)*(X-x))
            turn ||= sign
            check(sign&&turn===sign,name+' 必须沿外轮廓依次给出顶点，且严格凸、无重复点或共线顶点。')
          })
        })
        return p
      }
      const a=parse(v.a,'多边形 A'),b=parse(v.b,'多边形 B'),all=[...a,...b]
      const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),xm=Math.min(...xs),ym=Math.min(...ys),
            w=Math.max(...xs)-xm,h=Math.max(...ys)-ym,z=168/Math.max(w,h)
      const screen=([x,y])=>[104+z*(x-xm-w/2),105+z*(y-ym-h/2)]
      let scene=rect(7,8,193,194,'#f3f7f8',hair,6)
      ;[a,b].forEach((p,i)=>{
        const c=i?coral:jade,points=p.map(screen)
        scene+=poly([...points,points[0]],c,2,c+'24')
        points.forEach(pt=>{scene+=dot(...pt,c,3.5)})
      })
      const chart=(body='',footer='青色为 A，橙色为 B')=>fig('左侧多边形和待检边，右侧同一法线方向的投影范围',scene+body+label(210,220,footer,grey),234)
      const total=all.length
      emit([2,3],'先沿两图的外轮廓逐条取边。投影区间使用相同刻度，法向量无需单位化。',{候选轴:total,已检查:0},chart(label(308,90,'扫描边的法线',ink,15)+label(308,122,'投影值 = 顶点 · 法向量',grey)))
      let n=0,last=''
      for(const p of [a,b])for(let i=0;i<p.length;i++){
        const u=p[i],v=p[(i+1)%p.length],x=u[1]-v[1],y=v[0]-u[0],length=Math.hypot(x,y)
        const bounds=shape=>{
          const t=shape.map(([s,r])=>s*x+r*y)
          return [Math.min(...t),Math.max(...t)]
        }
        const [l,r]=bounds(a),[s,t]=bounds(b),gap=r<=s||t<=l
        const min=Math.min(l,s),max=Math.max(r,t),bar=d=>225+170*(d-min)/(max-min)
        const [ux,uy]=screen(u),[vx,vy]=screen(v),cx=(ux+vx)/2,cy=(uy+vy)/2
        const start=bar(Math.max(l,s)),end=bar(Math.min(r,t))
        let body=line(ux,uy,vx,vy,ink,4)+line(cx,cy,cx+x/length*15,cy+y/length*15,ink,2)
        body+=label(310,22,'法向量 ('+x+', '+y+')',ink,14,'middle',700)
        body+=label(310,54,'A   ['+l+', '+r+']',jade)
        body+=line(225,77,395,77,sky,10)+line(225,119,395,119,sky,10)
        body+=rect(Math.min(start,end),68,Math.abs(end-start),62,gap?sand:sea)
        body+=line(bar(l),77,bar(r),77,jade,10)+line(bar(s),119,bar(t),119,coral,10)
        body+=label(310,142,'B   ['+s+', '+t+']',coral)
        body+=label(310,180,gap?'找到分离轴':'投影相交',gap?coral:jade,15,'middle',700)
        n++
        last=chart(body,'深蓝线为待检边，短线为法向')
        emit([5,6,16,17],`检查 ${p===a?'A':'B'} 的第 ${i+1} 条边，投影为 [${l}, ${r}] 和 [${s}, ${t}]。`,{轴:n,共:total},last)
        if(gap){
          emit(18,'当前投影间没有正长度交集。两图未重叠，停止检查。',{已检查:n,跳过:total-n},last)
          return
        }
        emit(18,'两个区间具有正长度交集，当前轴无法排除碰撞。',{已检查:n,待检查:total-n},last)
      }
      emit(21,'所有候选轴的投影均相交，两个凸多边形确实重叠。',{已检查:n,重叠:'是'},last)
    }
  })

  add({
    id:'force',sec:'05.3',title:'力导向关系布局',
    summary:'逐对计算斥力，再沿连线施加弹力，随迭代逐渐减小步幅。观察两组节点如何聚集。',
    fields:[['edges','无向边','AB AD AE BD BE CF CG FG DG','AB 表示 A 与 B 相连，A～H，最多 16 条'],['repel','排斥系数','9000','500～30000'],['rest','弹簧原长','52','20～120'],['rounds','迭代次数','30','5～60']],
    alt:['AB AC AD AE AF AG AH','18000','75','40'],
    time:'O(T(V² + E))',space:'O(V)',
    note:'V 个节点，E 条边，T 轮。每轮对所有点对精算斥力并扫描边。教学模型采用阻尼松弛，不含 Barnes–Hut 近似、碰撞约束或交叉优化。',
    code:`type Vec = { x: number, y: number }
function relax(p: Vec[], edges: [number,number][],
               repel: number, rest: number, T: number) {
  for (let t = 0; t < T; t++) {
    const f = p.map(() => ({ x: 0, y: 0 }))
    function pair(i: number, j: number, edge: boolean) {
      const x = p[j].x - p[i].x, y = p[j].y - p[i].y
      const d = Math.max(0.1, Math.hypot(x, y))
      const k = edge ? 0.12 * (d - rest)
                     : -repel / Math.max(16, d*d)
      f[i].x += k*x/d
      f[i].y += k*y/d
      f[j].x -= k*x/d
      f[j].y -= k*y/d
    }
    for (let i = 0; i < p.length; i++)
      for (let j = 0; j < i; j++) pair(i, j, false)
    for (const [i,j] of edges) pair(i, j, true)
    p.forEach((v,i) => {
      const { x, y } = f[i]
      const s = (1 - t/T) * Math.min(1, 9 /
        Math.max(0.1, Math.hypot(x,y)))
      v.x += s*x
      v.y += s*y
    })
  }
  return p
}`,
    run(v,emit){
      const pairs=v.edges.trim().toUpperCase().split(/[,\s，]+/)
      check(pairs.length<=16&&pairs.every(e=>/^[A-H]{2}$/.test(e)&&e[0]!==e[1]),'请用 AB AC 这样的边，字母 A～H，起点和终点不同，最多 16 条。')
      check(new Set(pairs.map(e=>e.split('').sort().join(''))).size===pairs.length,'无向边不能重复，AB 与 BA 视为同一条边。')
      const names=[...new Set(pairs.join(''))].sort(),n=names.length
      const edges=pairs.map(e=>e.split('').map(c=>names.indexOf(c)))
      const T=int(v.rounds,5,60,'迭代次数'),rest=int(v.rest,20,120,'原长'),repel=int(v.repel,500,30000,'排斥系数')
      let p=names.map((_,i)=>({x:90*Math.cos(i*2*Math.PI/n),y:90*Math.sin(i*2*Math.PI/n)}))
      const frames=[]
      function save(t,lines,detail,forces=null,step=0){
        frames.push({t,lines,detail,points:p.map(o=>({...o})),forces:forces?.map(o=>({...o})),step})
      }
      save(0,[1,2,3],'将节点按字母顺序放在圆上，浅灰连线表示无向边。')
      for(let t=0;t<T;t++){
        const f=p.map(()=>({x:0,y:0}))
        function pair(i,j,edge){
          const x=p[j].x-p[i].x,y=p[j].y-p[i].y,d=Math.max(.1,Math.hypot(x,y))
          const k=edge ? .12*(d-rest):-repel/Math.max(16,d*d)
          f[i].x+=k*x/d;f[i].y+=k*y/d
          f[j].x-=k*x/d;f[j].y-=k*y/d
        }
        for(let i=0;i<n;i++)for(let j=0;j<i;j++)pair(i,j,false)
        if(!t)save(1,[10,16,17],`先算 ${n*(n-1)/2} 个点对。橙线表示力的方向，越近的点彼此排斥越强。`,f)
        for(const [i,j] of edges)pair(i,j,true)
        if(!t)save(1,[9,18],`再加上 ${edges.length} 条边的弹力。长于 ${rest} 的边拉近，短于该长度的边推开。`,f)
        let step=0
        p.forEach((v,i)=>{
          const {x,y}=f[i],s=(1-t/T)*Math.min(1,9/Math.max(.1,Math.hypot(x,y)))
          v.x+=s*x;v.y+=s*y
          step=Math.max(step,s*Math.hypot(x,y))
        })
        save(t+1,[17,18,21,23,24],`第 ${t+1} 轮，步幅系数 ${fmt(1-t/T,3)}，单点最大位移 ${fmt(step)}。淡青线为最近轨迹。`,null,step)
      }
      save(T,27,`已完成 ${T} 轮。此结果受初始位置、参数和轮数影响，不保证达到平衡或消除所有交叉。`,null,frames.at(-1).step)
      const all=frames.flatMap(fr=>fr.points),xs=all.map(o=>o.x),ys=all.map(o=>o.y)
      const minX=Math.min(...xs),minY=Math.min(...ys),w=Math.max(...xs)-minX,h=Math.max(...ys)-minY
      const z=Math.min(332/(w||1),154/(h||1))
      const screen=o=>[210+(o.x-minX-w/2)*z,112+(o.y-minY-h/2)*z]
      frames.forEach(({t,lines,detail,points,forces,step},k)=>{
        const pts=points.map(screen)
        let body=rect(5,5,410,214,'#f2f7f7',hair,6)
        for(const [i,j] of edges)body+=line(...pts[i],...pts[j],'#9bb3c0',1.8)
        for(let i=0;i<n;i++)body+=poly(frames.slice(Math.max(0,k-8),k+1).map(fr=>screen(fr.points[i])),'#6bbcaf',3)
        for(let i=0;i<n;i++){
          const [x,y]=pts[i]
          if(forces){
            const f=forces[i],d=Math.hypot(f.x,f.y)
            if(d>.001)body+=line(x,y,x+25*f.x/d,y+25*f.y/d,coral,3)
          }
          body+=dot(x,y,jade,12)+label(x,y,names[i],'white',13,'middle',700)
        }
        emit(lines,detail,{轮次:`${t}/${T}`,点对:n*(n-1)/2,最大位移:fmt(step)},fig('节点、无向边和迭代移动轨迹',body,225))
      })
    }
  })


