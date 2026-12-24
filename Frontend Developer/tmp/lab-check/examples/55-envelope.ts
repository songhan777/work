// 前端算法技术手册  05.6  按桶保留极值
// 每个时间桶保留最高与最低样本，按原始时间顺序写回。
// 时间 O(n)    空间 O(1)
// 扫描 n 项，每次只维护当前桶与两个极值下标。输出单独存放，b 列最多返回 min(n, 2b) 项。
// 以下为界面输入，代码函数接收解析后的参数。
// 等间隔样本  10 15 88 9 14 37 20 3 60 21 17 55 42 50 11    −99～999，最多 24 项
// 列数  4    1～12 列

function envelope(a: number[], cols: number) {
  const out: number[] = []
  let col = -1, lo = -1, hi = -1
  function flush() {
    if (lo < 0) return
    out.push(a[Math.min(lo, hi)])
    if (lo !== hi) out.push(a[Math.max(lo, hi)])
  }
  for (let i = 0; i < a.length; i++) {
    const next = Math.floor(i * cols / a.length)
    if (next !== col) {
      flush()
      col = next
      lo = hi = i
    } else {
      if (a[i] < a[lo]) lo = i
      if (a[i] > a[hi]) hi = i
    }
  }
  flush()
  return out
}

export { envelope }
