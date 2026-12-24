// 前端算法技术手册  05.3  力导向关系布局
// 逐对计算斥力，再沿连线施加弹力，随迭代逐渐减小步幅。观察两组节点如何聚集。
// 时间 O(T(V² + E))    空间 O(V)
// V 个节点，E 条边，T 轮。每轮对所有点对精算斥力并扫描边。教学模型采用阻尼松弛，不含 Barnes–Hut 近似、碰撞约束或交叉优化。
// 以下为界面输入，代码函数接收解析后的参数。
// 无向边  AB AD AE BD BE CF CG FG DG    AB 表示 A 与 B 相连，A～H，最多 16 条
// 排斥系数  9000    500～30000
// 弹簧原长  52    20～120
// 迭代次数  30    5～60

type Vec = { x: number, y: number }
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
}

export { relax }
