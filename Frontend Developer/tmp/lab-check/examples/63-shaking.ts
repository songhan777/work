// 前端算法技术手册  07.1  模块图与可达性剪枝
// 从入口和必要副作用模块开始标记，找出可以剔除的不可达模块。
// 时间 O(V + E)    空间 O(V)
// 每点最多标记一次。图已按使用关系简化，必留副作用模块显式列入根。真实构建还需绑定分析、动态导入和插件处理。
// 以下为界面输入，代码函数接收解析后的参数。
// 必要的静态引用  AB AC BE CD FG    AB 表示 A 使用 B，孤立模块可写单字母
// 入口与必留模块  A G    以空格分隔，均需在图内

function shake(g: Map<string,string[]>, roots:string[]) {
  const keep = new Set(roots)
  for (const a of keep) {
    for (const b of g.get(a)!) {
      keep.add(b)
    }
  }
  const drop = [...g.keys()].filter(x => !keep.has(x))
  return { keep, drop }
}

export { shake }
