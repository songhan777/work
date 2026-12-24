// 前端算法技术手册  04.4  线段树区间赋值与求和
// 成批选中或清空连续叶子，遇到部分覆盖时才将延迟标记下传。
// 时间 单次 O(log n)    空间 O(n)
// n 是叶子数。每层只有左右边界需要继续分裂，完整覆盖的节点可直接求和或赋值。数组和标记占 O(n)，递归栈 O(log n)。灰色节点数据可能滞后，请以祖先标记为准。
// 以下为界面输入，代码函数接收解析后的参数。
// 叶子数 n  8    1 至 8，初始全部未选
// 操作序列  0:8:1 2:5:0 0:4 3:7:1 1:8    空格分隔，最多 8 次。左:右:值 执行 0/1 赋值，左:右 查询，均左闭右开

function selectRanges(n: number, ops: number[][]) {
  const sum = new Array<number>(4 * n).fill(0)
  const tag = new Array<number>(4 * n).fill(-1)
  function set(i: number, len: number, v: number) {
    sum[i] = v * len
    tag[i] = v
  }
  function visit(i: number, l: number, r: number,
                 op: number[]): number {
    const [a, b, v] = op
    if (a >= r || b <= l) return 0
    if (a <= l && r <= b) {
      if (op.length === 3) set(i, r - l, v)
      return sum[i]
    }
    const m = Math.floor((l + r) / 2)
    if (tag[i] !== -1) {
      set(2*i, m-l, tag[i])
      set(2*i+1, r-m, tag[i])
      tag[i] = -1
    }
    const x = visit(2*i, l, m, op)
    const y = visit(2*i+1, m, r, op)
    sum[i] = sum[2*i] + sum[2*i+1]
    return x + y
  }
  const out: number[] = []
  for (const op of ops) {
    const count = visit(1, 0, n, op)
    if (op.length === 2) out.push(count)
  }
  return out
}

export { selectRanges }
