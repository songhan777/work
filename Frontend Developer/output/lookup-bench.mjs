// 前端算法技术手册 10 · 仅需 Node.js。运行 node lookup-bench.mjs
// 固定输入便于复核，计时会随运行环境和调度状态而变化。
import assert from 'node:assert/strict'
import { hrtime } from 'node:process'

const N = 100_000
const K = 256
const REPEATS = 8_192
const WARM_UP = 5
const SAMPLES = 21
const SEED = 42

// 使用固定的 xorshift32 序列。模拟用，不要求严格的无偏抽样。
let state = SEED
function pick(n) {
  state ^= state << 13
  state ^= state >>> 17
  state ^= state << 5
  return (state >>> 0) % n
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; --i) {
    const j = pick(i + 1)
    const tmp = a[i]
    a[i] = a[j]
    a[j] = tmp
  }
  return a
}

const orders = shuffle(Array.from({ length: N }, (_, i) =>
  ({ id: i + 1, quantity: 1 + i % 5 })))

// 从前半段选互异位置，镜像到后半段，使命中的平均比较次数可手算。
const left = new Set()
while (left.size < K / 2) left.add(pick(N / 2))
const positions = shuffle([...left].flatMap(i => [i, N - 1 - i]))
const hits = positions.map(i => orders[i].id)
const misses = shuffle(hits.map(id => id + N))

function build() {
  const byId = new Map()
  for (const row of orders) byId.set(row.id, row)
  return byId
}

function find(id) {
  return orders.find(row => row.id === id)
}

// 在计时区外逐项核对对象身份。校验和仅用于让计时结果被消费。
function checkInputs() {
  const idx = build()
  assert.equal(idx.size, N)
  assert.equal(new Set(hits).size, K)
  assert.equal(new Set(misses).size, K)
  for (let i = 0; i < K; i++) {
    const expected = orders[positions[i]]
    assert.equal(find(hits[i]), expected)
    assert.equal(idx.get(hits[i]), expected)
    assert.equal(find(misses[i]), undefined)
    assert.equal(idx.get(misses[i]), undefined)
  }
}
checkInputs()

// 同样消费订单数量，未命中计为 -1。循环和读取开销计入查询成本。
function scan(keys) {
  let total = 0
  for (let i = 0; i < keys.length; i++)
    total += find(keys[i])?.quantity ?? -1
  return total
}
function lookup(idx, keys) {
  let total = 0
  for (let r = 0; r < REPEATS; ++r)
    for (let i = 0; i < keys.length; ++i)
      total += idx.get(keys[i])?.quantity ?? -1
  return total
}
const hitTotal = positions.reduce((s, i) => s + orders[i].quantity, 0)
const expected = [hitTotal, -K, hitTotal * REPEATS, -K * REPEATS]

// 构建固定在每轮开头，四项查询轮换起点。每轮为查询共用同一个索引。
function round(index) {
  const start = hrtime.bigint()
  const idx = build()
  const buildNs = Number(hrtime.bigint() - start)
  assert.equal(idx.size, N)
  const tasks = [
    () => scan(hits), () => scan(misses),
    () => lookup(idx, hits), () => lookup(idx, misses)
  ]
  const durations = []
  for (let j = 0; j < tasks.length; ++j) {
    const i = (j + index) % tasks.length
    const fn = tasks[i]
    const t = hrtime.bigint()
    const total = fn()
    durations[i] = Number(hrtime.bigint() - t)
    assert.equal(total, expected[i])
  }
  return [buildNs, ...durations]
}

for (let i = 0; i < WARM_UP; i++) round(i)
const samples = Array.from({ length: SAMPLES }, (_, i) => round(i))

// 分位使用 nearest rank。保留未舍入纳秒值计算静态数据的收支平衡点。
const divisors = [1, K, K, K * REPEATS, K * REPEATS]
function quantile(col, p) {
  const sorted = samples.map(row => row[col]).sort((a, b) => a - b)
  return sorted[Math.ceil(p * sorted.length) - 1] / divisors[col]
}
const labels = ['建表', 'find 命中', 'find 缺失', 'get 命中', 'get 缺失']
const medians = labels.map((_, i) => quantile(i, 0.5))
console.log('Node', process.version, {
  N, K, SEED, WARM_UP, SAMPLES, REPEATS, hitTotal
})
console.log('逐项等价性及各轮校验和通过。每行依次为中位数与 p95。')
for (const [i, label] of labels.entries()) {
  const unit = i === 0 ? 'ms/次' : 'ns/次'
  const scale = i === 0 ? 1e6 : 1
  console.log(label, unit, (medians[i] / scale).toFixed(4),
              (quantile(i, .95) / scale).toFixed(4))
}
const [B, Sh, Sm, Qh, Qm] = medians
for (const p of [1, 0, 0.5]) {
  const savings = p * (Sh - Qh) + (1 - p) * (Sm - Qm)
  console.log('命中比例', p, '平均节约 ns', savings,
              '平衡点', savings > 0 ? B / savings : Infinity,
              '首次预计净节约的查询次数',
              savings > 0 ? Math.floor(B / savings) + 1 : Infinity)
}
console.log('原始纳秒值 · 建表、find 命中、find 缺失、get 命中、get 缺失')
for (const row of samples) console.log(row.join(' '))
