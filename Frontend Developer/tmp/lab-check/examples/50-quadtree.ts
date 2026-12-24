// 前端算法技术手册  05.3  四叉树插入与范围查询
// 将 64 × 64 平面中拥挤的区域细分，再跳过与查询框不相交的整片区域。
// 时间 O(nD + V + P)    空间 O(n + B + D)
// n 个点、最大深度 D，B 个树节点。每点沿层级下沉。查询访问 V 个节点、精查 P 个点。此例使用唯一整数点，D 至多 6。最坏可能遍历整棵树。
// 以下为界面输入，代码函数接收解析后的参数。
// 点坐标  9 8, 24 25, 19 10, 46 8, 33 17, 7 50, 61 55, 21 37    每对为 x y，0～63，最多 15 个不同的点
// 叶子容量  2    1～4 个点
// 查询范围  15 5 38 32    左 上 右 下，0～64，右下界不含

type XY = [number, number]
function range(points: XY[], cap: number,
               q: [number, number, number, number]) {
  type Cell = { x: number, y: number, w: number,
                pts: XY[], kids?: Cell[] }
  const cell = (x:number,y:number,w:number): Cell =>
    ({x,y,w,pts:[]})
  function put(c: Cell, p: XY) {
    const {x,y,w} = c, d = w / 2
    if (!c.kids && (c.pts.length < cap || w === 1)) {
      c.pts.push(p)
      return
    }
    if (!c.kids) {
      c.kids = [cell(x,y,d), cell(x+d,y,d),
        cell(x,y+d,d), cell(x+d,y+d,d)]
      for (const t of c.pts.splice(0)) put(c,t)
    }
    const i = Number(p[0] >= x+d)
    const j = Number(p[1] >= y+d)
    put(c.kids[2*j + i],p)
  }
  const root = cell(0,0,64)
  for (const p of points) put(root,p)
  const [l,t,r,b] = q, hits: XY[] = []
  function visit(c: Cell) {
    const {x,y,w} = c
    if (r <= x || x+w <= l ||
        b <= y || y+w <= t) return
    if (c.kids) c.kids.forEach(visit)
    for (const p of c.pts)
      if (p[0] >= l && p[0] < r &&
          p[1] >= t && p[1] < b) hits.push(p)
  }
  visit(root)
  return hits
}

export { range }
