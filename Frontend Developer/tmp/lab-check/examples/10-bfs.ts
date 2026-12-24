// 前端算法技术手册  01.6  广度优先搜索 BFS
// 沿有向边按层扩展，角标是起点到各节点的最少边数。
// 时间 O(V + E)    空间 O(V)
// 邻接表含 V 个顶点、E 条边。每点至多发现一次，每条可达边检查一次。空间不计输入图。
// 以下为界面输入，代码函数接收解析后的参数。
// 有向边  AB AC BD CD CE DE    如 AB 表示 A→B，单字母表示孤点，最多 8 点
// 起点  A    一个英文字母，须在图中

function bfs(g: Map<string,string[]>, s: string) {
  const q = [s], dist = new Map([[s, 0]])
  for (let i = 0; i < q.length; i++) {
    const a = q[i]
    for (const b of g.get(a)!) {
      if (dist.has(b)) continue
      dist.set(b, dist.get(a)! + 1)
      q.push(b)
    }
  }
  return dist
}

export { bfs }
