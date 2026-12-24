// 前端算法技术手册  02.3  调度器双最小堆
// 延迟任务在可执行时刻转入就绪堆。每次取出绝对到期时间最早的任务，同一时刻按输入顺序打破平局。
// 时间 O(n log n)    空间 O(n)
// n 个任务各进出两个二叉堆一次，单次堆操作 O(log n)。这里从已知任务表离线模拟，每次执行一个不可中断的工作单元，省略 React 的让步、取消与回调续接。到期只影响优先级。
// 以下为界面输入，代码函数接收解析后的参数。
// 任务列表  0:10:1 1:4:2 1:9:1 0:8:3 8:12:1    可执行时刻:到期时刻:耗时，单位 ms。最多 7 个任务，时刻 0 至 99，耗时 1 至 20

function schedule(jobs: number[][]) {
  function heap(by: number) {
    const a: number[] = []
    function less(i: number, j: number) {
      return (jobs[i][by] - jobs[j][by] || i-j) < 0
    }
    function push(i: number) {
      let k = a.push(i) - 1
      while (k > 0) {
        const p = Math.floor((k-1)/2)
        if (!less(i, a[p])) break
        a[k] = a[p]
        k = p
      }
      a[k] = i
    }
    function pop() {
      const top = a[0], last = a.pop()!
      if (a.length) {
        let k = 0
        while (2*k+1 < a.length) {
          let j = 2*k+1
          if (j+1 < a.length && less(a[j+1], a[j]))
            j++
          if (!less(a[j], last)) break
          a[k] = a[j]
          k = j
        }
        a[k] = last
      }
      return top
    }
    return { a, push, pop }
  }
  const timer = heap(0), ready = heap(1)
  jobs.forEach((_, i) => timer.push(i))
  const order: number[] = []
  let t = 0
  while (timer.a.length || ready.a.length) {
    if (!ready.a.length)
      t = Math.max(t, jobs[timer.a[0]][0])
    while (timer.a.length &&
           jobs[timer.a[0]][0] <= t) {
      ready.push(timer.pop())
    }
    const i = ready.pop()
    order.push(i)
    t += jobs[i][2]
  }
  return order
}

export { schedule }
