// 前端算法技术手册  06.1  协作插入与光标重映射
// 对平面文本应用远端插入，再把本地插入位置映射到新版本。这里只处理一次插入。
// 时间 位置 O(1) · 重建 O(n+m)    空间 O(n+m)
// 演示以 Unicode 码点为单位，n 是原串长度，m 是插入总长度。映射使用已知长度。真实编辑器还需处理删除、结构化步骤与冲突。
// 以下为界面输入，代码函数接收解析后的参数。
// 初始文档  上海    最多 12 个码点
// 远端位置与文本  0 到    位置从 0 开始，空格后写文本
// 本地位置与文本  2 站    两个位置都基于初始文档
// 同点偏向  1    1 排在远端后，−1 排在前

function rebase(chars:string[],at:number,r:string[],
    pos:number,b:string[],bias:-1|1) {
  const doc=chars.slice()
  doc.splice(at,0,...r)
  const shift=pos>at || (pos===at && bias===1)
  const mapped=pos+(shift ? r.length : 0)
  doc.splice(mapped,0,...b)
  return doc.join('')
}

export { rebase }
