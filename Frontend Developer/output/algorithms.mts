// 前端算法技术手册   |   离线练习   |   Node.js 24.24.0
// 运行 node algorithms.mts。预期有各组通过提示和总结果。

// 01、02  基础算法和节点重排

export function lowerBound(a: readonly number[], x: number) {
  let lo = 0, hi = a.length
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2)
    if (a[mid] < x) lo = mid + 1
    else hi = mid
  }
  return lo
}

const byName = new Intl.Collator('zh-CN', { numeric: true })
type Item = { id: number, score: number, name: string }
const ranked = (rows: Item[]) => [...rows].sort((a, b) =>
  b.score - a.score ||
  byName.compare(a.name, b.name) ||
  a.id - b.id
)

export function largest(values: Iterable<number>, k: number) {
  if (!Number.isInteger(k) || k < 0) throw RangeError('k')
  const h: number[] = []
  if (!k) return h
  for (const v of values) {
    if (h.length < k) {
      let i = h.push(v) - 1
      while (i > 0) {
        const p = Math.floor((i - 1) / 2)
        if (h[p] <= v) break
        h[i] = h[p]
        i = p
      }
      h[i] = v
    } else if (v > h[0]) {
      let i = 0
      while (2 * i + 1 < k) {
        let c = 2 * i + 1
        if (c + 1 < k && h[c + 1] < h[c]) c++
        if (h[c] >= v) break
        h[i] = h[c]
        i = c
      }
      h[i] = v
    }
  }
  return h.sort((a, b) => b - a)
}

export function peaks(a: number[], w: number) {
  if (!Number.isInteger(w) || w < 1) throw RangeError('w')
  if (w > a.length) return []
  const q = new Array<number>(w), out: number[] = []
  let l = 0, r = 0
  for (let i = 0; i < a.length; i++) {
    while (l < r && q[l % w] <= i - w) l++
    while (l < r && a[q[(r - 1) % w]] <= a[i]) r--
    q[r++ % w] = i
    if (i >= w - 1) out.push(a[q[l % w]])
  }
  return out
}

export function findChunks(chunks: Iterable<string>, p: string) {
  if (!p.length) return 0
  const pi = new Array<number>(p.length).fill(0)
  for (let i = 1, j = 0; i < p.length; i++) {
    while (j && p[i] !== p[j]) j = pi[j - 1]
    if (p[i] === p[j]) j++
    pi[i] = j
  }
  let seen = 0, j = 0
  for (const s of chunks) {
    for (let i = 0; i < s.length; i++) {
      while (j && s[i] !== p[j]) j = pi[j - 1]
      if (s[i] === p[j]) j++
      seen++
      if (j === p.length) return seen - j
    }
  }
  return -1
}

function stablePositions(a: readonly number[]): number[] {
  const tail: number[] = []
  const prev = new Int32Array(a.length).fill(-1)
  for (let i = 0; i < a.length; i++) {
    if (a[i] === 0) continue
    let lo = 0, hi = tail.length
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2)
      if (a[tail[mid]] < a[i]) lo = mid + 1
      else hi = mid
    }
    if (lo > 0) prev[i] = tail[lo - 1]
    tail[lo] = i
  }
  const result: number[] = []
  let i = tail[tail.length - 1] ?? -1
  while (i >= 0) {
    result.push(i)
    i = prev[i]
  }
  return result.reverse()
}

// 自检只核对结果和异常。浏览器里的耗时、绘制与交互延迟需要另外测量。
{
  let checks = 0
  function check(
    name: string, input: unknown, expected: unknown, run: () => unknown
  ) {
    let got: unknown
    try {
      got = run()
    } catch (error) {
      if (expected === "RangeError" && error instanceof RangeError) {
        checks++
        return
      }
      throw new Error(
        name + " 意外抛错，输入 " + JSON.stringify(input),
        { cause: error }
      )
    }
    if (expected === "RangeError" ||
        JSON.stringify(got) !== JSON.stringify(expected)) {
      throw new Error(
        name + " 失败，输入 " + JSON.stringify(input) +
        "，预期 " + JSON.stringify(expected) +
        "，实际 " + JSON.stringify(got)
      )
    }
    checks++
  }

  // 先对照正文的手算结果，再检查空输入、重复值和无效参数。
  const sorted = [10, 20, 20, 40]
  for (const [x, position] of [[5, 0], [20, 1], [25, 3], [50, 4]]) {
    check("lowerBound", [sorted, x], position, () => lowerBound(sorted, x))
  }
  check("lowerBound", [[], 0], 0, () => lowerBound([], 0))

  const scores = [5, 2, 7, 1, 6]
  check("largest", [scores, 3], [7, 6, 5], () => largest(scores, 3))
  check("largest", [scores, 0], [], () => largest(scores, 0))
  check("largest", [[], 4], [], () => largest([], 4))
  const debt = [-4, -1, -1]
  check("largest", [debt, 5], [-1, -1, -4], () => largest(debt, 5))
  for (const k of [-1, 1.5]) {
    check("largest", [scores, k], "RangeError", () => largest(scores, k))
  }

  const samples = [3, 1, 2, 5, 4]
  check("peaks", [samples, 3], [3, 5, 5], () => peaks(samples, 3))
  check("peaks", [samples, 1], samples, () => peaks([...samples], 1))
  check("peaks", [samples, 5], [5], () => peaks(samples, 5))
  check("peaks", [samples, 6], [], () => peaks(samples, 6))
  check("peaks", [[], 1], [], () => peaks([], 1))
  for (const w of [-1, 0, 1.5]) {
    check("peaks", [samples, w], "RangeError", () => peaks(samples, w))
  }

  // 代理对可跨块。返回值与 String.indexOf 一致，单位是 UTF-16 码元。
  const texts: [string[], string, number][] = [
    [["xxaba", "b!"], "abab", 2],
    [["aaaa", "", "ab"], "aaab", 2],
    [["ab", "a"], "abab", -1],
    [[], "", 0],
    [[], "a", -1],
    [["前\uD83C", "\uDF31端"], "🌱端", 1],
    [["🌱前", "端"], "前端", 2]
  ]
  for (const [chunks, p, pos] of texts) {
    check("findChunks", [chunks, p], pos, () => findChunks(chunks, p))
  }
  const order = [4, 1, 2, 3]
  check("stablePositions", order, [1, 2, 3], () => stablePositions(order))
  check("stablePositions", [0, 0], [], () => stablePositions([0, 0]))
  console.log("手算与边界用例通过，共 " + checks + " 组")

  // 固定种子的线性同余生成器，便于重现同一组小规模输入。
  let seed = 20261224
  function pick(limit: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 2 ** 32) * limit)
  }
  const alphabet = ["a", "a", "b", "中", "🌱"]
  function word(n: number) {
    return Array.from({ length: n }, () => alphabet[pick(alphabet.length)])
      .join("")
  }
  const beforeRandom = checks
  for (let round = 0; round < 1024; round++) {
    const a = Array.from({ length: pick(65) }, () => pick(19) - 9)
    const b = [...a].sort((x, y) => x - y)
    const x = pick(25) - 12
    const first = b.findIndex(v => v >= x)
    check("lowerBound", [b, x], first < 0 ? b.length : first,
      () => lowerBound(b, x))

    const k = pick(a.length + 4)
    const top = [...a].sort((u, v) => v - u).slice(0, k)
    check("largest", [a, k], top, () => largest(a.values(), k))

    const w = 1 + pick(a.length + 2)
    const maxima: number[] = []
    for (let i = 0; i + w <= a.length; i++) {
      maxima.push(Math.max(...a.slice(i, i + w)))
    }
    check("peaks", [a, w], maxima, () => peaks([...a], w))

    const text = word(pick(56))
    const start = pick(text.length + 1)
    const p = round % 2 ? word(pick(10)) : text.slice(start, start + 1 + pick(12))
    const chunks: string[] = []
    for (let i = 0; i < text.length;) {
      if (pick(4) === 0) chunks.push("")
      const end = i + 1 + pick(6)
      chunks.push(text.slice(i, end))
      i = end
    }
    check("findChunks", [chunks, p], text.indexOf(p),
      () => findChunks(chunks.values(), p))
  }
  console.log("固定种子对照通过，共 " + (checks - beforeRandom) + " 组")

  // LIS 可有多个正确答案。用 O(n²) 动态规划核对长度，再检查位置和值。
  // 零代表尚未挂载的新节点，不得计入子序列。
  function visit(a: number[]) {
    const dp: number[] = []
    for (let i = 0; i < a.length; i++) {
      dp[i] = a[i] === 0 ? 0 : 1
      for (let j = 0; j < i; j++) {
        if (a[j] > 0 && a[j] < a[i]) dp[i] = Math.max(dp[i], dp[j] + 1)
      }
    }
    const length = Math.max(0, ...dp)
    check("stablePositions", a, { length, valid: true }, () => {
      const ids = stablePositions([...a])
      let prev = -1
      for (const i of ids) {
        if (!Number.isInteger(i) || i <= prev || i >= a.length ||
            a[i] === 0 || (prev >= 0 && a[prev] >= a[i])) {
          return { length: ids.length, valid: false, ids }
        }
        prev = i
      }
      if (ids.length !== length) return { length: ids.length, ids }
      return { length: ids.length, valid: true }
    })
    if (a.length < 7) {
      for (let v = 0; v <= 4; v++) visit([...a, v])
    }
  }
  const beforeLIS = checks
  visit([])
  console.log("LIS 穷举通过，共 " + (checks - beforeLIS) + " 组")
  console.log("五个函数自检全部通过，合计 " + checks + " 组")
}


// 03  缓存与请求共享

function makeLru(capacity: number) {
  if (!Number.isSafeInteger(capacity) || capacity < 1)
    throw new RangeError('capacity')
  const data = new Map<string, string>()
  function put(k: string, v: string) {
    data.delete(k)
    data.set(k, v)
    if (data.size > capacity) {
      const first = data.keys().next()
      if (!first.done) data.delete(first.value)
    }
  }
  function get(k: string) {
    const v = data.get(k)
    if (v !== undefined) put(k, v)
    return v
  }
  return { get, put }
}

function singleFlight<T>() {
  const pending = new Map<string, Promise<T>>()
  return (key: string, start: () => Promise<T>) => {
    const hit = pending.get(key)
    if (hit) return hit
    // 延后启动，先登记，且把同步异常转换成拒绝
    const job = Promise.resolve().then(start).finally(() => {
      pending.delete(key)
    })
    pending.set(key, job)
    return job
  }
}

{
  function checkNet(ok: boolean, detail: string) {
    if (!ok) throw new Error('03 自检失败 · ' + detail)
  }

  const cache = makeLru(2)
  cache.put('A', '')
  cache.put('B', '乙')
  checkNet(cache.get('A') === '', '空字符串也是有效命中')
  cache.put('C', '丙')
  checkNet(cache.get('B') === undefined, '访问 A 后应淘汰 B')
  checkNet(cache.get('A') === '', 'A 应继续保留')
  cache.put('C', '更新')
  cache.put('D', '丁')
  checkNet(cache.get('A') === undefined, '更新 C 后应淘汰 A')
  checkNet(cache.get('C') === '更新', '同键更新应保留新值')

  const once = singleFlight<number>()
  let starts = 0
  const start = async () => ++starts
  const a = once('甲', start)
  const b = once('甲', start)
  const c = once('乙', start)
  checkNet(a === b && a !== c, '仅同键共享在途任务')
  const values = await Promise.all([a, b, c])
  checkNet(starts === 2 && values.join() === '1,1,2', '去重执行次数')
  checkNet((await once('甲', start)) === 3, '完成后应释放键')

  const fault = new Error('模拟启动异常')
  const bad = once('甲', () => { throw fault })
  const follower = once('甲', start)
  const results = await Promise.allSettled([bad, follower])
  checkNet(results.every(r => r.status === 'rejected' &&
    r.reason === fault), '所有等待者应收到同一次失败')
  checkNet((await once('甲', start)) === 4, '失败后可以重试')
  console.log('03 通过 · LRU 淘汰、同键去重、成功与失败后的清理')
}


// 04  列表、索引、编辑距离和树

export function rowWindow(n: number, h: number, y: number,
                          height: number, b: number) {
  if (!(h > 0)) throw RangeError('row height')
  if (!n || height <= 0) return { start: 0, end: 0, top: 0 }
  const pos = Math.max(0, Math.min(y, n * h - height))
  const start = Math.max(0, Math.floor(pos / h) - b)
  const end = Math.min(n, Math.ceil((pos + height) / h) + b)
  return { start, end, top: start * h }
}

export class Heights {
  bit: Float64Array
  constructor(a: number[]) {
    if (a.length >= 2 ** 30) throw RangeError('length')
    this.bit = new Float64Array(a.length + 1)
    a.forEach((h, i) => this.add(i, h))
  }
  // i 必须有效，更新后的真实行高保持正数
  add(i: number, delta: number) {
    if (!Number.isInteger(i) || i < 0 || i >= this.bit.length - 1)
      throw RangeError('index')
    for (let j = i + 1; j < this.bit.length; j += j & -j)
      this.bit[j] += delta
  }
  prefix(count: number) {
    if (!Number.isInteger(count) || count < 0 ||
        count >= this.bit.length) throw RangeError('count')
    let s = 0
    for (let i = count; i > 0; i -= i & -i) s += this.bit[i]
    return s
  }
  // y >= 0。到底后返回 n，调用方判断空区间
  locate(y: number) {
    let i = 0, step = 1
    while (step * 2 < this.bit.length) step *= 2
    for (; step > 0; step = Math.floor(step / 2)) {
      const j = i + step
      if (j < this.bit.length && this.bit[j] <= y) {
        i = j
        y -= this.bit[j]
      }
    }
    return i
  }
}

const segmenter = new Intl.Segmenter('zh', { granularity: 'word' })
function terms(s: string) {
  const text = s.normalize('NFKC').toLowerCase()
  return [...new Set([...segmenter.segment(text)]
    .filter(t => t.isWordLike).map(t => t.segment))]
}
function invert(names: string[]) {
  const index = new Map<string, number[]>()
  names.forEach((name, id) => {
    for (const word of terms(name)) {
      if (!index.has(word)) index.set(word, [])
      index.get(word)!.push(id)
    }
  })
  return index
}

export function editDistance(x: string, y: string) {
  const a = Array.from(x), b = Array.from(y)
  const d = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let diag = d[0]
    d[0] = i
    for (let j = 1; j <= b.length; j++) {
      const old = d[j]
      const cost = Number(a[i - 1] !== b[j - 1])
      d[j] = Math.min(old + 1, d[j - 1] + 1, diag + cost)
      diag = old
    }
  }
  return d[b.length]
}

export function visibleTree(roots: string[],
    children: Map<string, string[]>, open: Set<string>) {
  const stack = roots.map(id => ({ id, depth: 0 })).reverse()
  const rows: { id: string, depth: number }[] = []
  while (stack.length) {
    const row = stack.pop()!
    rows.push(row)
    if (!open.has(row.id)) continue
    const list = children.get(row.id) ?? []
    for (let i = list.length - 1; i >= 0; i--)
      stack.push({ id: list[i], depth: row.depth + 1 })
  }
  return rows
}

// 第 04 章。只用公开输入输出做对照，不依赖 DOM 和第三方库。
{
  let total = 0
  function check(
    name: string, input: unknown, expected: unknown, run: () => unknown
  ) {
    let got: unknown
    try {
      got = run()
    } catch (error) {
      if (expected === "RangeError" && error instanceof RangeError) {
        total++
        return
      }
      throw new Error(name + " 意外抛错，输入 " + JSON.stringify(input),
        { cause: error })
    }
    if (expected === "RangeError" ||
        JSON.stringify(expected) !== JSON.stringify(got)) {
      throw new Error(
        name + " 失败，输入 " + JSON.stringify(input) +
        "，预期 " + JSON.stringify(expected) +
        "，实际 " + JSON.stringify(got)
      )
    }
    total++
  }
  let last = 0
  function report(topic: string) {
    console.log(topic + "通过，共 " + (total - last) + " 组")
    last = total
  }
  let seed = 20260404
  function pick(n: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 2 ** 32) * n)
  }

  // 固定行高。用逐行求交集的慢方法，核对常数时间的窗口公式。
  type WindowArgs = [number, number, number, number, number]
  const cases: [WindowArgs, [number, number, number] | "RangeError"][] = [
    [[10, 40, 85, 100, 1], [1, 6, 40]],
    [[100000, 40, 200, 800, 5], [0, 30, 0]],
    [[1000000, 40, 40000000, 80, 0], [999998, 1000000, 39999920]],
    [[6, 40, -1, 40, 0], [0, 1, 0]],
    [[6, 40, 40, 40, 0], [1, 2, 40]],
    [[2, 40, 40, 180, 0], [0, 2, 0]],
    [[0, 40, 0, 100, 2], [0, 0, 0]],
    [[4, 40, 9, 0, 3], [0, 0, 0]],
    [[4, 0, 0, 50, 1], "RangeError"]
  ]
  for (const [args, v] of cases) {
    const expected = v === "RangeError" ? v : {
      start: v[0], end: v[1], top: v[2]
    }
    check("rowWindow", args, expected, () => rowWindow(...args))
  }
  for (let round = 0; round < 1024; round++) {
    // 以四分之一像素为单位，排除浮点表示本身的舍入差异。
    const n = 1 + pick(50), h = (1 + pick(160)) / 4
    const y = pick(n * h * 4 + 100) / 4 - 10
    const height = (1 + pick(500)) / 4, b = pick(8)
    const pos = Math.max(0, Math.min(y, n * h - height))
    const ids: number[] = []
    for (let i = 0; i < n; i++) {
      if (i * h < pos + height && (i + 1) * h > pos) ids.push(i)
    }
    const start = Math.max(0, ids[0] - b)
    const end = Math.min(n, ids[ids.length - 1] + 1 + b)
    const args: WindowArgs = [n, h, y, height, b]
    check("rowWindow", args, { start, end, top: start * h },
      () => rowWindow(...args))
  }
  report("固定行高窗口")

  // 树状数组。prefix 仅接收 0 到 n 的整数，更新后每行仍为正高。
  const example = new Heights([20, 35, 25, 40])
  check("Heights.prefix", [20, 35, 25, 40], [0, 20, 55, 80, 120],
    () => [0, 1, 2, 3, 4].map(i => example.prefix(i)))
  const offsets = [0, 19, 20, 54, 55, 80, 120, 121]
  check("Heights.locate", offsets, [0, 0, 1, 1, 2, 3, 4, 4],
    () => offsets.map(y => example.locate(y)))
  example.add(0, 6)
  example.add(1, 9)
  check("滚动锚定", [26, 44, 25, 40], [70, 2],
    () => [example.prefix(2), example.locate(70)])
  for (const i of [-1, 0.5, 4]) {
    check("Heights.add", [i, 1], "RangeError", () => example.add(i, 1))
  }
  const empty = new Heights([])
  check("空高度表", [], [0, 0], () => [empty.prefix(0), empty.locate(0)])
  for (let round = 0; round < 128; round++) {
    const a = Array.from({ length: 1 + pick(32) }, () => 1 + pick(40))
    const initial = [...a], changes: number[][] = []
    const tree = new Heights([...a])
    for (let step = 0; step < 8; step++) {
      const i = pick(a.length), delta = 1 + pick(40) - a[i]
      const input = { initial, changes }
      changes.push([i, delta])
      a[i] += delta
      const prefix = [0]
      for (const h of a) prefix.push(prefix[prefix.length - 1] + h)
      check("Heights.add / prefix", input, prefix, () => {
        tree.add(i, delta)
        return prefix.map((_, j) => tree.prefix(j))
      })
      // 一组中检查每个边界和前一行的最后半个像素，外加越过总高。
      const ys = [0], expected = [0]
      for (let j = 1; j < prefix.length; j++) {
        ys.push(prefix[j] - 0.5, prefix[j])
        expected.push(j - 1, j)
      }
      ys.push(prefix[a.length] + 1)
      expected.push(a.length)
      check("Heights.locate", { ...input, ys }, expected,
        () => ys.map(y => tree.locate(y)))
    }
  }
  report("变高行与滚动锚定")

  // 词边界用空格显式隔开，不要求所有 ICU 版本采用同一中文词典。
  const sample = "ＡＰＩ api API，广 广 １２ 12"
  check("terms", sample, ["api", "广", "12"], () => terms(sample))
  check("terms", "，。！", [], () => terms("，。！"))
  check("invert", [], [], () => [...invert([])])
  const names = ["ＡＰＩ API", "", "api CAT", "CAT"]
  check("invert", names, [["api", [0, 2]], ["cat", [2, 3]]],
    () => [...invert(names)])
  const words = [
    ["ＡＰＩ", "api"], ["Api", "api"], ["广", "广"],
    ["ＣＡＴ", "cat"], ["12", "12"], ["１２", "12"]
  ]
  for (let round = 0; round < 256; round++) {
    const docs = Array.from({ length: pick(14) }, () =>
      Array.from({ length: pick(8) }, () => words[pick(words.length)]))
    const raw = docs.map(doc => doc.map(pair => pair[0]).join(" "))
    const keys = [...new Set(docs.flat().map(pair => pair[1]))]
    // 朴素反查每个词出现在哪些文档，重复词每篇只计一次。
    const oracle = keys.map(key => [key, docs.flatMap((doc, id) =>
      doc.some(pair => pair[1] === key) ? [id] : [])])
    check("terms + invert", raw, oracle, () => [...invert(raw)])
  }
  report("分词规范化与倒排索引")

  // 码点级编辑距离。对短串穷举，从开头递归尝试删除、插入、替换。
  const pairs: [string, string, number][] = [
    ["上诲", "上海", 1], ["kitten", "sitting", 3],
    ["", "🌱", 1], ["ab", "ba", 2], ["e\u0301", "é", 2]
  ]
  for (const [x, y, d] of pairs) {
    check("editDistance", [x, y], d, () => editDistance(x, y))
  }
  function brute(x: string[], y: string[], i = 0, j = 0): number {
    if (i === x.length) return y.length - j
    if (j === y.length) return x.length - i
    if (x[i] === y[j]) return brute(x, y, i + 1, j + 1)
    return 1 + Math.min(
      brute(x, y, i + 1, j),
      brute(x, y, i, j + 1),
      brute(x, y, i + 1, j + 1)
    )
  }
  const strings: string[] = []
  function enumerate(prefix: string, left: number) {
    strings.push(prefix)
    if (left === 0) return
    for (const c of ["中", "A", "🌱"]) enumerate(prefix + c, left - 1)
  }
  enumerate("", 4)
  for (const x of strings) {
    for (const y of strings) {
      check("editDistance", [x, y], brute([...x], [...y]),
        () => editDistance(x, y))
    }
  }
  report("编辑距离")

  // 仅生成经过校验的有序森林，折叠祖先应隐藏所有后代。
  const kids = new Map([["A", ["B", "C"]], ["B", ["D", "E"]]])
  check("visibleTree", "空树", [],
    () => visibleTree([], new Map(), new Set()))
  check("visibleTree", "只展开 B", [{ id: "A", depth: 0 }],
    () => visibleTree(["A"], kids, new Set(["B"])))
  check("visibleTree", "展开 A、B，另有根 F", [
    { id: "A", depth: 0 }, { id: "B", depth: 1 },
    { id: "D", depth: 2 }, { id: "E", depth: 2 },
    { id: "C", depth: 1 }, { id: "F", depth: 0 }
  ], () => visibleTree(["A", "F"], kids, new Set(["A", "B"])))
  for (let round = 0; round < 512; round++) {
    const roots: string[] = [], children = new Map<string, string[]>()
    const open = new Set<string>(), n = pick(48)
    for (let i = 0; i < n; i++) {
      const id = String(i), parent = pick(i + 1)
      if (parent === i) roots.push(id)
      else children.get(String(parent))!.push(id)
      children.set(id, [])
      if (pick(3) !== 0) open.add(id)
    }
    const expected: { id: string, depth: number }[] = []
    function walk(ids: string[], depth: number) {
      for (const id of ids) {
        expected.push({ id, depth })
        if (open.has(id)) walk(children.get(id)!, depth + 1)
      }
    }
    walk(roots, 0)
    check("visibleTree", { roots, children: [...children], open: [...open] },
      expected, () => visibleTree(roots, children, open))
  }
  const depth = 12000
  const chain = new Map<string, string[]>()
  for (let i = 0; i < depth - 1; i++) chain.set(String(i), [String(i + 1)])
  check("visibleTree", { chainLength: depth }, [depth, -1], () => {
    const rows = visibleTree(["0"], chain, new Set(chain.keys()))
    return [rows.length, rows.findIndex((r, i) =>
      r.id !== String(i) || r.depth !== i)]
  })
  report("可见树与万层链")
  console.log("第 04 章自检全部通过，合计 " + total + " 组")
}


// 05  几何、采样与动画

function snapAxis(raw: number, guides: readonly number[],
                  zoom: number, held?: number) {
  if (!(zoom > 0)) throw new RangeError("zoom")
  if (held !== undefined && guides.includes(held) &&
      Math.abs(raw - held) * zoom <= 10) return held
  let best: number | undefined
  let min = 6
  for (const g of guides) {
    const d = Math.abs(raw - g) * zoom
    if (d < min || (d === min && (best === undefined || g < best))) {
      best = g
      min = d
    }
  }
  return best // undefined 表示直接使用 raw
}

type Bounds = {
  minX: number, minY: number, maxX: number, maxY: number
}
function overlaps(a: Bounds, b: Bounds) {
  return a.minX < b.maxX && b.minX < a.maxX &&
         a.minY < b.maxY && b.minY < a.maxY
}

function visibleBox(w: number, h: number, z: number,
                    tx: number, ty: number, pad = 64): Bounds {
  return {
    minX: (0 - pad - tx) / z, minY: (0 - pad - ty) / z,
    maxX: (w + pad - tx) / z, maxY: (h + pad - ty) / z
  }
}

// 一维对称核 [1, 2, 1] / 4，在边缘复制最近样本
function blurLine(row: Float32Array) {
  return row.map((v, i) =>
    ((row[i - 1] ?? v) + 2 * v + (row[i + 1] ?? v)) / 4)
}

function springStep(x: number, v: number, goal: number) {
  const dt = 1 / 120 // 秒
  const a = 144 * (goal - x) - 24 * v
  const nextV = v + a * dt
  return { x: x + nextV * dt, v: nextV }
}

type Sample = readonly [time: number, value: number]
function envelope(data: readonly Sample[], start: number,
                  end: number, cols: number): Sample[] {
  if (end <= start || !Number.isInteger(cols) || cols < 1)
    throw new RangeError("window")
  const out: Sample[] = []
  let col = -1, low = -1, high = -1
  function flush() {
    if (low < 0) return
    out.push(data[Math.min(low, high)]!)
    if (low !== high) out.push(data[Math.max(low, high)]!)
  }
  for (const [i, [t, y]] of data.entries()) {
    if (t < start) continue
    if (t >= end) break
    const x = Math.floor((t - start) * cols / (end - start))
    const next = Math.min(cols - 1, x)
    if (next !== col) {
      flush()
      col = next
      low = high = i
    } else {
      if (y < data[low]![1]) low = i
      if (y > data[high]![1]) high = i
    }
  }
  flush()
  return out
}

{
  // 将本段接在第 05 章的六段 TypeScript 代码之后运行。
  let passed = 0
  function checkGeometry(ok: boolean, label: string) {
    if (!ok) throw new Error("几何与可视化验证失败，" + label)
    passed++
  }

  const guides = [100]
  checkGeometry(snapAxis(97, guides, 2) === 100, "进入吸附范围")
  checkGeometry(snapAxis(104, guides, 2, 100) === 100, "保持吸附")
  checkGeometry(snapAxis(106, guides, 2, 100) === undefined,
                "解除吸附后回到原始坐标")
  checkGeometry(snapAxis(97, [100, 94], 2) === 94, "等距取较小值")
  checkGeometry(snapAxis(0, [], 2, 0) === undefined, "移除参考线")
  checkGeometry(snapAxis(3, [0], 2) === 0, "零坐标也能吸附")

  const view = visibleBox(800, 600, 2, -200, 0, 0)
  checkGeometry(view.minX === 100 && view.maxX === 500 &&
                view.minY === 0 && view.maxY === 300, "视口逆变换")
  const card = { minX: 500, maxX: 530, minY: 0, maxY: 1 }
  checkGeometry(!overlaps(view, card), "贴边允许")
  checkGeometry(overlaps(view, { ...card, minX: 499 }), "相交拦截")
  checkGeometry(overlaps(visibleBox(800, 600, 2, -200, 0), card),
                "扩展视口覆盖邻近卡片")

  const line = Float32Array.of(0, 1, 0)
  const blurred = blurLine(line)
  checkGeometry(blurred.join(",") === "0.25,0.5,0.25", "卷积脉冲")
  checkGeometry(line[1] === 1, "保留原图")
  checkGeometry(blurLine(Float32Array.of(3))[0] === 3, "单像素边缘")

  let state = { x: 0, v: 0 }
  for (let i = 0; i < 240; i++) {
    state = springStep(state.x, state.v, 200)
  }
  checkGeometry(Math.abs(state.x - 200) < 0.01 &&
                Math.abs(state.v) < 0.01, "弹簧在目标处趋于静止")

  const spike: Sample[] = [[1, 10], [2, 610], [3, 5], [4, -9]]
  const extrema = envelope(spike, 1, 4, 1)
  checkGeometry(extrema.length === 2 && extrema[0] === spike[1] &&
                extrema[1] === spike[2], "先峰后谷且排除右端点")
  checkGeometry(envelope([], 0, 4, 5).length === 0, "空数据")
  const boundary: Sample[] = [[28, 3], [29, 4], [29, 1]]
  checkGeometry(envelope(boundary, 0, 100, 100).length === 3,
                "浮点边界 29 不应落入 28 桶")
  let invalidWindow = false
  try {
    envelope([], 0, 0, 5)
  } catch (err) {
    invalidWindow = err instanceof RangeError
  }
  checkGeometry(invalidWindow, "拒绝零宽窗口")

  // 每个桶重新扫描全量数据，和一次扫描实现比较。
  // 时间戳有重复，最值平局时保留输入中较早出现的样本。
  for (let trial = 1; trial <= 500; trial++) {
    const cols = trial % 25 + 1
    const data: Sample[] = []
    for (let i = 0; i < trial; i++) {
      data.push([Math.floor(i / 2), (i * trial) % 59])
    }
    const actual = envelope(data, 5, 171, cols)
    const expected: Sample[] = []
    for (let c = 0; c < cols; c++) {
      const bucket = data.filter(([t]) => {
        const offset = (t - 5) * cols
        return offset >= 166 * c && offset < 166 * (c + 1)
      })
      if (!bucket.length) continue
      const values = bucket.map(p => p[1])
      const lo = values.indexOf(Math.min(...values))
      const hi = values.indexOf(Math.max(...values))
      expected.push(bucket[Math.min(lo, hi)]!)
      if (hi !== lo) expected.push(bucket[Math.max(lo, hi)]!)
    }
    checkGeometry(actual.length === expected.length &&
      actual.every((p, i) => p === expected[i]),
      "逐桶对照第 " + trial + " 组")
  }
  console.log("几何与可视化自检通过，共 " + passed + " 项")
}


// 06、07  文本位置、依赖图与向量匹配

// 教学子集，仅映射一个纯文本位置经过一次插入
export function afterInsert(pos: number, at: number,
                            text: string, bias: -1 | 1) {
  const move = pos > at || (pos === at && bias === 1)
  return move ? pos + text.length : pos
}

export function plan(changed: string[],
                     next: ReadonlyMap<string, readonly string[]>) {
  const dirty = new Set(changed)
  // JS Set 迭代会继续访问本次遍历中新添加的元素
  for (const a of dirty)
    for (const b of next.get(a) ?? []) dirty.add(b)

  const need = new Map<string, number>()
  for (const a of dirty) need.set(a, 0)
  for (const a of dirty)
    for (const b of next.get(a) ?? []) need.set(b, need.get(b)! + 1)

  const order = [...dirty].filter(a => need.get(a) === 0)
  for (let i = 0; i < order.length; i++) {
    for (const b of next.get(order[i]) ?? []) {
      const left = need.get(b)! - 1
      need.set(b, left)
      if (left === 0) order.push(b)
    }
  }
  const blocked = [...dirty].filter(a => need.get(a)! > 0)
  return { order, blocked }
}

export function nearest(rows: Float32Array, q: Float32Array) {
  const d = q.length
  if (!d || rows.length % d) throw RangeError('shape')
  let id = -1, score = -Infinity
  for (let i = 0; i < rows.length; i += d) {
    let s = 0
    for (let j = 0; j < d; j++) s += rows[i + j] * q[j]
    if (s > score) { id = i / d; score = s }
  }
  return id
}

{
  let count = 0
  function same(result: unknown, expected: unknown) {
    if (JSON.stringify(result) !== JSON.stringify(expected))
      throw Error(JSON.stringify({ result, expected }))
    count++
  }
  same(afterInsert(2, 0, '到', 1), 3)
  same(afterInsert(1, 1, '😀', -1), 1)
  same(afterInsert(1, 1, '😀', 1), 3)
  const dag = new Map([
    ['A1', ['B1','C1']], ['B1',['D1']], ['C1',['D1']], ['D1',['E1']]
  ])
  same(plan(['A1'], dag), {order:['A1','B1','C1','D1','E1'],blocked:[]})
  same(plan(['B1','B1'], dag), {order:['B1','D1','E1'],blocked:[]})
  dag.set('D1', ['E1','B1'])
  same(plan(['A1'], dag), {order:['A1','C1'],blocked:['B1','D1','E1']})
  same(plan([],dag), {order:[],blocked:[]})
  // 四个节点的全部有向图，含自环。以传递闭包作独立参考
  const ids = ['a','b','c','d']
  for (let bits = 0; bits < 65536; bits++) {
    const g = new Map<string,string[]>()
    const paths = ids.map((u, i) => {
      const edges = ids.map((v, j) => !!(bits & (1 << (4 * i + j))))
      g.set(u, ids.filter((_,j) => edges[j]))
      return edges
    })
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++)
          paths[i][j] ||= paths[i][k] && paths[k][j]
    const { order, blocked } = plan(ids,g)
    const expected = ids.filter((_,j) => paths.some((a,i) => a[i] && a[j]))
    same(blocked,expected)
    same([...order,...blocked].sort(),ids)
    for (const v of order)
      for (const w of g.get(v)!)
        if (order.includes(w) && order.indexOf(v) >= order.indexOf(w))
          throw Error('错误次序 ' + JSON.stringify({bits,order,v,w}))
  }
  const v = (...ns: number[]) => Float32Array.from(ns)
  same(nearest(v(1,0,0,1),v(.6,.8)),1)
  same(nearest(v(1,0,1,0),v(1,0)),0)
  same(nearest(v(),v(1,0)),-1)
  same(nearest(v(-1,0,0,-1), v(.6,.8)),0)
  for (const f of [() => new Heights([1]).prefix(0.5),
                   () => nearest(v(1,0,1),v(1,0)),
                   () => nearest(v(1), v())]) {
    let caught = false
    try { f() } catch(e) { caught = e instanceof RangeError }
    same(caught,true)
  }
  console.log('06、07 和边界检查通过，含 65536 张有向图。断言数', count)
}
console.log('全部自检通过。以上只验证功能，不计时。')


