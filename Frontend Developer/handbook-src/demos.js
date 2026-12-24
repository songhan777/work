(() => {
  "use strict"
  const title = (n, text) => `
    <div class="fa-head"><span>交互演示 ${n}</span><b>${text}</b></div>`
  const range = (name, label, min, max, value, unit = "") => `
    <label class="fa-slider">
      <span>${label}</span>
      <output data-val="${name}">${value}${unit}</output>
      <input type="range" data-field="${name}" aria-label="${label}"
             min="${min}" max="${max}" value="${value}" step="1">
    </label>`
  const controls = `
    <div class="fa-buttons">
      <button type="button" data-act="reset">重置</button>
      <span class="fa-progress"></span>
      <button type="button" data-act="back">上一步</button>
      <button type="button" data-act="next">下一步</button>
      <button type="button" data-act="end">看结果</button>
    </div>`
  function steps(root, makeFrames, render) {
    let frames, i
    const buttons = act => root.querySelector('[data-act="' + act + '"]')
    function update(index) {
      i = Math.max(0, Math.min(index, frames.length - 1))
      buttons("back").disabled = !i
      buttons("next").disabled = buttons("end").disabled =
        i === frames.length - 1
      root.querySelector(".fa-progress").textContent =
        "进度 " + i + " / " + (frames.length - 1)
      render(frames[i])
    }
    const reset = () => {
      frames = makeFrames()
      update(0)
    }
    buttons("reset").onclick = reset
    buttons("back").onclick = () => update(i - 1)
    buttons("next").onclick = () => update(i + 1)
    buttons("end").onclick = () => update(frames.length - 1)
    root.addEventListener("input", reset)
    reset()
  }

  function binary(root) {
    root.innerHTML = title("01", "找出第一个不小于目标值的位置") + `
      <div class="fa-settings">
        ${range("target", "目标值 x", 0, 50, 20)}
        <label class="fa-switch"><input type="checkbox">试试空数组</label>
      </div>
      <div class="fa-cells"></div>
      <div class="fa-message" role="status" aria-atomic="true"></div>` +
      controls
    function trace() {
      const a = root.querySelector('[type="checkbox"]').checked ?
        [] : [10, 20, 20, 40]
      const x = +root.querySelector('[data-field="target"]').value
      root.querySelector("output").textContent = x
      const frames = []
      let lo = 0, hi = a.length
      while (lo < hi) {
        const mid = lo + Math.floor((hi - lo) / 2)
        frames.push({ a, x, lo, hi, mid })
        if (a[mid] < x) lo = mid + 1
        else hi = mid
      }
      frames.push({ a, x, lo, hi, mid: -1 })
      return frames
    }
    steps(root, trace, ({ a, x, lo, hi, mid }) => {
      const done = mid === -1
      root.querySelector(".fa-cells").innerHTML =
        [...a, "∅"].map((value, j) => {
          const end = j === a.length
          const kind = j === mid ? "mid" : done && j === lo ? "answer" :
            j < lo || j >= hi ? "muted" : "open"
          const label = kind === "answer" ? "返回" : end ? "末尾" :
            j === mid ? "中点" : j < lo ? "小于" :
              j >= hi ? "满足" : "待查"
          return `<div class="fa-cell fa-${kind}">
            <span>i = ${j}</span><strong>${value}</strong><span>${label}</span>
            </div>`
        }).join("")
      let message
      if (done) {
        message = lo === a.length ?
          "没有符合条件的元素，返回数组长度 " + lo + "。" :
          `返回索引 ${lo}，对应的值是 ${a[lo]}。`
      } else {
        message = a[mid] < x ?
          `a[${mid}] = ${a[mid]} < ${x}，下一步令 lo = ${mid + 1}。` :
          `a[${mid}] = ${a[mid]} ≥ ${x}，下一步令 hi = ${mid}。`
      }
      root.querySelector(".fa-message").textContent =
        `查找区间 [${lo}, ${hi})　` + message
    })
  }

  function windowing(root) {
    const n = 12
    root.innerHTML = title("02", "哪些行需要挂载到页面上") + `
      <div class="fa-window">
        <div class="fa-sheets">
          <div class="fa-strip"><div class="fa-sight"></div></div>
          <div class="fa-rows"></div>
        </div>
        <div class="fa-fields">
          ${range("y", "滚动偏移 y", 0, 380, 85, " px")}
          ${range("h", "行高 h", 24, 64, 40, " px")}
          ${range("H", "视口高度 H", 60, 160, 100, " px")}
          ${range("b", "每侧预留 b", 0, 3, 1, " 行")}
          <button type="button" data-act="reset">恢复示例</button>
        </div>
      </div>
      <div class="fa-message" role="status" aria-atomic="true"></div>
      <div class="fa-caption">左侧橙条标出视口范围。按行高等比例缩放，共 12 行，从 0 开始编号。</div>`
    const field = name => root.querySelector('[data-field="' + name + '"]')
    function draw() {
      const h = +field("h").value, height = +field("H").value
      const b = +field("b").value
      field("y").max = n * h - height
      const y = Math.min(+field("y").value, n * h - height)
      field("y").value = y
      for (const name of ["y", "h", "H", "b"]) {
        root.querySelector('[data-val="' + name + '"]').textContent =
          field(name).value + (name === "b" ? " 行" : " px")
      }
      const from = Math.floor(y / h), to = Math.ceil((y + height) / h)
      const start = Math.max(0, from - b), end = Math.min(n, to + b)
      const sight = root.querySelector(".fa-sight")
      sight.style.top = 100 * y / (n * h) + "%"
      sight.style.height = 100 * height / (n * h) + "%"
      root.querySelector(".fa-rows").innerHTML =
        Array.from({ length: n }, (_, i) => {
          const visible = i >= from && i < to
          const mounted = i >= start && i < end
          const state = visible ? "visible" : mounted ? "buffer" : "rest"
          return `<div class="fa-row fa-${state}">
            <b>${i}</b><span>[${i * h}, ${(i + 1) * h})</span>
            <span>${visible ? "可见" : mounted ? "预留" : "未挂载"}</span>
          </div>`
        }).join("")
      root.querySelector(".fa-message").textContent =
        `视口 [${y}, ${y + height}) px，能看到第 ${from} 至 ${to - 1} 号行。` +
        `挂载 [${start}, ${end}) 共 ${end - start} 行，向下平移 ${start * h} px。`
    }
    root.querySelector("button").onclick = () => {
      for (const name of ["h", "H", "b"]) field(name).value = field(name).defaultValue
      field("y").max = 380
      field("y").value = 85
      draw()
    }
    root.addEventListener("input", draw)
    draw()
  }

  function graph(root, id) {
    const nodes = ["A1", "B1", "C1", "D1", "E1"]
    const pos = [[39, 109], [148, 61], [148, 155], [258, 109], [366, 109]]
    const base = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]]
    const routes = [
      "M73 99 L111 69", "M73 119 L111 147",
      "M182 69 L221 99", "M182 147 L221 119",
      "M292 109 H329", "M258 81 V22 Q258 10 246 10 H160 Q148 10 148 22 V31"
    ]
    root.innerHTML = title("03", "按依赖顺序重算单元格") + `
      <label class="fa-switch">
        <input type="checkbox">添加依赖 D1 → B1，形成循环
      </label>
      <div class="fa-map"></div>
      <div class="fa-caption">箭头从先算的单元格指向依赖它的单元格。入度表示还有几项前置计算未完成。</div>
      <div class="fa-message" role="status" aria-atomic="true"></div>` +
      controls
    const list = ns => ns.map(n => nodes[n]).join("、") || "空"
    const doneList = ns => ns.map(n => nodes[n]).join(" → ") || "无"
    function trace() {
      const loop = root.querySelector("input").checked
      const edges = loop ? [...base, [3, 1]] : base
      const degree = nodes.map(() => 0), out = nodes.map(() => [])
      for (const [u, v] of edges) { degree[v]++; out[u].push(v) }
      const q = nodes.map((_, i) => i).filter(i => !degree[i])
      const processed = [], frames = []
      const snapshot = () => frames.push({
        edges, degree: [...degree], q: [...q], done: [...processed],
        cycle: [], blocked: []
      })
      snapshot()
      while (q.length) {
        const u = q.shift()
        processed.push(u)
        for (const v of out[u]) if (--degree[v] === 0) q.push(v)
        snapshot()
      }
      // 对这张五点小图逐点检查是否能沿非空路径返回自身。
      // 大图应在残余子图上一次计算强连通分量。
      const final = frames[frames.length - 1]
      for (let i = 0; i < nodes.length; i++) {
        if (!degree[i]) continue
        const seen = new Set(), stack = [...out[i]]
        while (stack.length) {
          const j = stack.pop()
          if (seen.has(j)) continue
          seen.add(j)
          stack.push(...out[j])
        }
        if (seen.has(i)) final.cycle.push(i)
        else final.blocked.push(i)
      }
      return frames
    }
    steps(root, trace, ({ edges, q, done, degree, cycle, blocked }) => {
      const arrow = (key, color) => `
        <marker id="fa-${id}-${key}" markerUnits="userSpaceOnUse"
          markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
          <path d="M0 0 L9 4.5 L0 9Z" fill="${color}"/>
        </marker>`
      const hue = { edge: "#486374", faded: "#a3b8be", loop: "#ba4c27" }
      const lines = edges.map(([u, v], i) => {
        const key = done.includes(u) ? "faded" :
          (i === 5 || (cycle.includes(u) && cycle.includes(v))) ? "loop" : "edge"
        return `<path d="${routes[i]}" stroke="${hue[key]}" fill="none"
          stroke-width="2" marker-end="url(#fa-${id}-${key})"/>`
      }).join("")
      const boxes = nodes.map((name, i) => {
        const [x, y] = pos[i]
        const [state, status] = done.includes(i) ? ["done", "已出队"] :
          cycle.includes(i) ? ["cycle", "成环"] :
          blocked.includes(i) ? ["blocked", "受阻"] :
          q.includes(i) ? ["ready", "入度 0"] : ["idle", "入度 " + degree[i]]
        return `<g class="fa-node fa-${state}" transform="translate(${x},${y})">
          <rect x="-33" y="-26" width="66" height="52" rx="8"/>
          <text y="-4" font-size="19" font-weight="700">${name}</text>
          <text y="16" font-size="16">${status}</text>
        </g>`
      }).join("")
      const desc = edges.map(([a,b]) => nodes[a] + " 到 " + nodes[b]).join("，")
      root.querySelector(".fa-map").innerHTML = `
        <svg viewBox="0 0 405 190" role="img" aria-label="${desc}">
        <defs>${Object.keys(hue).map(k => arrow(k, hue[k])).join("")}</defs>
        ${lines}${boxes}</svg>`
      const note = q.length ? `下一步取出 ${nodes[q[0]]}，并将每个直接后继的入度减 1。` :
        cycle.length ? `队列已空。${list(cycle)} 成环，${list(blocked)} 只受阻，自身不在环内。` :
          "全部单元格均已出队，重算完成。"
      root.querySelector(".fa-message").innerHTML = `
        <div>待出队　${list(q)}</div>
        <div>已出队　${doneList(done)}</div>
        <div>${note}</div>`
    })
  }
  const labs = { binary, window: windowing, graph }
  document.querySelectorAll("[data-lab]").forEach((root, i) => {
    const kind = root.getAttribute("data-lab")
    if (Object.prototype.hasOwnProperty.call(labs, kind)) labs[kind](root, i)
  })
})()
