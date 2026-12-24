// 前端算法技术手册  07.4  RRF 倒数排名融合
// 将词法与向量召回的名次转换为分数，观察两路靠前和单路第一谁更有优势。
// 时间 O(L + U log U)    空间 O(U)
// L 为两榜条目之和，U 为不同编号数。假设 Map 更新均摊常数，最终按比较排序估算。名次从 1 开始，未出现不贡献分数，同分以首次出现为先。
// 以下为界面输入，代码函数接收解析后的参数。
// 词法榜  A B C D    按名次输入 1–6 个不同编号，用空格隔开
// 向量榜  E C B F    每个编号 1–4 位字母或数字，合并至多 10 个编号
// 平滑常数 c  60    0–999，越大越弱化名次差距

function rrf(lists: string[][], c: number) {
  const scores = new Map<string, number>()
  for (const list of lists) {
    for (let i = 0; i < list.length; i++) {
      const key = list[i]
      const gain = 1 / (c + i + 1)
      const value = (scores.get(key) ?? 0) + gain
      scores.set(key, value)
    }
  }
  return [...scores].sort((a,b) => b[1] - a[1])
}

export { rrf }
