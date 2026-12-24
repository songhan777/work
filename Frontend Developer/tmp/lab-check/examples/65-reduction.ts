// 前端算法技术手册  07.3  GPU 分组直方图归约
// 按工作组统计像素的局部桶，再按列合并。最后一组可能只有部分线程拥有输入。
// 时间 O(n + GB)    空间 O(GB)
// n 个像素，G 组，B 个桶。局部计数需要 n 次累加，清零与合并各处理 GB 个位置。这是总工作量。GPU 同组冲突需原子操作或其他归约，跨组汇总需等待局部结果。
// 以下为界面输入，代码函数接收解析后的参数。
// 像素所属桶  2 1 2 0 1 2 1 3 3 2 1    0 到桶数减一，最多 20 项
// 工作组大小  4    1–10，最多 8 组
// 桶数  4    2–6

function histogram(xs: number[], w: number,
                   bins: number) {
  const groups = Math.ceil(xs.length / w)
  const local = Array.from({ length: groups },
    () => new Array<number>(bins).fill(0))
  for (let i = 0; i < xs.length; i++) {
    const g = Math.floor(i / w)
    local[g][xs[i]]++
  }
  const sum = new Array<number>(bins).fill(0)
  for (let b = 0; b < bins; b++)
    for (const counts of local)
      sum[b] += counts[b]
  return sum
}

export { histogram }
