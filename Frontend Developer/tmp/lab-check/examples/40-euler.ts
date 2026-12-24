// 前端算法技术手册  04.4  DFS 序与祖先判断
// 进入节点时编号，离开时记录区间右端。用一次区间比较判断拖动能否成立。
// 时间 建表 O(n)，判断 O(1)    空间 O(n)
// n 为节点数。一次深度优先遍历，每条父子边经过一次，递归栈最深 O(n)。判定包含自身，禁止挂入自己的子树。移动后重新编号。
// 以下为界面输入，代码函数接收解析后的参数。
// 父节点表  -1 0 0 1 1 2 2 3 3    共 1 到 12 项。根节点 0 的父编号为 −1，其余父编号小于自身编号
// 被拖节点  1    节点编号
// 新父节点  8    节点编号

function wouldCycle(children: number[][],
                    src: number, dst: number) {
  const tin: number[] = [], tout: number[] = []
  const order: number[] = []
  function walk(i: number) {
    tin[i] = order.length
    order.push(i)
    for (const child of children[i]) walk(child)
    tout[i] = order.length
  }
  walk(0)
  return tin[src] <= tin[dst] &&
    tin[dst] < tout[src]
}

export { wouldCycle }
