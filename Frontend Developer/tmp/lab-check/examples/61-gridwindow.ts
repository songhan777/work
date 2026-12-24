// 前端算法技术手册  06.4  冻结行列与二维虚拟化
// 分别计算行列的可见区间。角区固定，顶栏只随列移动，左栏只随行移动。
// 时间 O(rc) / 帧    空间 O(1) 辅助
// 固定尺寸，整格滚动，每个轴的端点可直接算出。可见 r 行、c 列只生成 rc 个格子，输出另占 O(rc) 空间。
// 以下为界面输入，代码函数接收解析后的参数。
// 表格行数、列数  16 14    行数 3～40，列数 3～26
// 可见行数、列数  5 6    每项 2～7，包含冻结部分
// 冻结行数、列数  1 2    允许 0，需至少留下一行一列滚动区
// 纵向、横向滚动量  0 0, 3 2, 6 7, 12 10    按行列数成对填写，0～99，最多 8 组

type Pair = [number, number]
function tiles([n,m]: Pair, [r,c]: Pair,
               [f,g]: Pair, [dy,dx]: Pair) {
  const y = Math.min(dy, n - r)
  const x = Math.min(dx, m - c)
  const out: Pair[] = []
  for (let i = 0; i < r; i++) {
    const row = i < f ? i : y + i
    for (let j = 0; j < c; j++) {
      const col = j < g ? j : x + j
      out.push([row, col])
    }
  }
  return out
}

export { tiles }
