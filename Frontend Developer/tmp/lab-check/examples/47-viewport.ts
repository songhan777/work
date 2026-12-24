// 前端算法技术手册  05.3  视口逆变换与裁剪
// 将宽 800 px 的屏幕映回世界坐标，分别判断节点与相邻连线是否可见。
// 时间 O(n)    空间 O(1)
// 单轴投影，所有点在同一条水平线上。计算范围只需常数时间，扫描 n 个点和 n−1 段边，计数不存结果。
// 以下为界面输入，代码函数接收解析后的参数。
// 节点横坐标  50 155 350 400 550    −1000～1000，按连线顺序，2～12 个
// 水平平移  -200    −1000～1000 px
// 缩放  2    0.5～5 倍
// 预留  0    0～150 px

function cull(xs: number[], tx: number,
              z: number, pad: number) {
  const lo = (-pad - tx) / z
  const hi = (800 + pad - tx) / z
  let nodes = 0, edges = 0
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i]
    if (x >= lo && x <= hi) nodes++
    if (i === 0) continue
    const u = xs[i - 1]
    if (Math.max(x, u) >= lo &&
        Math.min(x, u) <= hi) edges++
  }
  return { nodes, edges }
}

export { cull }
