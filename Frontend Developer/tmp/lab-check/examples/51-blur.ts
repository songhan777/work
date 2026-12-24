// 前端算法技术手册  05.4  两遍可分离卷积
// 对单通道图先横向后纵向平滑。边缘处用最靠近的像素补齐。
// 时间 O(WH)    空间 O(WH)
// 宽 W、高 H。固定 3 个系数时每像素每遍只读 3 项。换为长度 k 的可分离核，时间为 O(WHk)。
// 以下为界面输入，代码函数接收解析后的参数。
// 方形像素阵列  0 0 0 / 0 255 0 / 0 0 0    每行用 / 分开，3×3～5×5，灰度 0～255

function smooth(src: number[][]) {
  const h = src.length, w = src[0].length
  for (const horizontal of [true, false]) {
    const out = src.map(line => line.map(() => 0))
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const m = src[y][x]
        const a = horizontal
          ? src[y][Math.max(0, x - 1)]
          : src[Math.max(0, y - 1)][x]
        const b = horizontal
          ? src[y][Math.min(w - 1, x + 1)]
          : src[Math.min(h - 1, y + 1)][x]
        out[y][x] = (a + 2 * m + b) / 4
      }
    }
    src = out
  }
  return src
}

export { smooth }
