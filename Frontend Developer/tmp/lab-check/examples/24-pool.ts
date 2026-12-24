// 前端算法技术手册  03.3  并发池与动态补位
// 每个空闲槽立即领取队首任务。比较并发上限变化前后的完工时间。
// 时间 O(nk)    空间 O(k)
// 演示按 k 个槽的最早空闲时刻做离线排程，k 为并发数，n 为任务数。实际用异步 worker 共享游标时，领取 n 项只需 O(n)。忽略网络竞争。
// 以下为界面输入，代码函数接收解析后的参数。
// 任务时长（毫秒）  80 40 30 10    1–999，最多 14 项
// 并发槽数  2    1–5

function makespan(costs: number[], k: number) {
  const free = new Array<number>(k).fill(0)
  for (const ms of costs) {
    let slot = 0
    for (let j = 1; j < k; j++)
      if (free[j] < free[slot]) slot = j
    const start = free[slot]
    free[slot] = start + ms
  }
  return free.reduce((a, b) => Math.max(a, b))
}

export { makespan }
