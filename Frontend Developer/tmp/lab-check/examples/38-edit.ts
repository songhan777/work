// 前端算法技术手册  04.3  Levenshtein 编辑距离
// 逐格比较插入、删除与替换。橙色是当前格，青绿色是可用的前驱。
// 时间 O(mn + m + n)    空间 O(mn + m + n)
// 本演示保留完整矩阵，便于检查转移。正文中的滚动数组把 DP 工作区缩至一行。m、n 按 Unicode 码点计算。
// 以下为界面输入，代码函数接收解析后的参数。
// 原字符串  算法手册    最多 10 个码点，可为空
// 目标串  算术册    最多 10 个码点，可为空

function distance(x:string,y:string) {
  const a=Array.from(x), b=Array.from(y)
  const d=Array.from({length:a.length+1},()=>
    new Array<number>(b.length+1))
  for(let i=0;i<=a.length;i++) d[i][0]=i
  for(let j=0;j<=b.length;j++) d[0][j]=j
  for(let i=1;i<=a.length;i++) {
    for(let j=1;j<=b.length;j++) {
      const cost=Number(a[i-1]!==b[j-1])
      const del=d[i-1][j]+1, ins=d[i][j-1]+1
      const diag=d[i-1][j-1]+cost
      d[i][j]=Math.min(del,ins,diag)
    }
  }
  return d[a.length][b.length]
}

export { distance }
