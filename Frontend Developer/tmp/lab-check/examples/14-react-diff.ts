// 前端算法技术手册  02.2  React 键序列重排
// 对同类型、键唯一的兄弟节点，按新顺序扫描旧下标。看哪些节点会被标记移动。
// 时间 期望 O(n + m)    空间 O(n + m)
// n、m 分别为旧、新序列长度，假定映射平均读写 O(1)。本例为统一建表的教学模型，存旧键表与输出。不计子树更新、锚点查找和布局。
// 以下为界面输入，代码函数接收解析后的参数。
// 旧键序列  A B C D    空格或逗号分隔，最多 10 项，键不重复
// 新键序列  D A B C    每键 1 到 4 个字符，允许新增和删除

function placement(old: string[], next: string[]) {
  const index = new Map<string, number>()
  old.forEach((key, i) => index.set(key, i))
  const actions: string[] = []
  let last = 0
  for (const key of next) {
    const i = index.get(key)
    if (i === undefined) actions.push('新增')
    else {
      index.delete(key)
      if (i < last) actions.push('移动')
      else {
        last = i
        actions.push('保留')
      }
    }
  }
  return { actions, removed: [...index.keys()] }
}

export { placement }
