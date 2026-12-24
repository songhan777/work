// 前端算法技术手册  05.2  分离轴定理 SAT
// 把两个凸多边形投到每条边的法线方向。只要出现一条分离轴，就能排除碰撞。
// 时间 O(m²)    空间 O(1)
// m 为两图顶点总数。每条边产生一个候选轴，每次扫描全部顶点。不存投影数组，输入凸性校验单独进行。贴边视为分离。
// 以下为界面输入，代码函数接收解析后的参数。
// 多边形 A  0 0, 60 0, 0 55    每对为 x y，依次填写 3～6 个顶点，0～99
// 多边形 B  30 10, 80 20, 65 60, 20 50    沿外轮廓顺序，需严格凸且无共线顶点

type Point = [number, number]
function sat(a: Point[], b: Point[]) {
  for (const p of [a, b]) {
    for (let i = 0; i < p.length; i++) {
      const u = p[i], v = p[(i+1) % p.length]
      const x = u[1] - v[1], y = v[0] - u[0]
      const bounds = (shape: Point[]) => {
        let lo = Infinity, hi = -Infinity
        for (const [s,t] of shape) {
          const d = s*x + t*y
          lo = Math.min(lo,d)
          hi = Math.max(hi,d)
        }
        return [lo, hi]
      }
      const [l, r] = bounds(a)
      const [s, t] = bounds(b)
      if (r <= s || t <= l) return false
    }
  }
  return true
}

export { sat }
