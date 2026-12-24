// 前端算法技术手册  02.3  优先级位集合调度
// 用位运算排除挂起的更新，每次处理最低有效位。最右边第 0 位优先级最高。
// 时间 O(k + 1)    空间 O(1) 另计输出
// k 为可运行位数，掩码限定在一个机器字内，单轮常数次位运算。教学模型忽略 React 内部的分组、重试、过期与关联更新。输出保存每轮选中的掩码。
// 以下为界面输入，代码函数接收解析后的参数。
// 待处理集合  10110110    1 到 12 位 0 或 1
// 挂起集合  10000100    1 到 12 位 0 或 1，左侧补零

function lanes(pending: number, blocked: number) {
  const order: number[] = []
  let ready = pending & ~blocked
  while (ready) {
    const lane = ready & -ready
    order.push(lane)
    ready &= ~lane
  }
  return order
}

export { lanes }
