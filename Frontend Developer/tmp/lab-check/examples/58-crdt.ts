// 前端算法技术手册  06.2  CRDT 计数器合并
// 用只增计数器演示副本收敛。按来源取最大值，重复或乱序投递不会重复累加。
// 时间 合并 O(r) · 本地递增 O(1)    空间 每副本 O(r)
// r 为写入副本数，这里为 2。前提是各来源仅增加自己的分量。该 G-Counter 展示合并代数，不能直接用于富文本或代替 Yjs。
// 以下为界面输入，代码函数接收解析后的参数。
// 离线增量与同步  A2 B3 AB A1 BA AB AB    A2 表示甲加 2，AB 表示甲发给乙，最多 16 个事件

function counter(events:string[]) {
  const a=[0,0], b=[0,0]
  for (const e of events) {
    const fromA=e[0]==='A'
    const src=fromA ? a : b, dst=fromA ? b : a
    if (e==='AB' || e==='BA') {
      for (let j=0;j<2;j++) {
        dst[j]=Math.max(dst[j],src[j])
      }
    } else {
      src[fromA?0:1]+=Number(e.slice(1))
    }
  }
  return [a,b]
}

export { counter }
