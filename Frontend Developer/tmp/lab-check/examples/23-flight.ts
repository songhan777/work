// 前端算法技术手册  03.3  在途请求去重
// 相同业务键只共享尚未结束的请求。观察完成后再次访问为何会开启新请求。
// 时间 每次到达 O(1) 期望    空间 O(u)
// 同一毫秒先完成再到达。u 为同时在途的不同键数。假设键长度有界且 Map 操作期望常数。模拟用结束时刻标识任务，实际应在 Promise.finally 中按任务身份清理。
// 以下为界面输入，代码函数接收解析后的参数。
// 到达时刻与键  0:A 2:B 4:A 8:B 10:A    毫秒:键，按时刻升序，键为 1–3 位字母或数字，最多 14 项
// 请求耗时（毫秒）  6    1–999

function flights() {
  const pending = new Map<string, number>()
  function request(key: string, t: number,
                   cost: number) {
    const finish = pending.get(key)
    if (finish !== undefined) return finish
    pending.set(key, t + cost)
    return t + cost
  }
  function complete(key: string, end: number) {
    if (pending.get(key) === end)
      pending.delete(key)
  }
  const remaining = () => pending.size
  return { request, complete, remaining }
}

export { flights }
