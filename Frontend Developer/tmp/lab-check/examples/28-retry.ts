// 前端算法技术手册  03.3  指数退避与全抖动
// 给可安全重试的读取安排等待时间。用固定随机样本重放同一条重试轨迹。
// 时间 O(r)    空间 O(1)
// r 为失败次数。忽略单次请求用时，预算只累计等待。每轮用给定千分数模拟均匀随机数，若可重试则在最后一次等待后成功。实际还要判断错误是否允许重试。
// 以下为界面输入，代码函数接收解析后的参数。
// 每轮随机样本（千分数）  320 710 200 910 500 880    0–999，样本数等于失败次数，最多 9 次
// 首次上界（毫秒）  250    1–8000，封顶 8000
// 每轮最短等待（毫秒）  0    0–20000，模拟服务端提示
// 总预算（毫秒）  15000    1–90000

function* retryAt(samples: number[], base: number,
                  floor: number, budget: number) {
  let t = 0
  for (let i = 0; i < samples.length; i++) {
    const limit = Math.min(8000, base * 2 ** i)
    const jitter = Math.floor(limit * samples[i]/1000)
    const wait = Math.max(jitter, floor)
    if (t + wait > budget) return
    t += wait
    yield t
  }
  return t
}

export { retryAt }
