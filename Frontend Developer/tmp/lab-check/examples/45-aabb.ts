// 前端算法技术手册  05.2  AABB 矩形碰撞
// 分别查看矩形在 X、Y 轴上的投影。贴边不算重叠。
// 时间 O(1)    空间 O(1)
// 每对矩形只做两次区间裁剪，宽高必须为正。逐对检查 n 个矩形时需要 O(n²) 次比较。
// 以下为界面输入，代码函数接收解析后的参数。
// 矩形 A  8, 12, 48, 35    x, y, 宽, 高，坐标 0～100，尺寸 1～100
// 矩形 B  41, 30, 36, 26    x, y, 宽, 高，坐标 0～100，尺寸 1～100

type Box = [number, number, number, number]
function collide(a: Box, b: Box) {
  const [x, y, w, h] = a
  const [u, v, s, t] = b
  const left = Math.max(x, u)
  const right = Math.min(x + w, u + s)
  const top = Math.max(y, v)
  const bottom = Math.min(y + h, v + t)
  const dx = Math.max(0, right - left)
  const dy = Math.max(0, bottom - top)
  return dx > 0 && dy > 0
}

export { collide }
