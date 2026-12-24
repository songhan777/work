// 前端算法技术手册  05.6  LTTB 三角形采样
// 锁定首尾点，逐桶挑出与上一保留点、下一桶均值组成最大三角形的样本。
// 时间 O(n + b)    空间 O(b)
// n 个样本、保留 b 项。各桶分别参与均值与面积计算，输出占 O(b)，其余只用常数空间。并列取最早的点。
// 以下为界面输入，代码函数接收解析后的参数。
// 等间隔样本  10 15 88 9 14 37 20 3 60 21 17 55 42 50 11    −99～999，3～24 项
// 保留个数  6    至少 3，不超过样本数

function lttb(a: number[], b: number) {
  const n = a.length, keep = [0]
  const edge = (k: number) =>
    1 + Math.floor(k * (n - 2) / (b - 2))
  for (let k = 0; k < b - 2; k++) {
    const l = edge(k), r = edge(k + 1)
    const end = Math.min(n, edge(k + 2))
    let x = 0, y = 0
    for (let i = r; i < end; i++) {
      x += i
      y += a[i]
    }
    x /= end - r
    y /= end - r
    const p = keep[keep.length - 1]
    let best = -1, selected = l
    for (let i = l; i < r; i++) {
      const area = Math.abs((i - p) * (y - a[p])
        - (a[i] - a[p]) * (x - p))
      if (area > best) {
        best = area
        selected = i
      }
    }
    keep.push(selected)
  }
  keep.push(n - 1)
  return keep.map(i => a[i])
}

export { lttb }
