// 前端算法技术手册  01.1  位集多条件过滤
// 用编号表示商品，每 8 个商品占一个字节。对库存、地区两个条件逐字节按位与，找出同时命中的商品。
// 时间 O(a+b+⌈n/8⌉)    空间 O(⌈n/8⌉)
// n 为商品总数，a、b 为两份编号列表的长度。建表需逐项置位并初始化字节。已建索引仅需对齐后的字节逐个取交集。返回位集，展示时另做一次编号解码。
// 以下为界面输入，代码函数接收解析后的参数。
// 商品总数  18    1 至 32，商品编号从 0 开始
// 有库存的编号  0 2 3 5 7 8 13 16 17    空格或逗号分隔，允许留空
// 地区可配送的编号  0 3 6 9 13 15 17    条件独立，编号须小于商品总数

function intersect(n: number, a: number[],
                   b: number[]) {
  function pack(list: number[]) {
    const bits = new Uint8Array(Math.ceil(n / 8))
    for (const id of list) {
      const byte = Math.floor(id / 8)
      bits[byte] |= 1 << (id % 8)
    }
    return bits
  }
  const x = pack(a), y = pack(b)
  for (let j = 0; j < x.length; j++)
    x[j] &= y[j]
  return x
}

export { intersect }
