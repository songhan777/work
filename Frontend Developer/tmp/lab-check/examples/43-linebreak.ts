// 前端算法技术手册  05.1  动态规划均衡换行
// 枚举每行起点，最小化各行剩余宽度的平方和。末行同样计分。
// 时间 O(n²)    空间 O(n)
// n 个块至多尝试 n(n+1)/2 个区间。向前累加行宽，每次转移只需常数工作，另存前驱以复原分行。
// 以下为界面输入，代码函数接收解析后的参数。
// 不可拆块宽度  6, 2, 2, 6    1～30，最多 9 块
// 行宽上限  10    1～60，不小于最宽块

function wrap(a: number[], w: number) {
  const cost = Array(a.length + 1).fill(Infinity)
  const prev: number[] = []
  cost[0] = 0
  for (let j = 1; j <= a.length; j++) {
    let width = 0
    for (let i = j - 1; i >= 0; i--) {
      width += a[i]
      if (width > w) break
      const trial = cost[i] + (w - width) ** 2
      if (trial < cost[j]) {
        cost[j] = trial
        prev[j] = i
      }
    }
  }
  const ends: number[] = []
  for (let j = a.length; j; j = prev[j])
    ends.push(j)
  return { cost: cost[a.length], ends: ends.reverse() }
}

export { wrap }
