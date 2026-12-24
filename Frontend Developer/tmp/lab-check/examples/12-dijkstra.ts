// 前端算法技术手册  01.6  Dijkstra 非负权最短路
// 每轮确定距离最小的未定节点，观察松弛如何改写暂定距离。
// 时间 O(V² + E)    空间 O(V)
// 演示用线性扫描选最小值，最多 V 轮，每轮检查 V 个点。只支持非负权。手册的索引堆实现可将选取和改键降至对数级。
// 以下为界面输入，代码函数接收解析后的参数。
// 带权有向边  AB:2 AC:9 BC:3 BD:7 CD:1 DE:2    AB:2 代表 A→B 权重 2，最多 8 点
// 起点  A    一个英文字母，须在图中

function shortest(
  g: Map<string,[string,number][]>, s: string
) {
  const d = new Map<string,number>()
  const fixed = new Set<string>()
  for (const v of g.keys()) d.set(v, Infinity)
  d.set(s, 0)
  while (true) {
    let u = '', best = Infinity
    for (const [v,x] of d)
      if (!fixed.has(v) && x < best) {
        u = v
        best = x
      }
    if (!u) break
    fixed.add(u)
    for (const [v,w] of g.get(u)!) {
      const cand = best + w
      if (cand < d.get(v)!) {
        d.set(v, cand)
      }
    }
  }
  return d
}

export { shortest }
