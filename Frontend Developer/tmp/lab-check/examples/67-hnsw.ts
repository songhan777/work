// 前端算法技术手册  07.4  HNSW 双层候选搜索
// 在固定的双层图上先贪心导航，再扩展底层候选。切换示例比较搜索宽度和漏召回。
// 时间 O(V² + E)    空间 O(V)
// 只模拟 HNSW 的查询，固定二维坐标与预建边，不含建图。V 为节点数，E 为边数。为便于跟踪，本例线性寻找最近待查点并有序插入候选，生产实现常用堆。最终穷举核对另计。
// 以下为界面输入，代码函数接收解析后的参数。
// 查询点 x y  5 4    两个 0–10 的整数
// 候选上限 ef  1    1–8，越宽通常要检查越多点
// 高层入口  A    A、D 或 F

// 固定图的 0..7 分别为 A..H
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
}

export { search }
