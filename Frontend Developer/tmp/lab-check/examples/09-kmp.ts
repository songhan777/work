// 前端算法技术手册  01.5  KMP 跨块匹配
// 先构建最长真前后缀表，再跨块扫描。失配时只回退模式指针。
// 时间 O(n + m + b)    空间 O(m)
// n 为文本码元总数，m 为模式长度，b 为块数（含空块）。模式指针累计回退量不超过累计增加量。位置按 UTF-16 码元计数，代理码元用十六进制显示。
// 以下为界面输入，代码函数接收解析后的参数。
// 文本块  xxaba|aba|b!    用 | 分块，最多 24 个 UTF-16 码元（含分隔符）
// 模式串  abab    最多 12 个 UTF-16 码元，可留空

function findChunks(chunks: string[], p: string) {
  if (!p.length) return 0
  const pi = new Array<number>(p.length).fill(0)
  for (let i = 1, j = 0; i < p.length; i++) {
    while (j && p[i] !== p[j]) j = pi[j - 1]
    if (p[i] === p[j]) j++
    pi[i] = j
  }
  let seen = 0, j = 0
  for (const s of chunks) {
    for (let i = 0; i < s.length; i++) {
      while (j && s[i] !== p[j]) j = pi[j - 1]
      if (s[i] === p[j]) j++
      seen++
      if (j === p.length) return seen - j
    }
  }
  return -1
}

export { findChunks }
