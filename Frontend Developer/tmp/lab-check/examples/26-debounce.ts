// 前端算法技术手册  03.3  尾沿防抖
// 每次输入重新安排截止点，静默满一段时间后只触发最后一项。
// 时间 O(n)    空间 O(1)
// n 个有序事件各处理一次，只存一个截止点。相同时刻先让旧定时器执行。用生成器返回触发时刻，不含实际事件循环延迟。
// 以下为界面输入，代码函数接收解析后的参数。
// 输入时刻（毫秒）  0 60 110 210 230 470    升序，最多 14 项
// 等待间隔（毫秒）  100    1–9999

function* debounceAt(times: number[], gap: number) {
  let due: number | null = null, sent = 0
  for (const t of times) {
    if (due !== null && due <= t) {
      sent++
      yield due
    }
    due = t + gap
  }
  if (due !== null) {
    sent++
    yield due
  }
  return sent
}

export { debounceAt }
