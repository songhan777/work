// 前端算法技术手册  06.3  Kosaraju 强连通分量
// 两遍深搜分出相互可达的点，找出真正处在环中的节点。
// 时间 O(V + E)    空间 O(V + E)
// 每条边在转置和两遍搜索中各处理常数次。反向邻接表占 O(V+E)，递归栈和访问集合各占 O(V)。
// 以下为界面输入，代码函数接收解析后的参数。
// 依赖边  AB AC BD CD DE DB    空格分隔，AA 表示自环，最多 8 个节点

function scc(g: Map<string,string[]>) {
  const rev = new Map<string,string[]>()
  for (const a of g.keys()) rev.set(a, [])
  for (const [a,list] of g)
    for (const b of list) rev.get(b)!.push(a)
  const seen = new Set<string>()
  const order: string[] = [], parts: string[][] = []
  function walk(a:string, back:boolean) {
    seen.add(a)
    if (back) parts[parts.length-1].push(a)
    for (const b of (back ? rev : g).get(a)!)
      if (!seen.has(b)) walk(b,back)
    if (!back) order.push(a)
  }
  for (const a of g.keys()) if (!seen.has(a)) walk(a,false)
  seen.clear()
  for (const a of [...order].reverse()) {
    if (seen.has(a)) continue
    parts.push([])
    walk(a,true)
  }
  return parts
}

export { scc }
