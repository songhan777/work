export default {
  id: 'lookup', n: 320, concurrency: 1,
  async setup(variant) {
    const catalog = Array.from({ length: 6000 }, (_, i) => ({
      sku: 'SKU-' + (10000 + i), cents: 100 + i * 13
    }))
    const requests = Array.from({ length: 40 }, (_, i) => {
      const keys = Array.from({ length: 238 }, (_, j) =>
        'SKU-' + (10000 + (i * 419 + j * 977) % catalog.length))
      return [...keys, keys[0], 'SKU-missing']
    })
    // 一份商品快照服务多批请求。建索引时拒绝重复键，避免悄悄覆盖价格。
    const index = variant === 'after' ? new Map() : null
    if (index) {
      for (const item of catalog) {
        if (index.has(item.sku)) throw Error('重复 SKU ' + item.sku)
        index.set(item.sku, item.cents)
      }
    }
    let comparisons = 0, lookups = 0
    return {
      run(i) {
        const keys = requests[i % requests.length]
        if (index) {
          lookups += keys.length
          return keys.map(key => index.get(key) ?? null)
        }
        return keys.map(key => {
          let k = 0
          while (k < catalog.length && catalog[k].sku !== key) k++
          comparisons += k < catalog.length ? k + 1 : k
          return catalog[k]?.cents ?? null
        })
      },
      close() {},
      stats() {
        return { '逐行比较次数': comparisons, 'Map 查询次数': lookups, '预建索引项数': index?.size ?? 0 }
      }
    }
  }
}
