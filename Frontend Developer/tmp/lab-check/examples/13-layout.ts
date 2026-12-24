// 前端算法技术手册  02.1  DOM 批量读写
// 基准列宽度独立时，比较逐项读写与读取一次再写入的操作序列。
// 时间 O(n)    空间 O(1)
// n 为元素数。每次遍历只需一个宽度变量。已知内联宽度，采用 border-box。两条路径在独立副本上比较，操作数不代表浏览器实际布局次数。
// 以下为界面输入，代码函数接收解析后的参数。
// 各条当前宽度  42 60 91 36 72 48    1 至 10 个整数，每项 1 至 200 px
// 基准宽度  60    1 至 200 px

function alignBars(anchor: HTMLElement,
                   bars: HTMLElement[],
                   batch: boolean) {
  if (batch) {
    const w = anchor.offsetWidth + 'px'
    for (const el of bars) {
      if (el.style.width !== w) el.style.width = w
    }
  } else {
    for (const el of bars) {
      const w = anchor.offsetWidth + 'px'
      if (el.style.width !== w) el.style.width = w
    }
  }
}

export { alignBars }
