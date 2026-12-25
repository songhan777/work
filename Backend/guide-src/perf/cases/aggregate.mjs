export default {
  id: 'aggregate', n: 480, concurrency: 1,
  async setup(variant) {
    const stores = Array.from({ length: 4 }, (_, store) =>
      Array.from({ length: 30000 }, (_, j) => {
        const cents = 500 + (j * 37 + store * 13) % 50000
        return {
          channel: (j + store) % 3, paid: (j + store) % 5 !== 0, cents,
          refunded: j % 13 === 0 ? cents : j % 7 === 0 ? 200 : 0
        }
      }))
    let input = 0, intermediate = 0
    return {
      run(i) {
        const orders = stores[i % stores.length]
        const totals = Array.from({ length: 3 }, () => ({ paidCount: 0, netCents: 0 }))
        input += orders.length
        if (variant === 'before') {
          const details = orders.filter(o => o.paid)
            .map(o => ({ channel: o.channel, net: o.cents - o.refunded }))
          intermediate += details.length
          for (const line of details) {
            const bucket = totals[line.channel]
            bucket.paidCount++
            bucket.netCents += line.net
          }
        } else {
          for (const o of orders) {
            if (!o.paid) continue
            const bucket = totals[o.channel]
            bucket.paidCount++
            bucket.netCents += o.cents - o.refunded
          }
        }
        return totals
      },
      close() {},
      stats() { return { '输入订单总数': input, '中间明细对象数': intermediate } }
    }
  }
}
