// 前端算法技术手册  05.2  吸附与迟滞
// 进入参考线的距离为 6 像素，保持吸附的距离放宽到 10 像素。
// 时间 O(ng)    空间 O(1)
// 固定 g 条参考线，n 次输入每次至多扫一遍。只保留当前吸附位置，不计输出轨迹。
// 以下为界面输入，代码函数接收解析后的参数。
// 拖动轨迹 x  94 97 104 106 110 113 120    整数 −200～200，最多 20 个
// 参考线 x  100 116    整数 −200～200，最多 6 条
// 缩放倍数  2    0.25～5

function snap(path: number[], guides: number[],
              zoom: number) {
  const out: number[] = []
  let lock: number | undefined
  for (const raw of path) {
    if (lock === undefined ||
        Math.abs(raw - lock) * zoom > 10) {
      lock = undefined
      let min = 6
      for (const x of guides) {
        const d = Math.abs(raw - x) * zoom
        if (d < min || (d === min &&
            (lock === undefined || x < lock))) {
          lock = x
          min = d
        }
      }
    }
    out.push(lock ?? raw)
  }
  return out
}

export { snap }
