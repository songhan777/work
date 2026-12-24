// 前端算法技术手册  03.3  首沿节流
// 通过首个事件，窗口内的后续事件直接跳过，不补发尾沿。
// 时间 O(n)    空间 O(1)
// 扫描 n 个有序事件，只记下次允许的时刻。本例按最近一次实际触发计时，窗口为左闭右开。
// 以下为界面输入，代码函数接收解析后的参数。
// 输入时刻（毫秒）  0 60 110 210 230 470    升序，最多 14 项
// 等待间隔（毫秒）  100    1–9999

function* throttleAt(times: number[], gap: number) {
  let next = 0, sent = 0
  for (const t of times) {
    if (t < next) continue
    next = t + gap
    sent++
    yield t
  }
  return sent
}

export { throttleAt }
