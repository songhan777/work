// 前端算法技术手册  05.5  固定步长与渲染插值
// 把不等长的渲染帧累积成等长的模拟步，再用剩余时间在两个状态之间插值。
// 时间 O(F + S)    空间 O(1)
// F 帧实际执行 S 次积分，保留前后两个位置和时间余量。输出另计。用上一状态插值会落后约一个步长，本例不限制单帧追赶次数。
// 以下为界面输入，代码函数接收解析后的参数。
// 每帧耗时（ms）  6 12 26 8 17 23    1～80，最多 12 帧
// 模拟步长（ms）  10    4～40
// 速度（px/s）  200    10～1000

function ticks(deltas: number[], h: number,
               speed: number) {
  if (!(h > 0)) throw RangeError('步长必须为正')
  const shown: number[] = []
  let acc = 0, prev = 0, x = 0
  for (const dt of deltas) {
    acc += dt
    while (acc >= h) {
      prev = x
      x += speed * h / 1000
      acc -= h
    }
    const alpha = acc / h
    shown.push(prev + (x - prev) * alpha)
  }
  return shown
}

export { ticks }
