// 前端算法技术手册  03.5  背压与连续确认窗口
// 发送方限制未确认事件的数量。只有消费端按序持久化并确认，窗口才向前滑动。
// 时间 O(r) 计数模拟    空间 O(1) 计数状态
// r 为确认轮数，每轮只计算边界。真实传输 n 条消息还需要 O(n) 工作与 O(W) 个在途记录，W 为窗口容量。此处假设有序、等长，初始可立即发送一窗。
// 以下为界面输入，代码函数接收解析后的参数。
// 总消息数  12    1–24
// 窗口容量  4    1–12
// 每轮最多确认条数  2 0 3 3 4    0–24，最多 16 项。允许在未完成时停止

function* windowFlow(n: number, cap: number,
                     quotas: number[]) {
  let ack = 0, sent = Math.min(n, cap)
  yield { ack, sent }
  for (const limit of quotas) {
    if (ack === n) break
    ack = Math.min(sent, ack + limit)
    sent = Math.min(n, ack + cap)
    yield { ack, sent }
  }
  return { ack, inFlight: sent - ack, left: n - sent }
}

export { windowFlow }
