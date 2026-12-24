// 前端算法技术手册  02.6  异步结果版本校验
// 新查询递增版本，响应返回时只提交最新请求。改变延迟，让较旧请求更晚返回。
// 时间 每次事件 O(1)    空间 版本检查 O(1)
// 只保留当前版本与画面版本。模拟器按事件时刻排序，另用 O(n log n) 时间与 O(n) 记录。新查询保留上次提交的画面，直到最新响应到达。真实应用还应保护错误及加载状态。
// 以下为界面输入，代码函数接收解析后的参数。
// 查询时间线  0:12 2:3 4:5 7:1    发起时刻:返回耗时，单位 ms。按发起时间升序输入，最多 8 个，每个数 0 至 99

type QueryEvent = {
  at: number, id: number, start: boolean
}
function latest(requests: number[][]) {
  const events: QueryEvent[] = []
  requests.forEach(([at, cost], i) => {
    const id = i + 1
    events.push({ at, id, start: true })
    events.push({ at: at+cost, id, start: false })
  })
  events.sort((a,b) => a.at-b.at ||
    Number(b.start)-Number(a.start) || a.id-b.id)
  let version = 0, screen = 0
  for (const e of events) {
    if (e.start) version++
    else if (e.id === version) screen = e.id
  }
  return screen
}

export { latest }
