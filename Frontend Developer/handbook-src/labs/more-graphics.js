// 空间索引、固定步长与二维虚拟化的独立演示
const ink='#163349',jade='#08766b',coral='#c0542b',grey='#526f80',
      pale='#d8f2eb',sand='#ffebdc',hair='#c5d7de',sky='#edf3f6'
const label=(x,y,s,c=ink,size=13,anchor='middle',weight=500)=>
  `<text x="${x}" y="${y}" fill="${c}" font-size="${size}" text-anchor="${anchor}" dominant-baseline="central" font-family="inherit" font-weight="${weight}">${esc(s)}</text>`
const box=(x,y,w,h,c,stroke='none',r=3,extra='')=>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="${stroke}" rx="${r}" ${extra}/>`
const dot=(x,y,c,r=4)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#fff" stroke-width="1"/>`
const rule=(x,y,u,v,c=hair,width=1,dash='none')=>
  `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${c}" stroke-width="${width}" stroke-dasharray="${dash}"/>`
function pairs(raw,max,limit,label) {
  const vals=nums(raw,2*limit,0,max)
  check(vals.length%2===0,label+'必须成对填写。')
  return Array.from({length:vals.length/2},(_,i)=>vals.slice(2*i,2*i+2))
}

add({
  id:'quadtree',sec:'05.3',title:'四叉树插入与范围查询',
  summary:'将 64 × 64 平面中拥挤的区域细分，再跳过与查询框不相交的整片区域。',
  fields:[['p','点坐标','9 8, 24 25, 19 10, 46 8, 33 17, 7 50, 61 55, 21 37','每对为 x y，0～63，最多 15 个不同的点'],['cap','叶子容量','2','1～4 个点'],['q','查询范围','15 5 38 32','左 上 右 下，0～64，右下界不含']],
  alt:['0 0, 1 1, 3 3, 31 31, 32 32, 63 63','1','0 0 32 32'],
  time:'O(nD + V + P)',space:'O(n + B + D)',
  note:'n 个点、最大深度 D，B 个树节点。每点沿层级下沉。查询访问 V 个节点、精查 P 个点。此例使用唯一整数点，D 至多 6。最坏可能遍历整棵树。',
  code:`type XY = [number, number]
function range(points: XY[], cap: number,
               q: [number, number, number, number]) {
  type Cell = { x: number, y: number, w: number,
                pts: XY[], kids?: Cell[] }
  const cell = (x:number,y:number,w:number): Cell =>
    ({x,y,w,pts:[]})
  function put(c: Cell, p: XY) {
    const {x,y,w} = c, d = w / 2
    if (!c.kids && (c.pts.length < cap || w === 1)) {
      c.pts.push(p)
      return
    }
    if (!c.kids) {
      c.kids = [cell(x,y,d), cell(x+d,y,d),
        cell(x,y+d,d), cell(x+d,y+d,d)]
      for (const t of c.pts.splice(0)) put(c,t)
    }
    const i = Number(p[0] >= x+d)
    const j = Number(p[1] >= y+d)
    put(c.kids[2*j + i],p)
  }
  const root = cell(0,0,64)
  for (const p of points) put(root,p)
  const [l,t,r,b] = q, hits: XY[] = []
  function visit(c: Cell) {
    const {x,y,w} = c
    if (r <= x || x+w <= l ||
        b <= y || y+w <= t) return
    if (c.kids) c.kids.forEach(visit)
    for (const p of c.pts)
      if (p[0] >= l && p[0] < r &&
          p[1] >= t && p[1] < b) hits.push(p)
  }
  visit(root)
  return hits
}`,
  run(v,emit){
    const pts=pairs(v.p,63,15,'点坐标'),cap=int(v.cap,1,4,'叶子容量')
    check(new Set(pts.map(p=>p.join(','))).size===pts.length,'为便于查看，请使用不同的点坐标。')
    const q=nums(v.q,4,0,64),[l,t,r,b]=q
    check(q.length===4&&l<r&&t<b,'按左、上、右、下填写，要求左 < 右、上 < 下。')
    const cell=(x,y,w)=>({x,y,w,pts:[]}),root=cell(0,0,64),hits=[],skipped=new Set()
    let n=0,V=0,P=0,cells=1
    function view(hot=null,current=null,query=false){
      const X=x=>12+3*x,Y=y=>16+3*y
      let s=''
      const spots=[]
      function draw(c){
        s+=box(X(c.x),Y(c.y),3*c.w,3*c.w,skipped.has(c)?'#d3dee5':'white',hair,0)
        if(c.kids)c.kids.forEach(draw)
        else spots.push(...c.pts)
      }
      draw(root)
      if(query)s+=box(X(l),Y(t),3*(r-l),3*(b-t),pale,jade,0,'fill-opacity=".65" stroke-width="2"')
      if(hot)s+=box(X(hot.x),Y(hot.y),3*hot.w,3*hot.w,sand,coral,0,'fill-opacity=".3" stroke-width="2"')
      for(const p of spots)s+=dot(X(p[0]),Y(p[1]),p===current?coral:hits.includes(p)?jade:ink,p===current?5:3.8)
      s+=label(230,24,query?'范围查询':'逐点建树',ink,16,'start',700)
      s+=label(230,56,'树节点 '+cells+' 个',grey,14,'start')+label(230,81,'已插入 '+n+' 个点',grey,14,'start')
      s+=label(230,111,query?'青框为查询范围':'橙框为操作区域',query?jade:coral,13,'start')
      if(query)s+=label(230,133,'灰块已剪枝',grey,13,'start')
      s+=label(230,161,'x ∈ ['+l+', '+r+')',jade,14,'start')+label(230,185,'y ∈ ['+t+', '+b+')',jade,14,'start')
      return svg(420,222,s,'左上为原点，横向为 x，向下为 y。青色点为已命中位置。')+
        row(query?'命中点':'插入顺序',(query?hits:pts).map(p=>p.join(',')),query?[]:[pts.indexOf(current)],query?hits.map((_,i)=>i):pts.slice(0,n).map((_,i)=>i))
    }
    emit([23,24],'从覆盖整个平面的根节点开始。左上角为原点，向右、向下为正方向。',{容量:cap,点数:pts.length},view())
    function put(c,p,moving=false){
      const {x,y,w}=c,d=w/2
      if(!c.kids&&(c.pts.length<cap||w===1)){
        c.pts.push(p)
        if(!moving){
          n++
          emit([10,11],`将 (${p}) 存入边长 ${w} 的叶子，当前叶子有 ${c.pts.length} 个点。`,{点数:n,深度:Math.log2(64/w)},view(c,p))
        }
        return
      }
      if(!c.kids){
        emit([14,15,16,17],`当前叶子已满，划成 4 个边长 ${d} 的区域，原有点重新分配。`,{深度:Math.log2(64/w),容量:cap},view(c,p))
        c.kids=[cell(x,y,d),cell(x+d,y,d),cell(x,y+d,d),cell(x+d,y+d,d)]
        cells+=4
        for(const a of c.pts.splice(0))put(c,a,true)
      }
      const i=Number(p[0]>=x+d),j=Number(p[1]>=y+d)
      if(!moving)emit([19,20,21],`点 (${p}) 进入${j?'下':'上'}方偏${i?'右':'左'}的区域。分界线上的点归右侧或下侧。`,{子区:2*j+i,边长:d},view(c.kids[2*j+i],p))
      put(c.kids[2*j+i],p,moving)
    }
    for(const p of pts)put(root,p)
    emit([25,35],'开始查询。先判断区域能否与查询框相交，再检查候选点。',{访问:0,命中:0},view(null,null,true))
    function visit(c){
      const {x,y,w}=c
      V++
      if(r<=x||x+w<=l||b<=y||y+w<=t){
        skipped.add(c)
        emit([28,29],'橙框与查询范围不相交，整棵子树都可跳过。',{访问:V,剪枝:skipped.size},view(c,null,true))
        return
      }
      if(c.kids){
        emit(30,'橙框与查询范围相交，继续访问四个子区。',{访问:V,已查点:P},view(c,null,true))
        c.kids.forEach(visit)
      }else{
        const k=hits.length
        for(const p of c.pts){
          P++
          if(p[0]>=l&&p[0]<r&&p[1]>=t&&p[1]<b)hits.push(p)
        }
        emit(c.pts.length?[31,32,33]:31,`精查该叶子的 ${c.pts.length} 个点，新增 ${hits.length-k} 个命中。`,{访问:V,已查点:P,命中:hits.length},view(c,null,true))
      }
    }
    visit(root)
    emit(36,`找到 ${hits.length} 个点，共精查 ${P} 个点，跳过 ${n-P} 个点。`,{访问:V,精查:P,命中:hits.length},view(null,null,true))
  }
})

add({
  id:'fixedstep',sec:'05.5',title:'固定步长与渲染插值',
  summary:'把不等长的渲染帧累积成等长的模拟步，再用剩余时间在两个状态之间插值。',
  fields:[['dt','每帧耗时（ms）','6 12 26 8 17 23','1～80，最多 12 帧'],['h','模拟步长（ms）','10','4～40'],['speed','速度（px/s）','200','10～1000']],
  alt:['16 16 16 16 16 16','20','500'],
  time:'O(F + S)',space:'O(1)',
  note:'F 帧实际执行 S 次积分，保留前后两个位置和时间余量。输出另计。用上一状态插值会落后约一个步长，本例不限制单帧追赶次数。',
  code:`function ticks(deltas: number[], h: number,
               speed: number) {
  if (!(h > 0)) throw RangeError('步长必须为正')
  const shown: number[] = []
  let acc = 0, prev = 0, x = 0
  for (const dt of deltas) {
    acc += dt
    while (acc >= h) {
      prev = x
      x += speed * h / 1000
      acc -= h
    }
    const alpha = acc / h
    shown.push(prev + (x - prev) * alpha)
  }
  return shown
}`,
  run(v,emit){
    const frames=nums(v.dt,12,1,80),h=int(v.h,4,40,'步长'),speed=int(v.speed,10,1000,'速度')
    let acc=0,prev=0,x=0,total=0,steps=0,rendered=0
    const W=365,scale=W/(Math.max(...frames)+h),solid=W/(frames.reduce((a,b)=>a+b)*speed/1000)
    const fmt=n=>String(+n.toFixed(3)),out=[]
    function view(i){
      let s=label(20,14,'时间池',ink,14,'start',700)+label(399,14,'余额 '+acc+' ms',coral,14,'end')
      s+=box(25,34,W,22,sky)+box(25,34,scale*acc,22,sand,coral)
      for(let j=1;j*h*scale<W;j++)s+=rule(25+j*h*scale,30,25+j*h*scale,61,j===1?ink:hair,1.5)
      s+=label(25,78,'每格 '+h+' ms',grey,12,'start')+label(390,78,'可推进 '+Math.floor(acc/h)+' 步',grey,12,'end')
      ;[['上一状态',prev,grey],['最新状态',x,jade],['画面位置',rendered,coral]].forEach(([name,val,color],j)=>{
        const y=101+44*j
        s+=label(20,y,name,color,13,'start',700)+label(398,y,fmt(val)+' px',color,13,'end')
        s+=rule(25,y+15,390,y+15,hair,3)+dot(25+solid*val,y+15,color,6)
      })
      return svg(420,218,s,'时间池中的整数步数与余量，以及前后位置和渲染位置')+row('帧耗时',frames,[i],out.map((_,i)=>i))
    }
    emit([4,5],'时间池初始为空。每收到一帧，先加入它的耗时。',{步数:0,余额:0},view(-1))
    frames.forEach((dt,i)=>{
      total+=dt
      acc+=dt
      emit(7,`第 ${i+1} 帧加入 ${dt} ms，现在可推进 ${Math.floor(acc/h)} 个完整步。`,{耗时:total+' ms',余额:acc+' ms'},view(i))
      while(acc>=h){
        prev=x;x+=speed*h/1000;acc-=h;steps++
        emit([8,9,10,11],`推进 ${h} ms，位置从 ${fmt(prev)} 到 ${fmt(x)}。剩余 ${acc} ms。`,{总步数:steps,模拟时间:steps*h+' ms'},view(i))
      }
      const alpha=acc/h
      rendered=prev+(x-prev)*alpha
      out.push(rendered)
      emit([13,14],`余量占一个步长的 ${fmt(alpha*100)}%，在线段 [${fmt(prev)}, ${fmt(x)}] 上插值显示 ${fmt(rendered)} px。`,{帧:i+1,α:fmt(alpha),画面:fmt(rendered)},view(i))
    })
    emit(16,`${frames.length} 帧累计 ${total} ms，共推进 ${steps} 步，保留 ${acc} ms 给下一帧。`,{总步数:steps,余量:acc+' ms',画面:fmt(rendered)},view(-1))
  }
})

add({
  id:'gridwindow',sec:'06.4',title:'冻结行列与二维虚拟化',
  summary:'分别计算行列的可见区间。角区固定，顶栏只随列移动，左栏只随行移动。',
  fields:[['size','表格行数、列数','16 14','行数 3～40，列数 3～26'],['view','可见行数、列数','5 6','每项 2～7，包含冻结部分'],['freeze','冻结行数、列数','1 2','允许 0，需至少留下一行一列滚动区'],['path','纵向、横向滚动量','0 0, 3 2, 6 7, 12 10','按行列数成对填写，0～99，最多 8 组']],
  alt:['12 10','4 5','2 1','0 0, 3 0, 3 5, 8 5'],
  time:'O(rc) / 帧',space:'O(1) 辅助',
  note:'固定尺寸，整格滚动，每个轴的端点可直接算出。可见 r 行、c 列只生成 rc 个格子，输出另占 O(rc) 空间。',
  code:`type Pair = [number, number]
function tiles([n,m]: Pair, [r,c]: Pair,
               [f,g]: Pair, [dy,dx]: Pair) {
  const y = Math.min(dy, n - r)
  const x = Math.min(dx, m - c)
  const out: Pair[] = []
  for (let i = 0; i < r; i++) {
    const row = i < f ? i : y + i
    for (let j = 0; j < c; j++) {
      const col = j < g ? j : x + j
      out.push([row, col])
    }
  }
  return out
}`,
  run(v,emit){
    const [n,m]=pairs(v.size,40,1,'表格尺寸')[0],[r,c]=pairs(v.view,7,1,'视口尺寸')[0],
          [f,g]=pairs(v.freeze,6,1,'冻结数量')[0],path=pairs(v.path,99,8,'滚动量')
    check(n>=3&&m>=3&&m<=26,'表格需要 3～40 行、3～26 列。')
    check(r>=2&&c>=2&&r<=n&&c<=m,'视口应至少包含 2 行、2 列，并且不超过表格尺寸。')
    check(f<r&&g<c,'冻结行列后，至少留一行和一列供滚动。')
    function id(i,j){return String.fromCharCode(65+j)+(i+1)}
    function view(y,x,through,stage){
      const W=156/m,H=145/n,w=228/c,h=145/r
      let s=label(88,13,'完整表格',ink,14,'middle',700)+label(296,13,'可见窗口',ink,14,'middle',700)
      s+=box(10,30,156,145,sky,hair,0)
      if(stage===1)s+=box(10,30+H*(y+f),156,H*(r-f),sand,'none',0)
      if(stage>=2){
        for(let i=0;i<r;i++)for(let j=0;j<c;j++){
          const u=i<f?i:y+i,v=j<g?j:x+j,axis=i<f||j<g,corner=i<f&&j<g
          const fill=corner?ink:axis?jade:pale,show=i<through
          s+=box(10+v*W,30+u*H,W,H,fill,'none',0)
          s+=box(182+j*w,30+i*h,w-1,h-1,show?fill:sky,'white',2)
          if(show)s+=label(182+(j+.5)*w,30+(i+.5)*h,id(u,v),axis?'white':ink,c>=6?12:14)
        }
        s+=box(10+(x+g)*W,30+(y+f)*H,W*(c-g),H*(r-f),'none',coral,0,'stroke-width="1.8"')
        if(g)s+=rule(182+g*w-.5,29,182+g*w-.5,175,ink,1.5)
        if(f)s+=rule(182,30+f*h-.5,410,30+f*h-.5,ink,1.5)
      }else s+=box(182,30,228,145,sky)+label(296,102,'待定位',grey)
      for(let i=1;i<n;i++)s+=rule(10,30+H*i,166,30+H*i,'white',.7)
      for(let j=1;j<m;j++)s+=rule(10+W*j,30,10+W*j,175,'white',.7)
      s+=label(63,196,'■  固定角区',ink)+label(206,196,'■  单轴冻结',jade)+label(353,196,'□  滚动主体',coral)
      return svg(420,212,s,'左侧为整张表和可见区，右侧为实际挂载的单元格')
    }
    emit([2,3],`整张表共有 ${n*m} 格，视口每次最多显示 ${r*c} 格。左上角为 A1。`,{总行:n,总列:m,可见:r*c},view(0,0,0,0))
    path.forEach(([dy,dx],k)=>{
      const x=Math.min(dx,m-c),y=Math.min(dy,n-r)
      emit(4,`纵向偏移 ${dy} 行，限制在 ${y} 行。主体显示第 ${f+y+1} 至 ${y+r} 行。`,{位置:k+1,行偏移:y},view(y,x,0,1))
      emit(5,`横向偏移 ${dx} 列，限制在 ${x} 列。主体范围为 ${id(f+y,g+x)}～${id(y+r-1,x+c-1)}。`,{行偏移:y,列偏移:x},view(y,x,0,2))
      for(let i=0;i<r;i++){
        const ri=i<f?i:y+i
        emit([8,10,11],`窗口第 ${i+1} 行映射到表格第 ${ri+1} 行。${i<f?'此行冻结，纵向滚动不改变行号。':g?'冻结列使用原列号，其余列加上横向偏移。':'所有列随横向滚动更新。'}`,{已挂载:(i+1)*c,原始行:ri+1},view(y,x,i+1,2))
      }
      emit(14,`已挂载 ${r*c} 格，含角区 ${f*g} 格、顶栏 ${f*(c-g)} 格、左栏 ${g*(r-f)} 格和主体 ${(r-f)*(c-g)} 格。`,{挂载:r*c,省去:n*m-r*c,位置:k+1},view(y,x,r,2))
    })
  }
})

