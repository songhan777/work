// 前端算法技术手册  06.3  Kahn 拓扑重算
// 先找受影响的子图，再按入度执行。切换示例可观察循环引用与下游阻塞。
// 时间 O(Vd + Ed)    空间 O(Vd)
// Vd、Ed 是受影响的节点与出边数量。可达性、计数、出队各扫一遍。残留点可能只在环的下游，可通过强连通分量细分。
// 以下为界面输入，代码函数接收解析后的参数。
// 依赖边  AB AC BD CD DE    AB 表示 B 依赖 A，最多 8 个单字母节点
// 发生变化  A    从这个节点向下游传播

function plan(g: Map<string,string[]>, s: string) {
  const dirty = new Set([s])
  for (const a of dirty)
    for (const b of g.get(a)!) {
      dirty.add(b)
    }
  const need = new Map<string,number>()
  for (const a of dirty) need.set(a, 0)
  for (const a of dirty)
    for (const b of g.get(a)!)
      need.set(b, need.get(b)! + 1)
  const q = [...dirty].filter(a => !need.get(a))
  for (let j = 0; j < q.length; j++) {
    const a = q[j]
    for (const b of g.get(a)!) {
      need.set(b, need.get(b)! - 1)
      if (!need.get(b)) q.push(b)
    }
  }
  const blocked = [...dirty].filter(a => need.get(a))
  return { order: q, blocked }
}

export { plan }
