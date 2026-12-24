// 前端算法技术手册  03.3  令牌桶限流
// 每个请求消耗一枚令牌。先补充、再判断，区分突发容量与长期速率。
// 时间 每次 O(1)    空间 O(1)
// 按千分之一枚的整数单位计算，避免累加小数误差。处理 n 次到达共 O(n)。本例余额不足时立即拒绝，延后执行还需计算排队空间。
// 以下为界面输入，代码函数接收解析后的参数。
// 到达时刻（毫秒）  0 0 0 0 250 500 1000 4000    升序，最多 14 项
// 桶容量  3    1–10 枚
// 每秒补充  2    1–30 枚

function* admit(times: number[], capacity: number,
                rate: number) {
  const cap = capacity * 1000
  let balance = cap, previous = 0
  for (const t of times) {
    const gain = rate * (t - previous)
    balance = Math.min(cap, balance + gain)
    previous = t
    const ok = balance >= 1000
    if (ok) balance -= 1000
    yield ok
  }
  return balance / 1000
}

export { admit }
