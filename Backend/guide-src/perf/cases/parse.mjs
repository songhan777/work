export default {
  id: 'parse', n: 1000, concurrency: 1,
  async setup(variant) {
    const snapshots = [1, 2].map(version => JSON.stringify({
      version,
      zones: Array.from({ length: 32 }, (_, zone) => ({
        freeAt: 5000 + 100 * zone, base: 500 + 50 * version, extraPerKg: 50 + zone
      }))
    }))
    const batches = Array.from({ length: 20 }, (_, i) =>
      Array.from({ length: 96 }, (_, j) => ({
        zone: j % 32, grams: 250 + (i * 491 + j * 101) % 4000,
        cents: 5000 + 100 * (j % 32) + Math.floor(j / 32) - 1
      })))
    function shipping(order, rules) {
      const zone = rules.zones[order.zone]
      if (order.cents >= zone.freeAt) return 0
      const extraKg = Math.max(0, Math.ceil(order.grams / 1000) - 1)
      return zone.base + zone.extraPerKg * extraKg
    }
    let input = 0, parses = 0
    return {
      run(i) {
        const raw = snapshots[i % snapshots.length]
        const orders = batches[i % batches.length]
        input += orders.length
        if (variant === 'before') {
          parses += orders.length
          return orders.map(order => shipping(order, JSON.parse(raw)))
        }
        // 只在这批请求内复用，下一批可能采用新版本。
        parses++
        const rules = JSON.parse(raw)
        return orders.map(order => shipping(order, rules))
      },
      close() {},
      stats() { return { '试算订单总数': input, '运费表解析次数': parses } }
    }
  }
}
