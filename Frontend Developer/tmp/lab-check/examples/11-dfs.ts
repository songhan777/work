// 前端算法技术手册  01.6  深度优先搜索 DFS
// 沿当前分支深入，走到尽头后按调用栈回退。
// 时间 O(V + E)    空间 O(V)
// 邻接表含 V 个顶点、E 条边。每点至多发现一次，每条可达边检查一次。空间不计输入图。递归栈最深为 V 层。大型深树宜用显式栈。结果给出先序与后序。局部数组存储均计入线性空间。
// 以下为界面输入，代码函数接收解析后的参数。
// 有向边  AB AC BD CD CE DE    如 AB 表示 A→B，单字母表示孤点，最多 8 点
// 起点  A    一个英文字母，须在图中

function dfs(g: Map<string,string[]>, s: string) {
  const seen = new Set<string>()
  const post: string[] = []
  function visit(a: string) {
    seen.add(a)
    for (const b of g.get(a)!) {
      if (!seen.has(b)) visit(b)
    }
    post.push(a)
  }
  visit(s)
  return { pre: [...seen], post }
}

export { dfs }
