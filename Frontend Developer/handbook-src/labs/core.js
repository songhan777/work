// Horizontal bar layout keeps the zero baseline visible with negative input.
const teal='#08766b', rust='#c0542b', ink='#163349', mist='#e4ebf1'
const colors={on:teal,hot:rust,dim:'#cbdadd',idle:'#80a7b0',good:teal}
function bars(a,tone=()=>'',tags=[],scale=a) {
  if(!a.length) return ''
  const n=a.length, unit=46, w=Math.max(336,n*unit), slot=w/n
  const low=Math.min(0,...scale), span=Math.max(0,...scale)-low||1
  const pos=x=>110-80*(x-low)/span, zero=pos(0)
  const body=a.map((v,i)=>{
    const x=(i+.5)*slot, hue=colors[tone(i)]||colors.idle
    const height=Math.max(2,Math.abs(pos(v)-zero))
    const top=v===0?zero-1:Math.min(pos(v),zero)
    const width=Math.min(58,slot*.7)
    return '<rect x="'+(x-width/2)+'" y="'+top+'" width="'+width+'" height="'+height+'" rx="3" fill="'+hue+'"/>'+
    '<text x="'+x+'" y="'+(v>=0?top-6:pos(v)+16)+'" font-weight="bold">'+v+'</text>'+
    '<text x="'+x+'" y="147" font-size="13" fill="'+(tone(i)==='hot'?rust:'#546e7b')+'">'+esc(tags[i]??i)+'</text>'
  }).join('')
  return svg(w,156,'<path d="M0 '+zero+'H'+w+'" stroke="#a1b7bf"/>'+body,'数值条形图 '+a.join('、'))
}
function heapTree(h,focus=[],capacity=h.length) {
  const pos=i=>{
    const layer=Math.floor(Math.log2(i+1)), cnt=2**layer
    return [440*((i+1.5-cnt)/cnt),20+47*layer]
  }
  const maxY=pos(Math.max(capacity-1,0))[1]+21
  let edges='',nodes=''
  for(let i=0;i<capacity;i++){
    const [x,y]=pos(i), [u,v]=i?pos(Math.floor((i-1)/2)):[x,y], live=i<h.length
    edges+='<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+(live?'#91b3b8':mist)+'" stroke-width="2"/>'
    nodes+='<rect x="'+(x-23)+'" y="'+(y-16)+'" width="46" height="32" rx="9" fill="'+(live?(focus.includes(i)?rust:i===0?teal:'#e4f2f1'):'#f2f7f8')+'" stroke="'+(live?'none':'#ccdbdf')+'"/>'+
      '<text x="'+x+'" y="'+(y+5)+'" fill="'+(live&&(focus.includes(i)||i===0)?'#fff':ink)+'">'+(h[i]??'·')+'</text>'
  }
  return svg(440,maxY,edges+nodes,'堆的层序 '+(h.join('、')||'空'))
}

const span=(n,start=0)=>Array.from({length:n},(_,i)=>i+start)
const listing=a=>'['+a.join(', ')+']'
const arrayField=['a','输入序列','6 3 5 3 8 1 7 2','最多 12 个整数，范围 −99 到 99']
add({
  id:'binary',sec:'01.2',title:'下界二分',summary:'定位第一个不小于目标的位置。遇到相等的值，继续向左找。',
  fields:[['a','有序数组','3 7 12 12 15 23 34 40','非降序，最多 14 个整数，可留空'],['x','目标值','12','−99 到 99 的整数']],
  alt:['2 2 4 9','10'],
  time:'O(log n)',space:'O(1)',note:'n 为数组长度。候选区间每次至少缩小一半，只需几个下标。返回 n 表示插入数组末尾。',
  code:`function lowerBound(a: readonly number[], x: number) {
  let lo = 0, hi = a.length
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2)
    if (a[mid] < x) lo = mid + 1
    else hi = mid
  }
  return lo
}`,
  run(v,emit){
    const a=nums(v.a,14,-99,99,true),x=int(v.x,-99,99,'目标值'), n=a.length
    check(a.every((b,i)=>!i||b>=a[i-1]),'数组须按非降序排列，允许相同数值。')
    let lo=0,hi=n,mid=-1,count=0
    function send(line,text,final=false){
      const tone=i=>final?(i===lo?'on':'dim'):i===mid?'hot':i<lo?'dim':i>=hi?'on':'idle'
      emit(line,text,{lo,hi,mid:mid<0?'—':mid,'比较':count},
        bars(a,tone,a.map((_,i)=>i===mid?'mid':i===lo?'lo':i===hi?'hi':i))+
        row('候选下标区间 ['+lo+', '+hi+') · 右端不包含',[...a,'末尾'],mid<0?[]:[mid],final?[lo]:span(n-hi,hi),final?span(n+1):span(lo),true))
    }
    send(2,'目标为 '+x+'。灰色标记小于目标的值，绿色标记已知满足的值。')
    while(lo<hi){
      mid=Math.floor((lo+hi)/2)
      send(4,'取中点 '+mid+'，比较 '+a[mid]+' 与目标 '+x+'。')
      const val=a[mid],at=mid
      count++;mid=-1
      if(val<x){lo=at+1;send(5,val+' 小于目标，左边界前移到 '+lo+'。')}
      else {hi=at;send(6,val+' 不小于目标，记下候选位置 '+hi+'，继续检查左半边。')}
    }
    send(8,'返回 '+lo+(lo===n?'，插入位置在末尾。':'，对应的值为 '+a[lo]+'。'),true)
  }
})
add({
  id:'merge',sec:'01.2',title:'稳定归并排序',summary:'每轮合并相邻有序段。相等时优先取左边，观察原下标如何保持先后次序。',
  fields:[arrayField],alt:['4 2 4 2 4'],
  time:'O(n log n)',space:'O(n)',note:'n 为元素数，每轮写入 n 项，段宽从 1 开始倍增。两个数组交换角色，不依赖递归栈。',
  code:`function mergeSort(a: number[]) {
  const n = a.length
  let src = [...a], dst = new Array<number>(n)
  for (let w = 1; w < n; w *= 2) {
    for (let l = 0; l < n; l += w * 2) {
      const m = Math.min(l + w, n)
      const r = Math.min(l + 2 * w, n)
      let i = l, j = m
      for (let t = l; t < r; t++) {
        const left = j === r ||
          (i < m && src[i] <= src[j])
        dst[t] = left ? src[i++] : src[j++]
      }
    }
    ;[src, dst] = [dst, src]
  }
  return src
}`,
  run(v,emit){
    const a=nums(v.a,12),n=a.length
    let src=span(n),dst=[],w=1,compare=0,writes=0
    function show(line,msg,hot=[],done=false){
      emit(line,msg,{'段宽':w,'比较':compare,'写入':writes},
        bars(src.map(x=>a[x]),i=>hot.includes(i)?'hot':done?'good':'',src.map(x=>'原'+x))+
        row('读入 · 数值 / 原下标',src.map(x=>a[x]+'/'+x),hot,done?span(n):[])+
        row('写出 · 数值 / 原下标',span(n).map(i=>i<dst.length?a[dst[i]]+'/'+dst[i]:'·'),[],span(dst.length)))
    }
    show([2,3],'起初每个元素各占一段。下方标签显示它在原序列中的位置。')
    for(;w<n;w*=2){
      for(let l=0;l<n;l+=2*w){
        const m=Math.min(n,l+w),r=Math.min(n,l+2*w)
        let i=l,j=m
        show([6,7,8],'合并 ['+l+', '+m+') 和 ['+m+', '+r+')。',[i,...(j<r?[j]:[])])
        while(i<m||j<r){
          const both=i<m&&j<r,equal=both&&a[src[i]]===a[src[j]]
          if(both)compare++
          const left=j===r||(i<m&&a[src[i]]<=a[src[j]])
          const from=left?i++:j++
          dst.push(src[from]);writes++
          show([10,11,12],(equal?'相等时先取左段。':both?'取较小的一项。':'复制剩余项。')+'将 '+a[src[from]]+' 写到位置 '+(dst.length-1)+'。',[from])
        }
      }
      src=dst;dst=[]
      show(15,'本轮完成。每个新段最多 '+2*w+' 项，下一轮以它为输入。')
    }
    show(17,'排序完成 '+listing(src.map(x=>a[x]))+'。同值项按原下标递增。',[],true)
  }
})
add({
  id:'quick',sec:'01.2',title:'快速排序',summary:'取区间末项作基准。先把较小项移到左边，再递归处理左右两侧。',
  fields:[arrayField],alt:['1 2 3 4 5 6 7 8'],
  time:'平均 O(n log n)，最坏 O(n²)',space:'平均 O(log n)，最坏 O(n)',note:'n 为长度。原地划分，额外空间来自递归栈。平均值按随机排列的互异元素估计，末项作为基准在有序或全相等时会退化。',
  code:`function quickSort(a: number[]) {
  function sort(l: number, r: number) {
    if (r <= l) return
    const pivot = a[r]
    let i = l
    for (let j = l; j < r; j++) {
      if (a[j] < pivot) {
        ;[a[i], a[j]] = [a[j], a[i]]
        i++
      }
    }
    ;[a[i], a[r]] = [a[r], a[i]]
    sort(l, i - 1)
    sort(i + 1, r)
  }
  sort(0, a.length - 1)
  return a
}`,
  run(v,emit){
    const a=nums(v.a,12),n=a.length,done=[]
    let comparisons=0,depth=0,swaps=0
    function show(line,msg,l=0,r=n-1,hot=[],pivot='—'){
      emit(line,msg,{'基准':pivot,'调用层数':depth,'比较':comparisons,'异位交换':swaps},
        bars(a,i=>hot.includes(i)?'hot':done.includes(i)?'on':i<l||i>r?'dim':'')+
        row('绿色已就位 · 橙色为当前操作',a,hot,done,[...span(l),...span(n-r-1,r+1)],true))
    }
    show(16,'对闭区间 [0, '+(n-1)+'] 开始排序。')
    function sort(l,r){
      if(r<l)return
      depth++
      if(l===r){done.push(l);show(3,'位置 '+l+' 单独成段，无须再移动。',l,r); depth--;return}
      const pivot=a[r];let i=l
      show([4,5],'区间 ['+l+', '+r+']，选 '+pivot+' 为基准。',l,r,[r],pivot)
      for(let j=l;j<r;j++){
        comparisons++
        const val=a[j]
        if(val<pivot){
          if(i!==j)swaps++
          ;[a[i],a[j]]=[a[j],a[i]]
          show([7,8,9],val+' 小于基准，放到左区的第 '+i+' 号位置。',l,r,[i,j],pivot)
          i++
        }else show(7,val+' 不小于基准，暂放在右侧。',l,r,[j,r],pivot)
      }
      if(i!==r)swaps++
      ;[a[i],a[r]]=[a[r],a[i]]
      done.push(i)
      show(12,'基准 '+pivot+' 落在位置 '+i+'，两侧可独立排序。',l,r,[],pivot)
      sort(l,i-1);sort(i+1,r)
      depth--
    }
    sort(0,n-1)
    show(17,'完成原地排序 '+listing(a)+'。')
  }
})


add({
  id:'topk',sec:'01.3',title:'小顶堆选 Top K',summary:'容量固定时，根节点是当前入选的最低分。跟踪上浮和下沉，判断新分数是否值得保留。',
  fields:[['a','分数流','5 2 7 1 6 9 3','最多 16 个整数，范围 −99 到 99'],['k','保留个数 k','3','0 到 15 的整数']],
  alt:['7 7 7 9 1 9 2','4'],
  time:'维护 O(n log(k+1))',space:'O(min(n,k))',note:'n 为分数个数。k 为零直接返回。k 为正时，单次调整沿一条堆路径。最终将 m 个入选项降序显示，另计排序成本。',
  code:`function topK(a: readonly number[], k: number) {
  if (!Number.isInteger(k) || k < 0)
    throw RangeError('k')
  const h: number[] = []
  if (!k) return h
  for (const x of a) {
    if (h.length < k) {
      let i = h.push(x) - 1
      while (i > 0) {
        const p = Math.floor((i - 1) / 2)
        if (h[p] <= h[i]) break
        ;[h[i], h[p]] = [h[p], h[i]]
        i = p
      }
    } else if (x > h[0]) {
      let i = 0
      h[0] = x
      while (2 * i + 1 < k) {
        let c = 2 * i + 1
        if (c + 1 < k && h[c+1] < h[c]) c++
        if (h[c] >= h[i]) break
        ;[h[i], h[c]] = [h[c], h[i]]
        i = c
      }
    }
  }
  return h.sort((a, b) => b - a)
}`,
  run(v,emit){
    const a=nums(v.a,16),k=int(v.k,0,15,'保留个数'),h=[]
    let count=0,swaps=0,current=-1
    function show(line,msg,focus=[],end=false){
      const view=row('分数流',a,current<0?[]:[current],span(count))+
        heapTree(h,focus,Math.min(k,a.length))+
        (end?row('最终排名 · 从高到低',[...h].sort((a,b)=>b-a),[],span(h.length)):row('堆的层序',h,focus,h.length?[0]:[],[],true))
      emit(line,msg,{'读入':count,'容量':k,'当前堆顶':h[0]??'—','交换':swaps},view)
    }
    show(4,'从空堆开始。顶部为最小值，橙色表示正在调整的节点。')
    if(!k){show(5,'容量为零，直接返回空数组。',[],true);return}
    for(const x of a){
      current=count++
      if(h.length<k){
        let i=h.push(x)-1
        show(8,'把 '+x+' 添在堆末尾，检查是否比父节点小。',[i])
        while(i>0){
          const p=Math.floor((i-1)/2)
          if(h[p]<=h[i]){show(11,'父节点不大于新节点，上浮结束。',[p,i]);break}
          ;[h[i],h[p]]=[h[p],h[i]];swaps++
          show([12,13],x+' 上浮到位置 '+p+'。',[i,p]);i=p
        }
      }else if(x>h[0]){
        let i=0
        const old=h[0];h[0]=x
        show([15,16,17],x+' 超过堆顶 '+old+'，替换根并向下检查。',[0])
        while(2*i+1<k){
          let c=2*i+1
          if(c+1<k&&h[c+1]<h[c])c++
          if(h[c]>=h[i]){show(21,'最小的子节点也不比父节点小，下沉结束。',[i,c]);break}
          ;[h[i],h[c]]=[h[c],h[i]];swaps++
          show([19,20,22,23],x+' 和较小的子节点 '+h[i]+' 交换，继续向下检查。',[i,c]);i=c
        }
      }else show(15,x+' 没超过入选门槛 '+h[0]+'，跳过。',[0])
    }
    current=-1
    show(27,'保留 '+h.length+' 项 '+listing([...h].sort((a,b)=>b-a))+'。图中保留最终排序前的堆。',[],true)
  }
})
add({
  id:'peaks',sec:'01.4',title:'单调队列找滑窗峰值',summary:'只保留仍可能成为峰值的索引。队首负责过期，队尾淘汰被新值超过的候选。',
  fields:[['a','采样值','3 1 2 5 4 2 1 6','最多 14 个整数，范围 −99 到 99'],['w','窗口宽度','3','1 到 16 的整数']],
  alt:['8 7 7 6 5 4 3 2','3'],
  time:'O(n)',space:'O(w)',note:'n 为样本数，w 为窗口宽度。每个索引入队一次，最多移出一次。环形数组可复用，结果数组另计。',
  code:`function peaks(a: number[], w: number) {
  if (!Number.isInteger(w) || w < 1)
    throw RangeError('w')
  if (w > a.length) return []
  const q = new Array<number>(w)
  const out: number[] = []
  let l = 0, r = 0
  for (let i = 0; i < a.length; i++) {
    while (l < r && q[l % w] <= i - w) l++
    while (l < r && a[q[(r - 1) % w]] <= a[i])
      r--
    q[r++ % w] = i
    if (i >= w - 1) out.push(a[q[l % w]])
  }
  return out
}`,
  run(v,emit){
    const a=nums(v.a,14),w=int(v.w,1,16,'窗口宽度'),out=[],q=new Array(w)
    let i=-1,l=0,r=0,removed=0
    function show(line,msg,last=false){
      const curr=span(r-l,l).map(t=>q[t%w]),start=Math.max(0,i-w+1)
      emit(line,msg,{'右端':i<0?'—':i,'宽度':w,'队长':curr.length,'移出':removed},
        bars(a,j=>j===i&&!last?'hot':j===curr[0]?'on':i>=0&&(j<start||j>i)?'dim':'')+
        row('队首 → 队尾 · 下标 / 值',curr.map(j=>j+' / '+a[j]),[],curr.length?[0]:[])+
        row('完整窗口的峰值',out,last?[]:[out.length-1],span(out.length)))
    }
    show(2,'从左向右扫描。柱下为下标，浅灰色为窗口之外。')
    if(w>a.length){show(4,'采样数小于窗口宽度，返回空数组。',true);return}
    for(i=0;i<a.length;i++){
      show(8,'读取第 '+i+' 项，当前值为 '+a[i]+'。')
      while(l<r&&q[l%w]<=i-w){
        const expired=q[l++%w];removed++
        show(9,'下标 '+expired+' 已滑出窗口，从队首移除。')
      }
      while(l<r&&a[q[(r-1)%w]]<=a[i]){
        const tail=q[--r%w];removed++
        show([10,11],'队尾值 '+a[tail]+' 不大于 '+a[i]+' 且更早过期，删除它。')
      }
      q[r++%w]=i
      show(12,'下标 '+i+' 入队，候选值保持严格递减。')
      if(i>=w-1){
        out.push(a[q[l%w]])
        show(13,'窗口 ['+(i-w+1)+', '+(i+1)+') 的峰值为 '+a[q[l%w]]+'。')
      }
    }
    i=a.length-1
    show(15,'峰值序列 '+listing(out)+'。',true)
  }
})
add({
  id:'kmp',sec:'01.5',title:'KMP 跨块匹配',summary:'先构建最长真前后缀表，再跨块扫描。失配时只回退模式指针。',
  fields:[['chunks','文本块','xxaba|aba|b!','用 | 分块，最多 24 个 UTF-16 码元（含分隔符）'],['p','模式串','abab','最多 12 个 UTF-16 码元，可留空']],
  alt:['前端前|端算|法','前端算法'],
  time:'O(n + m + b)',space:'O(m)',note:'n 为文本码元总数，m 为模式长度，b 为块数（含空块）。模式指针累计回退量不超过累计增加量。位置按 UTF-16 码元计数，代理码元用十六进制显示。',
  code:`function findChunks(chunks: string[], p: string) {
  if (!p.length) return 0
  const pi = new Array<number>(p.length).fill(0)
  for (let i = 1, j = 0; i < p.length; i++) {
    while (j && p[i] !== p[j]) j = pi[j - 1]
    if (p[i] === p[j]) j++
    pi[i] = j
  }
  let seen = 0, j = 0
  for (const s of chunks) {
    for (let i = 0; i < s.length; i++) {
      while (j && s[i] !== p[j]) j = pi[j - 1]
      if (s[i] === p[j]) j++
      seen++
      if (j === p.length) return seen - j
    }
  }
  return -1
}`,
  run(v,emit){
    check(v.chunks.length<=24&&v.p.length<=12,'文本（含分隔符）最多 24 个码元，模式最多 12 个。')
    const chunks=v.chunks.split('|'),p=v.p,pi=new Array(p.length).fill(0)
    const label=c=>/[\ud800-\udfff]/.test(c)?c.charCodeAt(0).toString(16).toUpperCase():c===' '?'␣':c
    const pat=p.split('').map(label),txt=chunks.join('').split('').map(label)
    let seen=0,j=0,part=-1,back=0,offset=0
    const parts=chunks.map((s,i)=>{
      const start=offset
      offset+=s.length
      return (i+1)+' · ['+start+', '+offset+')'
    })
    function show(line,msg,hot=-1,limit=p.length){
      const prep=part<0
      emit(line,msg,{'已读':seen,'匹配 j':j,'回退':back,'块号':prep?'—':part+1},
        row('分块 · 全局区间',parts,[part],span(Math.max(0,part)))+
        row('文本 · 全局下标',txt,prep?[]:[hot],span(prep?0:j,seen-j),span(prep?0:seen-j),true)+
        row('模式串',pat,prep?[hot]:j<p.length?[j]:[],span(j),[],true)+
        row('前缀表 π',pi.map((x,i)=>i<limit?x:'·'),prep?[hot]:[],span(limit)))
    }
    show(1,'文本块拼接后只用于展示，匹配过程逐块读取。',-1,0)
    if(!p.length){show(2,'空模式在下标 0 匹配。');return}
    show(3,'首个字符没有非空真前缀，π[0] = 0。',0,1)
    for(let i=1;i<p.length;i++){
      while(j&&p[i]!==p[j]){
        j=pi[j-1];back++
        show(5,'构表失配，回退到长度 '+j+' 继续比较。',i,i)
      }
      if(p[i]===p[j])j++
      pi[i]=j
      show([6,7],'模式前 '+(i+1)+' 个码元的最长真前后缀长度为 '+j+'。',i,i+1)
    }
    j=0;show(9,'前缀表就绪，文本指针和模式指针归零。')
    for(const s of chunks){
      part++
      show(10,'进入第 '+(part+1)+' 块，长度 '+s.length+'，保留已匹配长度 '+j+'。')
      for(let i=0;i<s.length;i++){
        while(j&&s[i]!==p[j]){
          j=pi[j-1];back++
          show(12,'失配，将 j 缩短为 '+j+'，仍检查文本下标 '+seen+'。',seen)
        }
        const match=s[i]===p[j]
        if(match)j++
        seen++
        show([13,14],(match?'匹配':'未匹配')+'，已读取 '+seen+' 个码元，匹配的前缀长度为 '+j+'。',seen-1)
        if(j===p.length){show(15,'首次匹配的起点为 '+seen+' − '+j+' = '+(seen-j)+'。');return}
      }
    }
    show(18,'文本耗尽，未找到完整匹配，返回 −1。')
  }
})

add({
  id:'layout',sec:'02.1',title:'DOM 批量读写',summary:'基准列宽度独立时，比较逐项读写与读取一次再写入的操作序列。',
  fields:[['a','各条当前宽度','42 60 91 36 72 48','1 至 10 个整数，每项 1 至 200 px'],['width','基准宽度','60','1 至 200 px']],
  alt:['80 80 80 80','80'],time:'O(n)',space:'O(1)',
  note:'n 为元素数。每次遍历只需一个宽度变量。已知内联宽度，采用 border-box。两条路径在独立副本上比较，操作数不代表浏览器实际布局次数。',
  code:`function alignBars(anchor: HTMLElement,
                   bars: HTMLElement[],
                   batch: boolean) {
  if (batch) {
    const w = anchor.offsetWidth + 'px'
    for (const el of bars) {
      if (el.style.width !== w) el.style.width = w
    }
  } else {
    for (const el of bars) {
      const w = anchor.offsetWidth + 'px'
      if (el.style.width !== w) el.style.width = w
    }
  }
}`,
  run(v,emit){
    const input=nums(v.a,10,1,200),w=int(v.width,1,200,'基准宽度'),reads=[0,0],writes=[0,0],paths=[[...input],[...input]]
    const scale=190/Math.max(...input,w)
    function frame(line,msg,mode=-1,at=-1){
      let drawing=''
      for(let t=0;t<2;t++){
        const x=18+235*t
        drawing+='<text x="'+(x+100)+'" y="18">'+(t?'读取一次':'循环中读取')+'</text>'
        paths[t].forEach((num,i)=>{
          const y=34+i*20
          drawing+='<rect x="'+x+'" y="'+y+'" width="'+num*scale+'" height="14" rx="3" fill="'+(mode===t&&at===i?rust:num===w?teal:'#a8c7cc')+'"/><text x="'+(x+num*scale+16)+'" y="'+(y+12)+'" font-size="12">'+num+'</text>'
        })
        drawing+='<path stroke="'+rust+'" stroke-dasharray="3 3" d="M'+(x+w*scale)+' 25v'+(input.length*20+8)+'"/>'
      }
      emit(line,msg,{'逐项读':reads[0],'批量读':reads[1],'逐项写':writes[0],'批量写':writes[1]},
        svg(480,36+input.length*20,drawing,'虚线标示目标宽度 '+w+' 像素')+
        row('单项操作对照',['目标 '+w+' px','少读 '+Math.max(0,reads[0]-reads[1])+' 次'],[],[1]))
    }
    frame(1,'虚线为独立基准列的宽度。先逐项读取，再从同一初始宽度测试批量读写。')
    for(let t=0;t<2;t++){
      if(t){reads[t]++;frame(5,'读取一次基准宽度 '+w+' px，后续复用。',t)}
      paths[t].forEach((num,i)=>{
        if(!t){reads[t]++;frame(11,'第 '+i+' 项重新读取基准宽度。',t,i)}
        if(num!==w){writes[t]++;paths[t][i]=w}
        frame(t?7:12,'第 '+i+' 项'+(num===w?'宽度相同，跳过写入。':'从 '+num+' 更新为 '+w+' px。'),t,i)
      })
    }
    frame(7,'两种方案都写入 '+writes[1]+' 次，批量方式少读 '+(input.length-1)+' 次。只有独立的基准才可这样复用。')
  }
})
const diffFields=[['old','旧键序列','A B C D','空格或逗号分隔，最多 10 项，键不重复'],['next','新键序列','D A B C','每键 1 到 4 个字符，允许新增和删除']]
const diffAlt=['A B C D E','D X A E B']
function keyList(x){
  const a=x.trim()?x.trim().split(/[\s,，]+/):[]
  check(a.length<=10&&a.every(k=>/^[\p{L}\p{N}_-]{1,4}$/u.test(k)),'最多 10 项，每项用 1 到 4 个文字、数字、下划线或短横线。')
  check(new Set(a).size===a.length,'同一序列中的键必须唯一。')
  return a
}
function keyDiagram(old,next,marks=[],focus=-1){
  let shapes='',arcs=''
  ;[old,next].forEach((keys,t)=>{
    const y=t?106:26
    shapes+='<text x="21" y="'+(y+5)+'" font-size="13">'+(t?'新键':'旧键')+'</text>'
    function cx(n,i){return 46+432*(i+.5)/n}
    if(!keys.length)shapes+='<text x="240" y="'+(y+5)+'">∅</text>'
    keys.forEach((key,i)=>{
      const x=cx(keys.length,i),j=t?i:next.indexOf(key),p=old.indexOf(key),s=j<0?'删除':marks[j]
      const hue=(j>=0&&j===focus)||s==='移动'?rust:s==='保留'?teal:s==='新增'?'#486f9f':s==='删除'?'#a8b7bf':'#71929e'
      if(t&&p>=0) arcs+='<path stroke="'+hue+'" stroke-width="'+(focus===j?3:1.7)+'" fill="none" d="M'+cx(old.length,p)+' 42 C'+cx(old.length,p)+' 69 '+x+' 61 '+x+' 90"/>'
      const font=Math.min(15,Math.floor(35/Array.from(key).length))
      shapes+='<rect x="'+(x-20)+'" y="'+(y-15)+'" width="40" height="30" rx="7" fill="'+hue+'"/><text x="'+x+'" y="'+(y+font*.34)+'" font-size="'+font+'" fill="#fff">'+esc(key)+'</text>'
      if(t)shapes+='<text x="'+x+'" y="142" font-size="12">'+esc(s||'·')+'</text>'
    })
  })
  return svg(482,152,arcs+shapes,'上方旧键，下方新键，连线表示同一键')
}
add({
  id:'react-diff',sec:'02.2',title:'React 键序列重排',summary:'对同类型、键唯一的兄弟节点，按新顺序扫描旧下标。看哪些节点会被标记移动。',
  fields:diffFields,alt:diffAlt,time:'期望 O(n + m)',space:'O(n + m)',
  note:'n、m 分别为旧、新序列长度，假定映射平均读写 O(1)。本例为统一建表的教学模型，存旧键表与输出。不计子树更新、锚点查找和布局。',
  code:`function placement(old: string[], next: string[]) {
  const index = new Map<string, number>()
  old.forEach((key, i) => index.set(key, i))
  const actions: string[] = []
  let last = 0
  for (const key of next) {
    const i = index.get(key)
    if (i === undefined) actions.push('新增')
    else {
      index.delete(key)
      if (i < last) actions.push('移动')
      else {
        last = i
        actions.push('保留')
      }
    }
  }
  return { actions, removed: [...index.keys()] }
}`,
  run(v,emit){
    const old=keyList(v.old),next=keyList(v.next),actions=[],index=new Map(old.map((x,i)=>[x,i]))
    let last=0,moves=0,added=0
    function show(line,msg,j=-1,final=false){
      emit(line,msg,{'已扫描':actions.length,'last':last,'移动':moves,'新增':added},
        keyDiagram(old,next,actions,j)+
        row('新键对应的旧下标',next.map(k=>old.includes(k)?old.indexOf(k):'新'),[j],span(actions.length),[],true)+
        row(final?'应删除的旧键':'未消费的旧键',[...index.keys()]))
    }
    show([2,3,5],'连线连接同一个键。未被新序列消费的旧键最终删除。')
    next.forEach((k,j)=>{
      const i=index.get(k)
      show(7,'查找新键 '+k+' 在旧序列中的位置。',j)
      if(i===undefined){actions.push('新增');added++;show(8,'未找到 '+k+'，标记新增，last 不变。',j);return}
      index.delete(k)
      if(i<last){moves++;actions.push('移动');show([10,11],k+' 的旧下标 '+i+' 小于 '+last+'，标记移动。',j)}
      else {last=i;actions.push('保留');show([13,14],'保留 '+k+'，将 last 更新为 '+last+'。')}
    })
    show(18,'移动 '+moves+' 项，新增 '+added+' 项，删除 '+index.size+' 项。可用同样的输入对比 Vue LIS。',-1,true)
  }
})
add({
  id:'lis',sec:'02.2',title:'Vue 最长递增子序列',summary:'为每种长度保留最小末尾，按前驱回溯出一条最长递增子序列，再从右向左标出移动和新增。',
  fields:diffFields,alt:diffAlt,time:'O(n + m log(m+1))',space:'O(n + m)',
  note:'旧、新序列长 n、m。相同类型且键唯一，映射平均读写常数。为看清 LIS，统一建表并省略首尾快路径。每个复用单节点可一次移到任意位置，最少移动数等于复用数减 LIS 长度。',
  code:`function lisPlan(old: string[], next: string[]) {
  const rank = new Map<string, number>()
  old.forEach((k,i) => rank.set(k,i+1))
  const a = next.map(k => rank.get(k) ?? 0)
  const tail: number[] = []
  const prev = new Int32Array(a.length).fill(-1)
  for (let i = 0; i < a.length; i++) {
    if (!a[i]) continue
    let lo = 0, hi = tail.length
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2)
      if (a[tail[mid]] < a[i]) lo = mid + 1
      else hi = mid
    }
    if (lo > 0) prev[i] = tail[lo - 1]
    tail[lo] = i
  }
  const keep = new Set<number>()
  let pos = tail[tail.length - 1] ?? -1
  while (pos >= 0) {
    keep.add(pos)
    pos = prev[pos]
  }
  const actions: string[] = []
  for (let i = a.length - 1; i >= 0; i--)
    actions[i] = !a[i] ? '新增' :
      keep.has(i) ? '保留' : '移动'
  return actions
}`,
  run(v,emit){
    const old=keyList(v.old),next=keyList(v.next),rank=new Map(old.map((k,i)=>[k,i+1]))
    const a=next.map(k=>rank.get(k)??0),tail=[],prev=a.map(()=>-1),keep=[],actions=[]
    let count=0,moves=0
    function show(line,msg,i=-1,t=-1){
      emit(line,msg,{'LIS 长度':tail.length,'比较':count,'已回溯':keep.length,'移动':moves},
        keyDiagram(old,next,actions,i)+
        row('旧下标 + 1 · 0 表示新键',a,[i],keep,[],true)+
        row('最小末尾 · 按长度 1、2、3… 排列',tail.map(p=>a[p]),[t])+
        row('前驱 · 记录新序列中的位置',prev.map(x=>x===-1?'—':x),[i],keep,[],true))
    }
    show([3,4,5,6],'把每个键转换为旧下标加一。未连线的旧键将删除。')
    for(let i=0;i<a.length;i++){
      if(!a[i]){show(8,'新增键 '+next[i]+' 对应 0，跳过 LIS。',i);continue}
      let lo=0,hi=tail.length
      while(lo<hi){
        const mid=Math.floor((lo+hi)/2),before=a[tail[mid]],smaller=before<a[i]
        count++
        if(smaller)lo=mid+1;else hi=mid
        show([11,smaller?12:13],before+(smaller?' < ':' ≥ ')+a[i]+'，查找区间缩为 ['+lo+', '+hi+')。',i,mid)
      }
      if(lo)prev[i]=tail[lo-1]
      tail[lo]=i
      show([15,16],'长度 '+(lo+1)+' 的最小末尾更新为 '+a[i]+'，'+(lo?'前驱位置为 '+prev[i]+'。':'没有前驱。'),i,lo)
    }
    let p=tail.at(-1)??-1
    show([18,19],'末尾表未必是实际子序列，沿前驱寻找可保留的键。')
    while(p>=0){keep.push(p);actions[p]='保留';show([21,22],'保留 '+next[p]+'，'+(prev[p]===-1?'回溯完成。':'接着访问位置 '+prev[p]+'。'),p);p=prev[p]}
    for(let i=a.length-1;i>=0;i--){
      actions[i]=!a[i]?'新增':keep.includes(i)?'保留':'移动'
      if(actions[i]==='移动')moves++
      show([25,26,27],actions[i]+' '+next[i]+(actions[i]==='保留'?'。':i+1<a.length?'，插到 '+next[i+1]+' 前。':'，放到末尾。'),i)
    }
    show(28,'保留序列 '+listing([...keep].reverse().map(i=>next[i]))+'，复用项中最少移动 '+moves+' 项。')
  }
})


add({
  id:'lanes',sec:'02.3',title:'优先级位集合调度',summary:'用位运算排除挂起的更新，每次处理最低有效位。最右边第 0 位优先级最高。',
  fields:[['pending','待处理集合','10110110','1 到 12 位 0 或 1'],['blocked','挂起集合','10000100','1 到 12 位 0 或 1，左侧补零']],
  alt:['1101','1111'],time:'O(k + 1)',space:'O(1) 另计输出',
  note:'k 为可运行位数，掩码限定在一个机器字内，单轮常数次位运算。教学模型忽略 React 内部的分组、重试、过期与关联更新。输出保存每轮选中的掩码。',
  code:`function lanes(pending: number, blocked: number) {
  const order: number[] = []
  let ready = pending & ~blocked
  while (ready) {
    const lane = ready & -ready
    order.push(lane)
    ready &= ~lane
  }
  return order
}`,
  run(v,emit){
    const parse=s=>{check(/^[01]{1,12}$/.test(s.trim()),'请使用 1 至 12 位的二进制数。');return parseInt(s.trim(),2)}
    const pending=parse(v.pending),blocked=parse(v.blocked)
    const bits=Math.max(v.pending.trim().length,v.blocked.trim().length)
    const indices=span(bits).reverse(),mask=n=>indices.map(i=>(n>>i)&1)
    const selected=n=>span(bits).filter(i=>mask(n)[i])
    const out=[]
    let ready=pending
    function show(line,msg,lane=0,init=false){
      const rows=[['待处理',...mask(pending)],['挂起',...mask(blocked)],['就绪',...(init?indices.map(()=>'·'):mask(ready))],['本轮取出',...mask(lane)]]
      emit(line,msg,{'就绪位':init?'—':selected(ready).length,'已取出':out.length,'仍挂起':selected(blocked&pending).length},
        grid(['位号',...indices],rows,[...selected(blocked).map(i=>[1,i+1]),...selected(lane).map(i=>[3,i+1])],init?[]:selected(ready).map(i=>[2,i+1]))+
        row('执行顺序 · 位号',out.map(x=>Math.log2(x)),[],span(out.length)))
    }
    show(2,'每个位号代表一类更新，1 表示该集合包含这个位置。',0,true)
    ready&=~blocked
    show(3,'从待处理集合中排除挂起位，得到本轮可以执行的集合。')
    while(ready){
      const lane=ready&-ready
      show(5,'就绪集合与自己的负数按位与，取出最低有效位 '+Math.log2(lane)+'。',lane)
      out.push(lane);ready&=~lane
      show([6,7],'记录掩码 '+lane+' 并清除该位，其他就绪位不变。',lane)
    }
    show(9,'返回单比特掩码序列 '+listing(out)+'。挂起的更新要等解除挂起后重新调度。')
  }
})
add({
  id:'cleanup',sec:'02.4',title:'响应式依赖清理',summary:'切换价格和库存两个分支。更新没有被读取的字段，验证计算是否仍会触发。',
  fields:[['ops','写入操作','S P Q S Q P','S 切换分支，P 价格加 1，Q 库存加 1。最多 16 次'],['price','初始价格','39','0 至 999'],['qty','初始库存','8','0 至 999']],
  alt:['Q Q S S Q P','20','5'],time:'每次求值 O(d + r)',space:'O(d + r)',
  note:'d 为旧依赖数，r 为本次读取次数。Map 平均读写按 O(1) 估算。用布尔标记模拟依赖版本，只展示一个即时求值的订阅者，省略批调度与深度监听。',
  code:`function demo(ops: string[], price: number,
              qty: number) {
  let showPrice = true, value = 0
  const deps = new Map<string, boolean>()
  function evaluate() {
    for (const k of deps.keys()) deps.set(k, false)
    deps.set('S', true)
    deps.set(showPrice ? 'P' : 'Q', true)
    value = showPrice ? price : qty
    for (const [k, used] of deps) {
      if (!used) deps.delete(k)
    }
  }
  evaluate()
  for (const op of ops) {
    if (op === 'S') showPrice = !showPrice
    if (op === 'P') price++
    if (op === 'Q') qty++
    if (deps.has(op)) evaluate()
  }
  return value
}`,
  run(v,emit){
    const ops=v.ops.toUpperCase().replace(/[\s,，]+/g,'').split('')
    check(ops.length>0&&ops.length<=16&&ops.every(x=>['S','P','Q'].includes(x)),'请使用 1 到 16 个 S、P 或 Q。')
    let price=int(v.price,0,999,'价格'),qty=int(v.qty,0,999,'库存'),flag=true,value='—',at=-1,runs=0,skips=0
    const deps=new Map()
    function show(line,msg,key=''){
      let drawing=''
      ;['S','P','Q'].forEach((k,i)=>{
        const y=26+i*53,active=deps.has(k),hue=deps.get(k)?teal:active?rust:'#9bb0b8'
        if(active)drawing+='<path d="M159 '+y+' C225 '+y+' 235 80 305 80" stroke="'+hue+'" fill="none" stroke-width="2.5" '+(deps.get(k)?'':'stroke-dasharray="5 4"')+'/>'
        drawing+='<rect x="8" y="'+(y-18)+'" width="151" height="36" rx="9" fill="'+(k===key?'#ffebdc':'#eff6f7')+'" stroke="'+hue+'"/><text x="84" y="'+(y+5)+'">'+['S  显示'+(flag?'价格':'库存'),'P  价格 '+price,'Q  库存 '+qty][i]+'</text>'
      })
      drawing+='<rect x="305" y="50" width="144" height="60" rx="10" fill="#d8f2eb"/><text x="377" y="74">当前计算值</text><text x="377" y="97" font-weight="bold" font-size="19">'+value+'</text>'
      emit(line,msg,{'求值次数':runs,'跳过':skips,'依赖边':deps.size},
        svg(470,160,drawing,'依赖关系，实线为本轮已读取，虚线为待清理')+
        row('实线表示已读取，虚线表示待清理。操作序列',ops,[at],span(Math.max(at,0))))
    }
    function evaluate(){
      runs++
      for(const k of deps.keys())deps.set(k,false)
      show(6,'准备第 '+runs+' 次求值，先将已有依赖标为未读取。')
      deps.set('S',true)
      show(7,'读取开关，当前需要'+(flag?'价格。':'库存。'),'S')
      deps.set(flag?'P':'Q',true)
      value=flag?price:qty
      show([8,9],'读取当前分支，更新计算值为 '+value+'。',flag?'P':'Q')
      for(const [k,used] of deps)if(!used)deps.delete(k)
      show([10,11],'解除未使用的订阅。此后只响应开关和'+(flag?'价格。':'库存。'))
    }
    show([3,4],'初始显示价格，尚未建立订阅。')
    evaluate()
    ops.forEach((op,i)=>{
      at=i
      if(op==='S')flag=!flag
      if(op==='P')price++
      if(op==='Q')qty++
      show({S:16,P:17,Q:18}[op],'写入 '+op+'，检查它是否被当前计算订阅。',op)
      if(deps.has(op)){show(19,'存在订阅，触发一次求值。',op);evaluate()}
      else {skips++;show(19,'这个字段没有订阅，无须重新计算。',op)}
    })
    at=ops.length
    show(21,'结果为 '+value+'，含首次共求值 '+runs+' 次，跳过 '+skips+' 次无关写入。')
  }
})
add({
  id:'slices',sec:'02.5',title:'主线程时间切片',summary:'将不可中断的工作单元按预算分组，检查哪些单元让切片超时。',
  fields:[['a','工作单元耗时','2 1 3 2 6 1 1 2','1 到 14 个整数，每项 1 至 20 ms'],['budget','切片预算','4','1 至 30 ms']],
  alt:['3 3 3 3 3 3','5'],time:'O(n)',space:'O(1) 另计输出',
  note:'n 个单元顺序执行。仅记录本轮累计耗时，输出耗时序列另计。本模型忽略让步本身的开销，在单元结束时检查预算，不能打断长函数。',
  code:`function sliceTimes(costs: number[], budget: number) {
  const slices: number[] = []
  let used = 0
  for (const cost of costs) {
    used += cost
    if (used >= budget) {
      slices.push(used)
      used = 0
    }
  }
  if (used > 0) slices.push(used)
  return slices
}`,
  run(v,emit){
    const a=nums(v.a,14,1,20),budget=int(v.budget,1,30,'切片预算'),out=[]
    const groups=[],scale=356/(Math.max(...a)+budget)
    let used=0,i=-1
    function show(line,msg){
      let drawing='<path d="M'+(68+budget*scale)+' 18v'+(Math.max(1,groups.length)*23+6)+'" stroke="'+rust+'" stroke-dasharray="3 2"/><text x="'+(68+budget*scale)+'" y="13" fill="'+rust+'" font-size="12">预算</text>'
      groups.forEach((arr,t)=>{
        const y=22+t*23
        let x=68
        drawing+='<text x="30" y="'+(y+13)+'">片 '+(t+1)+'</text>'
        arr.forEach((j,k)=>{
          const w=a[j]*scale
          drawing+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="17" rx="2" stroke="#fff" fill="'+(j===i?rust:k%2?'#689fa8':teal)+'"/>'
          if(w>20)drawing+='<text x="'+(x+w/2)+'" y="'+(y+13)+'" font-size="12" fill="white">'+a[j]+'</text>'
          x+=w
        })
        drawing+='<text x="'+(x+21)+'" y="'+(y+13)+'">'+Math.round((x-68)/scale)+'</text>'
      })
      drawing+='<path d="M'+(68+budget*scale)+' 18v'+(Math.max(1,groups.length)*23+6)+'" stroke="'+rust+'" stroke-width="2" stroke-dasharray="3 2"/>'
      emit(line,msg,{'预算 ms':budget,'本片 ms':used,'已结片':out.length,'超时片':out.filter(t=>t>budget).length},
        row('单元耗时 · ms',a,[i],span(Math.max(0,i)))+
        svg(480,30+Math.max(1,groups.length)*23,drawing,'每行一个时间片，竖线标出预算')+
        row('已结片耗时 · ms',out,span(out.length).filter(j=>out[j]>budget),span(out.length)))
    }
    show(3,'从累计耗时 0 开始。每个单元必须先完成，才能检查预算。')
    a.forEach((cost,j)=>{
      i=j
      if(!used)groups.push([])
      groups.at(-1).push(i)
      used+=cost
      show(5,'完成 '+cost+' ms 的单元，本轮已用 '+used+' ms。')
      if(used>=budget){
        out.push(used)
        const over=used-budget;used=0
        show([6,7,8],(over?'超出预算 '+over+' ms。':'刚好用完预算。')+'结算本片，重置累计时间。')
      }
    })
    i=a.length
    if(used){out.push(used);show(11,'最后一片尚有预算，但任务已全部完成。')}
    show(12,'各片耗时 '+listing(out)+' ms，最长为 '+Math.max(...out)+' ms。')
  }
})

