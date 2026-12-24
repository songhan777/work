// 前端算法技术手册  04.4  多叉树展开与折叠
// 从根节点顺序切换展开状态，跟踪显式栈如何跳过折叠的分支，生成可见列表。
// 时间 单次展开 O(v)    空间 O(v)，状态另计
// 每次切换后从根重新生成 v 个可见行，栈和结果最多 O(v)。展开集合占 O(n)，邻接表按子节点原顺序给出。折叠后保存子节点的展开偏好。
// 以下为界面输入，代码函数接收解析后的参数。
// 父节点表  -1 0 0 1 1 2 2 3 3    共 1 到 12 项。根节点 0 的父编号为 −1，其余父编号小于自身编号
// 切换节点  0 1 3 2 1    输入节点编号，依次切换展开或折叠。最多 8 个操作，可预设隐藏分支

function visible(children: number[][],
                 open: Set<number>, key: number) {
  if (open.has(key)) open.delete(key)
  else open.add(key)
  const stack = [0], rows: number[] = []
  while (stack.length) {
    const i = stack.pop()!
    rows.push(i)
    if (!open.has(i)) continue
    const kids = children[i]
    for (let j = kids.length - 1; j >= 0; j--)
      stack.push(kids[j])
  }
  return rows
}

export { visible }
