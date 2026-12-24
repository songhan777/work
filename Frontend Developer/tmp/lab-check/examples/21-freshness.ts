// 前端算法技术手册  03.1  HTTP 新鲜度与再验证
// 让资源在某个时刻更新，观察浏览器何时复用本地副本，何时向源站校验。
// 时间 每次 O(1)    空间 O(1)
// 模拟单份带 ETag 的已存表示。忽略传输延迟，假设校验后年龄归零。每次只比较时间和一个版本标记，响应体存储另计。
// 以下为界面输入，代码函数接收解析后的参数。
// max-age（秒）  60    0–999
// 初始年龄（秒）  15    0–999
// 访问时刻（秒）  0 44 45 70 105 106    升序，最多 14 项
// 源站更新时刻（秒）  65    1–9999，0 表示不更新

function* cacheVisits(ttl: number, age: number,
  times: number[], update: number) {
  let since = -age, version = 1, requests = 0
  for (const t of times) {
    const currentAge = t - since
    if (currentAge < ttl) {
      yield { t, version, status: '本地' }
      continue
    }
    const remote = update && t >= update ? 2 : 1
    const status = version === remote ? 304 : 200
    requests++
    version = remote
    since = t
    yield { t, version, status }
  }
  return { visits: times.length, requests, version }
}

export { cacheVisits }
