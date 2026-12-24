// Shared tree layout. Leaf slots come from the complete tree, so folding,
// insertion and traversal do not move the remaining nodes.
const green='#08766b',orange='#c0542b',ink='#163349'
const seq=n=>Array.from({length:n},(_,i)=>i)
function renderTree(children, labels, options={}) {
  const {hot=[],done=[],dim=[],hidden=[],badges=[],wide=false}=options
  const coords=[]
  let leaves=0,depth=0
  function locate(i,d) {
    depth=Math.max(depth,d)
    const kids=children[i].map(child=>locate(child,d+1))
    const x=kids.length?(kids[0]+kids[kids.length-1])/2:leaves++
    coords[i]={x,y:d}
    return x
  }
  locate(0,0)
  const w=Math.max(445,leaves*(wide?63:44)), dy=badges.length?52:42
  const positions=coords.map(({x,y})=>[(x+.5)*w/leaves,21+dy*y])
  let edges='',nodes=''
  coords.forEach((_,i)=>{
    if(hidden.includes(i))return
    const [x,y]=positions[i]
    const hue=hot.includes(i)?orange:done.includes(i)?green:dim.includes(i)?'#e8eef1':'#d7e9eb'
    const fg=hot.includes(i)||done.includes(i)?'#fff':dim.includes(i)?'#6a858e':ink
    for(const k of children[i]){
      if(hidden.includes(k))continue
      const [u,v]=positions[k]
      const tone=hot.includes(k)?orange:done.includes(k)?green:dim.includes(k)?'#cfdbdf':'#9fbcc2'
      edges+='<path stroke="'+tone+'" stroke-width="1.8" d="M'+x+' '+(y+(badges[i]?25:13))+'L'+u+' '+(v-14)+'"/>'
    }
    nodes+=wide?'<rect rx="7" x="'+(x-28)+'" y="'+(y-14)+'" width="56" height="28" fill="'+hue+'"/>':
      '<circle cx="'+x+'" cy="'+y+'" r="15" fill="'+hue+'"/>'
    nodes+='<text x="'+x+'" y="'+(y+5)+'" fill="'+fg+'" font-size="'+(wide?'13':'14')+'">'+esc(labels[i])+'</text>'
    if(badges[i])nodes+='<text x="'+x+'" y="'+(y+26)+'" font-size="11" fill="'+ink+'">'+esc(badges[i])+'</text>'
  })
  return svg(w,depth*dy+(badges.length?53:42),edges+nodes,'树的节点和父子边，橙色表示当前节点')
}
add({
  id:'trie',sec:'01.1',title:'Trie 前缀树检索',summary:'共享相同前缀的节点，沿查询词逐字向下查找，再遍历命中子树。',
  fields:[['words','词库','前端 前台 前端开发 前端算法 后端 后台','空格或逗号分隔，最多 8 个词，每词 1 到 6 个字'],['q','前缀','前端','最多 6 个字，留空枚举所有词']],
  alt:['cat car cart card dog','cab'],
  time:'构建 O(L)，查询 O(m + s)',space:'索引 O(L)，查询 O(h)',
  note:'L 为词库总码点数，m 为前缀长度，s 为命中子树节点数，h 为树高。假设 Map 平均读写常数，终点保存原词引用，输出另计。相同词只保存一次。',
  code:`type Branch = {
  next: Map<string, Branch>
  word?: string
}
function prefix(words: string[], q: string) {
  const root: Branch = {next: new Map()}
  for (const word of words) {
    let p = root
    for (const ch of word) {
      if (!p.next.has(ch))
        p.next.set(ch, {next: new Map()})
      p = p.next.get(ch)!
    }
    p.word = word
  }
  let p = root
  for (const ch of q) {
    const child = p.next.get(ch)
    if (!child) return []
    p = child
  }
  const out: string[] = []
  function collect(node: Branch) {
    if (node.word) out.push(node.word)
    for (const kid of node.next.values())
      collect(kid)
  }
  collect(p)
  return out
}`,
  run(v,emit){
    const words=v.words.trim().split(/[\s,，]+/),q=Array.from(v.q.trim())
    check(words.length<=8&&words.every(s=>/^[\p{L}\p{N}_-]{1,6}$/u.test(s)),'词库限定 1 至 8 个词，每项 1 至 6 个字、数字、短横线或下划线。')
    check(q.length<=6&&q.every(c=>/^[\p{L}\p{N}_-]$/u.test(c)),'前缀可为空，最多 6 个字、数字、短横线或下划线。')
    const nodes=[new Map()],labels=['根'],paths=[]
    words.forEach(word=>{
      const path=[];let p=0
      for(const ch of word){
        if(!nodes[p].has(ch)){
          nodes[p].set(ch,nodes.length)
          nodes.push(new Map());labels.push(ch)
        }
        p=nodes[p].get(ch);path.push(p)
      }
      paths.push(path)
    })
    const children=nodes.map(m=>[...m.values()]),ids=seq(labels.length),terminals=new Map(),out=[]
    let count=1,matched=0
    const path=[],seen=[]
    function draw(line,msg,hot=-1,w=-1,search=false,last=false){
      emit(line,msg,{'节点':count,'不同词':terminals.size,'匹配长度':matched,'结果数':out.length},
        renderTree(children,labels,{hot:[hot],done:search?[...path,...seen]:[...terminals.keys()],
          hidden:ids.slice(count),badges:ids.map(i=>terminals.has(i)?'词尾':'')})+
        (search?row('前缀',q,matched<q.length?[matched]:[],seq(matched))+row('找到的完整词',out,[],seq(out.length)):
        row('按输入顺序建树',words,[w],seq(Math.max(0,w)))))
    }
    draw(6,'从根节点开始。每条向下的边扩展一个字符。')
    paths.forEach((keys,w)=>{
      keys.forEach(i=>{
        const fresh=i>=count
        if(fresh)count++
        draw(fresh?[10,11,12]:12,(fresh?'新建':'复用')+'字符“'+labels[i]+'”的节点。',i,w)
      })
      const p=keys.at(-1)
      terminals.set(p,words[w])
      draw(14,'标记“'+words[w]+'”的词尾。词尾仍然可以有子节点。',p,w)
    })
    let p=0;path.push(p)
    draw(16,'回到根节点，沿前缀匹配。',0,-1,true)
    for(const ch of q){
      const next=nodes[p].get(ch)
      if(next===undefined){draw(19,'当前节点没有“'+ch+'”子边，返回空数组。',p,-1,true);return}
      p=next;path.push(p);matched++
      draw([18,20],'沿“'+ch+'”前进，已匹配 '+matched+' 个字符。',p,-1,true)
    }
    function collect(i){
      seen.push(i)
      if(terminals.has(i))out.push(terminals.get(i))
      draw(terminals.has(i)?24:[25,26],terminals.has(i)?'到达词尾，输出“'+terminals.get(i)+'”。':'继续遍历命中子树。',i,-1,true)
      children[i].forEach(collect)
    }
    collect(p)
    draw(29,'找到 '+out.length+' 个词，依次为 '+out.join('、')+'。',-1,-1,true)
  }
})
const parentField=['parent','父节点表','-1 0 0 1 1 2 2 3 3','共 1 到 12 项。根节点 0 的父编号为 −1，其余父编号小于自身编号']
function treeData(input){
  const parent=nums(input,12,-1,11)
  check(parent[0]===-1&&parent.slice(1).every((p,j)=>p>=0&&p<=j),'第一项须为 −1，其余项须引用先前节点的编号。')
  const ids=seq(parent.length),children=ids.map(()=>[])
  for(let i=1;i<parent.length;i++)children[parent[i]].push(i)
  return {ids,children}
}
add({
  id:'tree',sec:'04.4',title:'多叉树展开与折叠',summary:'从根节点顺序切换展开状态，跟踪显式栈如何跳过折叠的分支，生成可见列表。',
  fields:[parentField,['ops','切换节点','0 1 3 2 1','输入节点编号，依次切换展开或折叠。最多 8 个操作，可预设隐藏分支']],
  alt:['-1 0 1 2 3 4','1 2 0 3 0'],
  time:'单次展开 O(v)',space:'O(v)，状态另计',
  note:'每次切换后从根重新生成 v 个可见行，栈和结果最多 O(v)。展开集合占 O(n)，邻接表按子节点原顺序给出。折叠后保存子节点的展开偏好。',
  code:`function visible(children: number[][],
                 open: Set<number>, key: number) {
  if (open.has(key)) open.delete(key)
  else open.add(key)
  const stack = [0], rows: number[] = []
  while (stack.length) {
    const i = stack.pop()!
    rows.push(i)
    if (!open.has(i)) continue
    const kids = children[i]
    for (let j = kids.length - 1; j >= 0; j--)
      stack.push(kids[j])
  }
  return rows
}`,
  run(v,emit){
    const {ids,children}=treeData(v.parent),ops=nums(v.ops,8,0,ids.length-1)
    const open=new Set(),stack=[]
    let rows=[0],t=-1
    function draw(line,msg,i=-1){
      const reachable=new Set([0])
      for(const id of reachable)if(open.has(id))for(const k of children[id])reachable.add(k)
      emit(line,msg,{'操作':Math.max(0,t+1)+'/'+ops.length,'栈深':stack.length,'已输出':rows.length},
        renderTree(children,ids,{hot:[i],done:rows,dim:ids.filter(id=>!reachable.has(id)),badges:ids.map(k=>!children[k].length?'':open.has(k)?'展开':'折叠')})+
        row('栈 · 右侧为栈顶',stack,[stack.length-1])+
        row('可见行顺序',rows,[],seq(rows.length)))
    }
    draw([1,2],'最初只显示根节点。按顺序切换 '+ops.join(' → ')+'，浅灰色节点暂不可见。')
    ops.forEach((key,j)=>{
      t=j
      const prev=open.has(key)
      if(prev)open.delete(key);else open.add(key)
      rows=[];stack.push(0)
      draw([prev?3:4,5],'节点 '+key+(children[key].length?(prev?' 设为折叠':' 设为展开'):' 是叶子，切换标记不改变可见性')+'。从根重新生成可见行。',key)
      while(stack.length){
        const i=stack.pop();rows.push(i)
        draw([7,8],'弹出节点 '+i+'，追加到可见列表。',i)
        if(!open.has(i)){
          if(children[i].length)draw(9,'节点 '+i+' 已折叠，跳过其所有后代。',i)
          continue
        }
        const kids=children[i]
        for(let j=kids.length-1;j>=0;j--)stack.push(kids[j])
        if(kids.length)draw([10,11,12],'逆序压入子节点，下一次优先弹出 '+kids[0]+'。',i)
      }
      draw(14,'切换节点 '+key+' 后可见 '+rows.length+' 行，顺序为 '+rows.join(' → ')+'。')
    })
  }
})
add({
  id:'euler',sec:'04.4',title:'DFS 序与祖先判断',summary:'进入节点时编号，离开时记录区间右端。用一次区间比较判断拖动能否成立。',
  fields:[parentField,['src','被拖节点','1','节点编号'],['dst','新父节点','8','节点编号']],
  alt:['-1 0 0 1 1 2 2','1','6'],
  time:'建表 O(n)，判断 O(1)',space:'O(n)',
  note:'n 为节点数。一次深度优先遍历，每条父子边经过一次，递归栈最深 O(n)。判定包含自身，禁止挂入自己的子树。移动后重新编号。',
  code:`function wouldCycle(children: number[][],
                    src: number, dst: number) {
  const tin: number[] = [], tout: number[] = []
  const order: number[] = []
  function walk(i: number) {
    tin[i] = order.length
    order.push(i)
    for (const child of children[i]) walk(child)
    tout[i] = order.length
  }
  walk(0)
  return tin[src] <= tin[dst] &&
    tin[dst] < tout[src]
}`,
  run(v,emit){
    const {ids,children}=treeData(v.parent)
    const src=int(v.src,0,ids.length-1,'被拖节点'),dst=int(v.dst,0,ids.length-1,'新父节点')
    const tin=[],tout=[],order=[]
    function draw(line,msg,current=-1,last=false){
      const covered=last?order.slice(tin[src],tout[src]):ids.filter(i=>tout[i]!=null)
      emit(line,msg,{'下个序号':order.length,'起点':tin[src]??'—','右端':tout[src]??'—','目标序号':tin[dst]??'—'},
        renderTree(children,ids,{hot:[last?dst:current],done:covered,badges:ids.map(i=>tin[i]==null?'':'['+tin[i]+','+(tout[i]??'·')+')')})+
        row('DFS 先序 · 上方小字为进入序号',order,[tin[last?dst:current]],covered.map(k=>tin[k]),[],true))
    }
    draw(11,'准备把 '+src+' 挂在 '+dst+' 下。先从根开始确定各节点的子树区间。')
    function walk(i){
      tin[i]=order.length;order.push(i)
      draw([6,7],'进入 '+i+'，记下起点 '+tin[i]+'，先序列表增加一项。',i)
      children[i].forEach(walk)
      tout[i]=order.length
      draw(9,'离开 '+i+'，子树占 ['+tin[i]+', '+tout[i]+')，含 '+(tout[i]-tin[i])+' 个节点。',i)
    }
    walk(0)
    const inside=tin[src]<=tin[dst]&&tin[dst]<tout[src]
    draw([12,13],dst+' 的进入序号 '+tin[dst]+(inside?' 落在 ':' 不在 ')+src+' 的子树区间 ['+tin[src]+', '+tout[src]+')'+(inside?'，禁止移动，会形成环。':'，不会因该移动形成环。'),-1,true)
  }
})

add({
  id:'segment',sec:'04.4',title:'线段树区间赋值与求和',summary:'成批选中或清空连续叶子，遇到部分覆盖时才将延迟标记下传。',
  fields:[['size','叶子数 n','8','1 至 8，初始全部未选'],['ops','操作序列','0:8:1 2:5:0 0:4 3:7:1 1:8','空格分隔，最多 8 次。左:右:值 执行 0/1 赋值，左:右 查询，均左闭右开']],
  alt:['6','0:3:1 1:5:1 2:6 0:6:0 0:1'],
  time:'单次 O(log n)',space:'O(n)',
  note:'n 是叶子数。每层只有左右边界需要继续分裂，完整覆盖的节点可直接求和或赋值。数组和标记占 O(n)，递归栈 O(log n)。灰色节点数据可能滞后，请以祖先标记为准。',
  code:`function selectRanges(n: number, ops: number[][]) {
  const sum = new Array<number>(4 * n).fill(0)
  const tag = new Array<number>(4 * n).fill(-1)
  function set(i: number, len: number, v: number) {
    sum[i] = v * len
    tag[i] = v
  }
  function visit(i: number, l: number, r: number,
                 op: number[]): number {
    const [a, b, v] = op
    if (a >= r || b <= l) return 0
    if (a <= l && r <= b) {
      if (op.length === 3) set(i, r - l, v)
      return sum[i]
    }
    const m = Math.floor((l + r) / 2)
    if (tag[i] !== -1) {
      set(2*i, m-l, tag[i])
      set(2*i+1, r-m, tag[i])
      tag[i] = -1
    }
    const x = visit(2*i, l, m, op)
    const y = visit(2*i+1, m, r, op)
    sum[i] = sum[2*i] + sum[2*i+1]
    return x + y
  }
  const out: number[] = []
  for (const op of ops) {
    const count = visit(1, 0, n, op)
    if (op.length === 2) out.push(count)
  }
  return out
}`,
  run(v,emit){
    const n=int(v.size,1,8,'叶子数')
    const raw=v.ops.trim().split(/[\s,，]+/)
    check(raw.length<=8,'最多执行 8 次操作。')
    const ops=raw.map(t=>{
      check(/^\d+[:：]\d+([:：][01])?$/.test(t),'每项请写如 0:4:1（选中）或 0:4（查询），用空格分隔。')
      const op=t.split(/[:：]/).map(Number)
      check(op[0]<op[1]&&op[1]<=n,'每项需满足 0 ≤ 左端 < 右端 ≤ '+n+'。')
      return op
    })
    const sum=new Array(4*n).fill(0),tag=new Array(4*n).fill(-1)
    const children=[],keys=[],ranges=[],out=[]
    function build(i,l,r){
      const p=children.length
      keys.push(i);ranges.push('['+l+','+r+')');children.push([])
      if(r-l>1){
        const m=Math.floor((l+r)/2)
        children[p]=[build(2*i,l,m),build(2*i+1,m,r)]
      }
      return p
    }
    build(1,0,n)
    let t=-1,hits=0,prop=0
    function draw(line,msg,i=0){
      const dim=[]
      for(let j=0;j<keys.length;j++){
        for(let p=keys[j]>>1;p;p>>=1)if(tag[p]!==-1){dim.push(j);break}
      }
      const labels=keys.map(k=>sum[k]+(tag[k]!==-1?' ←'+tag[k]:''))
      emit(line,msg,{'操作':(t+1)+'/'+ops.length,'累计访问':hits,'下传':prop,'根记录':sum[1]},
        row('操作 · 值 ← 标记，回溯时刷新父节点',raw,[t],seq(Math.max(0,t)))+
        renderTree(children,labels,{hot:[keys.indexOf(i)],wide:true,badges:ranges,dim,done:seq(keys.length).filter(j=>tag[keys[j]]!==-1&&!dim.includes(j))})+
        row('查询结果',out,[],seq(out.length)))
    }
    function set(i,len,v){sum[i]=len*v;tag[i]=v}
    function visit(i,l,r,op){
      const [a,b,value]=op, label='['+l+', '+r+')'
      hits++
      if(a>=r||b<=l){draw(11,label+' 没有交集，返回 0。',i);return 0}
      if(a<=l&&r<=b){
        if(op.length===3){
          set(i,r-l,value)
          draw([5,6,13],label+' 被完全覆盖，赋值 '+value+'，记录区间和 '+sum[i]+'，无需再访问子节点。',i)
        }else draw(14,label+' 被完全覆盖，直接返回 '+sum[i]+'。',i)
        return sum[i]
      }
      const m=Math.floor((l+r)/2)
      draw(16,label+' 只被部分覆盖，在 '+m+' 处分裂。',i)
      if(tag[i]!==-1){
        const old=tag[i];set(2*i,m-l,old);set(2*i+1,r-m,old);tag[i]=-1;prop++
        draw([18,19,20],'下传 '+old+' 给两个子区间，清除父节点的赋值标记。',i)
      }
      const x=visit(2*i,l,m,op),y=visit(2*i+1,m,r,op)
      sum[i]=sum[2*i]+sum[2*i+1]
      draw([24,25],'更新 '+label+' 的完整区间和为 '+sum[i]+'，本次命中范围的和为 '+(x+y)+'。',i)
      return x+y
    }
    draw([2,3],'根节点覆盖 [0, '+n+')。每个节点显示选中数，箭头后的数字为待下传的赋值。')
    ops.forEach((op,j)=>{
      t=j
      draw(29,'第 '+(j+1)+' 次操作，'+(op.length===2?'查询':'赋值')+' ['+op[0]+', '+op[1]+')。',1)
      const k=visit(1,0,n,op)
      if(op.length===2){out.push(k);draw(30,'本次查询得到 '+k+'。')}
    })
    t=ops.length-1
    draw(32,'最终共有 '+sum[1]+' 个叶子被选中，返回查询序列 ['+out.join(', ')+']。')
  }
})

