// 前端算法技术手册  04.3  倒排表双指针求交
// 两个有序文档列表只让较小的指针前移，找到同时出现的 ID。
// 时间 O(m + n)    空间 O(1) 工作区
// 每一步至少有一个指针右移。m 和 n 为列表长度，输出 k 个文档另需 O(k) 空间。
// 以下为界面输入，代码函数接收解析后的参数。
// 第一列 ID  1 3 7 9    严格升序，最多 12 个整数，可留空
// 第二列 ID  3 6 7    严格升序，最多 12 个整数，可留空

function intersect(a:number[], b:number[]) {
  let i=0, j=0
  const out:number[]=[]
  while (i<a.length && j<b.length) {
    if (a[i]===b[j]) {
      out.push(a[i])
      i++; j++
    } else if (a[i]<b[j]) {
      i++
    } else {
      j++
    }
  }
  return out
}

export { intersect }
