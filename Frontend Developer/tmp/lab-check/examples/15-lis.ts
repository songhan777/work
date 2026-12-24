// 前端算法技术手册  02.2  Vue 最长递增子序列
// 为每种长度保留最小末尾，按前驱回溯出一条最长递增子序列，再从右向左标出移动和新增。
// 时间 O(n + m log(m+1))    空间 O(n + m)
// 旧、新序列长 n、m。相同类型且键唯一，映射平均读写常数。为看清 LIS，统一建表并省略首尾快路径。每个复用单节点可一次移到任意位置，最少移动数等于复用数减 LIS 长度。
// 以下为界面输入，代码函数接收解析后的参数。
// 旧键序列  A B C D    空格或逗号分隔，最多 10 项，键不重复
// 新键序列  D A B C    每键 1 到 4 个字符，允许新增和删除

function lisPlan(old: string[], next: string[]) {
  const rank = new Map<string, number>()
  old.forEach((k,i) => rank.set(k,i+1))
  const a = next.map(k => rank.get(k) ?? 0)
  const tail: number[] = []
  const prev = new Int32Array(a.length).fill(-1)
  for (let i = 0; i < a.length; i++) {
    if (!a[i]) continue
    let lo = 0, hi = tail.length
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2)
      if (a[tail[mid]] < a[i]) lo = mid + 1
      else hi = mid
    }
    if (lo > 0) prev[i] = tail[lo - 1]
    tail[lo] = i
  }
  const keep = new Set<number>()
  let pos = tail[tail.length - 1] ?? -1
  while (pos >= 0) {
    keep.add(pos)
    pos = prev[pos]
  }
  const actions: string[] = []
  for (let i = a.length - 1; i >= 0; i--)
    actions[i] = !a[i] ? '新增' :
      keep.has(i) ? '保留' : '移动'
  return actions
}

export { lisPlan }
