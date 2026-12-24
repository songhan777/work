// 前端算法技术手册  05.5  阻尼弹簧积分
// 固定步长，先更新速度再更新位置。改变阻尼，比较回弹与缓慢靠近。
// 时间 O(t)    空间 O(1)
// 质量 1，刚度 144。t 次固定积分只维护当前位置与速度，每步 1/120 秒。演示 1 秒，每帧推进 4 步。
// 以下为界面输入，代码函数接收解析后的参数。
// 起点  0    −300～300
// 目标  100    −300～300
// 阻尼  12    0～60，24 为临界阻尼
// 初速度  0    −500～500 单位/秒

function spring(x: number, goal: number,
                c: number, v: number, t: number) {
  const dt = 1 / 120
  for (let i = 0; i < t; i++) {
    const a = 144 * (goal - x) - c * v
    v += a * dt
    x += v * dt
  }
  return { x, v }
}

export { spring }
