// 前端算法技术手册  04.1  固定行高虚拟窗口
// 把滚动轴横放，依次计算可见区、缓冲区与占位距离。深绿为可见行，浅绿为预留。
// 时间 O(1) 定位    空间 O(1) 额外空间
// 固定行距只需两次除法。最终挂载 v 行还需 O(v) 时间与节点空间，数据量不会随窗口缩小。
// 以下为界面输入，代码函数接收解析后的参数。
// 总行数  12    1 至 20 行
// 行高  40    1 至 200 px
// 滚动位置  85    0 至 5000 px
// 视口高度  100    1 至 2000 px
// 两侧预留  1    0 至 8 行

function rowWindow(n:number,h:number,y:number,
                   height:number,b:number) {
  const pos = Math.max(0, Math.min(y,n*h-height))
  const first = Math.floor(pos / h)
  const last = Math.min(n, Math.ceil((pos+height)/h))
  const start = Math.max(0, first-b)
  const end = Math.min(n, last+b)
  const top = start*h
  return {start,end,top}
}

export { rowWindow }
