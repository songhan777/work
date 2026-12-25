export default {
  id: 'topk', n: 160, concurrency: 1,
  async setup(variant) {
    const k = 20
    const days = Array.from({ length: 8 }, (_, day) => {
      let seed = day + 1
      return Array.from({ length: 15000 }, (_, id) => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return { id, sales: (seed >>> 16) % 1000 }
      })
    })
    // 正值表示 a 排名更高。销量相同，商品编号较小的排在前面。
    const rank = (a, b) => a.sales - b.sales || b.id - a.id
    const descending = (a, b) => rank(b, a)
    function siftDown(heap, p) {
      while (2 * p + 1 < heap.length) {
        let child = 2 * p + 1
        const right = child + 1
        if (right < heap.length && rank(heap[right], heap[child]) < 0) child = right
        if (rank(heap[p], heap[child]) <= 0) break
        const tmp = heap[p]
        heap[p] = heap[child]
        heap[child] = tmp
        p = child
      }
    }
    let input = 0, sorted = 0, peak = 0
    return {
      run(i) {
        const rows = days[i % days.length]
        input += rows.length
        const candidates = rows.slice(0, variant === 'before' ? rows.length : k)
        if (variant === 'after') {
          // 堆顶是入围者中排名最低的商品。新商品超过它才需要调整堆。
          for (let p = Math.floor(candidates.length / 2) - 1; p >= 0; p--) siftDown(candidates, p)
          for (let j = k; j < rows.length; j++) {
            if (rank(rows[j], candidates[0]) > 0) {
              candidates[0] = rows[j]
              siftDown(candidates, 0)
            }
          }
        }
        peak = Math.max(peak, candidates.length)
        sorted += candidates.length
        return candidates.sort(descending).slice(0, k)
      },
      close() {},
      stats() {
        return { '参评商品总数': input, '交给 sort 的总项数': sorted, '单次候选数组最大长度': peak }
      }
    }
  }
}
