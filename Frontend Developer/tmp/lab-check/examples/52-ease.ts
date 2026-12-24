// 前端算法技术手册  05.5  平滑插值
// 按已过时间计算平滑步进函数，观察两端减速与中间加速。
// 时间 O(1) / 帧    空间 O(1)
// 只使用起点、终点与当前时间。演示每 25 ms 采样一次，播放速度不影响模拟时间。
// 以下为界面输入，代码函数接收解析后的参数。
// 起点  0    −500～500
// 终点  200    −500～500
// 总时长  400    100～2000 毫秒

function ease(x: number, y: number,
              elapsed: number, duration: number) {
  const u = Math.min(1, Math.max(0, elapsed / duration))
  const progress = u * u * (3 - 2 * u)
  return x + (y - x) * progress
}

export { ease }
