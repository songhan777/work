// 前端算法技术手册  05.3  有向图分层布局
// 从入度为零的节点向后传播，按最长前驱路径确定列号。
// 时间 O(V + E)    空间 O(V + E)
// V 个节点，E 条边。用邻接表和队列算层号，另行绘制简化示意图。未出队的节点可能成环或受上游环阻塞。
// 以下为界面输入，代码函数接收解析后的参数。
// 有向边  AB AC BD CE DE EF    用 A～H 写起点与终点，AB 表示 A → B，空格分隔，最多 12 条

function layer(edges: string[]) {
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
}

export { layer }
