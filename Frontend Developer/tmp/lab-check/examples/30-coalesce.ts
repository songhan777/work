// 前端算法技术手册  03.5  实时流去重与按帧合并
// 设备分别维护版本。两帧之间只绘制每台设备最新的完整状态，拒绝乱序覆盖。
// 时间 O(n + Σd)    空间 O(u)
// n 为消息与帧标记数，d 为每帧变化设备数，u 为设备总数。假设哈希操作均摊常数。每条被绘制的状态对应至少一次更新，Σd ≤ n。只合并全量状态，末尾自动补绘。
// 以下为界面输入，代码函数接收解析后的参数。
// 设备版本和绘制时机  A7 B2 A9 A8 | A9 B3 A10 |    字母加整数，| 表示绘制。最多 20 项、6 台设备

type Tick = { id: string, rev: number }
function* coalesced(events: (Tick | null)[]) {
  const latest = new Map<string, number>()
  const dirty = new Set<string>()
  for (let i = 0; i <= events.length; i++) {
    const e = events[i]
    if (!e) {
      if (dirty.size)
        yield Array.from(dirty, id =>
          ({ id, rev: latest.get(id)! }))
      dirty.clear()
      continue
    }
    const old = latest.get(e.id) ?? -1
    if (e.rev <= old) continue
    latest.set(e.id, e.rev)
    dirty.add(e.id)
  }
  return latest
}

export { coalesced }
