// 前端算法技术手册  02.5  主线程时间切片
// 将不可中断的工作单元按预算分组，检查哪些单元让切片超时。
// 时间 O(n)    空间 O(1) 另计输出
// n 个单元顺序执行。仅记录本轮累计耗时，输出耗时序列另计。本模型忽略让步本身的开销，在单元结束时检查预算，不能打断长函数。
// 以下为界面输入，代码函数接收解析后的参数。
// 工作单元耗时  2 1 3 2 6 1 1 2    1 到 14 个整数，每项 1 至 20 ms
// 切片预算  4    1 至 30 ms

function sliceTimes(costs: number[], budget: number) {
  const slices: number[] = []
  let used = 0
  for (const cost of costs) {
    used += cost
    if (used >= budget) {
      slices.push(used)
      used = 0
    }
  }
  if (used > 0) slices.push(used)
  return slices
}

export { sliceTimes }
