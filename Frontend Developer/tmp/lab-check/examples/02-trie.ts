// 前端算法技术手册  01.1  Trie 前缀树检索
// 共享相同前缀的节点，沿查询词逐字向下查找，再遍历命中子树。
// 时间 构建 O(L)，查询 O(m + s)    空间 索引 O(L)，查询 O(h)
// L 为词库总码点数，m 为前缀长度，s 为命中子树节点数，h 为树高。假设 Map 平均读写常数，终点保存原词引用，输出另计。相同词只保存一次。
// 以下为界面输入，代码函数接收解析后的参数。
// 词库  前端 前台 前端开发 前端算法 后端 后台    空格或逗号分隔，最多 8 个词，每词 1 到 6 个字
// 前缀  前端    最多 6 个字，留空枚举所有词

type Branch = {
  next: Map<string, Branch>
  word?: string
}
function prefix(words: string[], q: string) {
  const root: Branch = {next: new Map()}
  for (const word of words) {
    let p = root
    for (const ch of word) {
      if (!p.next.has(ch))
        p.next.set(ch, {next: new Map()})
      p = p.next.get(ch)!
    }
    p.word = word
  }
  let p = root
  for (const ch of q) {
    const child = p.next.get(ch)
    if (!child) return []
    p = child
  }
  const out: string[] = []
  function collect(node: Branch) {
    if (node.word) out.push(node.word)
    for (const kid of node.next.values())
      collect(kid)
  }
  collect(p)
  return out
}

export { prefix }
