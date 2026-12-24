// 网络演示使用整数时钟，可重复播放，不会发出真实网络请求。
  const sea = '#007367', ink = '#153d50', ember = '#b54d2c'
  const dim = '#607884', pale = '#e4ebef'
  function whole(v, name, min, max) {
    const s = String(v).trim(), n = Number(s)
    check(/^\d+$/.test(s) && n >= min && n <= max,
      `请将${name}设为 ${min} 至 ${max} 的整数`)
    return n
  }
  function words(s, limit = 16) {
    const a = String(s).trim().split(/[\s，,]+/).filter(Boolean)
    check(a.length && a.length <= limit, `请用空格或逗号输入 1 至 ${limit} 项`)
    return a
  }
  function sequence(s, min = 0, max = 9999, limit = 16) {
    return words(s, limit).map(x => whole(x, '每一项', min, max))
  }
  function stamps(s, limit = 14) {
    const a = sequence(s, 0, 9999, limit)
    check(a.every((t, i) => !i || t >= a[i-1]), '时间必须从早到晚排列，允许同一时刻多次到达')
    return a
  }
  const show = t => String(Math.round(t * 100) / 100)
  const rect = (x,y,w,h,fill,r=3) =>
    `<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${h}" rx="${r}" fill="${fill}"/>`
  const label = (x,y,text,c=ink,anchor='start',size=14) =>
    `<text x="${x}" y="${y}" style="font-size:${size}px;fill:${c};text-anchor:${anchor}">${esc(text)}</text>`
  const dot = (x,y,c=sea,r=5) =>
    `<circle cx="${x}" cy="${y}" fill="${c}" r="${r}" stroke="white" stroke-width="1.2"/>`
  const chart = (h,title,body) => svg(430,h,body,title)
  // 以同一线性时间刻度绘制点或时段。时间接近时下方保留准确文本。
  function tracks(names, end, now, marks, unit = 'ms') {
    const h = 43 + names.length * 29
    const x = t => 74 + 318 * t / Math.max(1, end)
    const y = k => 34 + 29 * k
    let body = label(74,15,'0',dim) + label(410,15,show(end)+' '+unit,dim,'end')
    names.forEach((n,k) => {
      body += label(3,y(k)+5,n) + rect(74,y(k)-1,318,2,pale)
    })
    for (const [k,a,b,title,color=sea] of marks) {
      if (b == null) body += dot(x(a),y(k),color)
      else {
        const w = Math.max(2, x(b)-x(a))
        body += rect(x(a),y(k)-9,w,18,color)
        if (title && w >= 8*String(title).length+7)
          body += label(x(a)+w/2,y(k)+5,title,'white','middle',13)
      }
    }
    body += `<path d="M${x(now)} 21V${h-12}" stroke="${ember}" stroke-width="1.8" stroke-dasharray="3 3"/>`
    return chart(h,`${names.join('、')} 的时间轴，当前 ${show(now)} ${unit}`,body)
  }


  const pos = (xs, pred) => xs.flatMap((x,i)=>pred(x,i)?[i]:[])
  const all = xs => xs.map((_,i)=>i)
  const eventRow = (title, list, i, finished=false) =>
    row(title,list,finished?[]:[i],pos(list,(_,j)=>j<i),pos(list,(_,j)=>finished?j>=i:j>i))

  add({
    id:'freshness', sec:'03.1', title:'HTTP 新鲜度与再验证',
    summary:'让资源在某个时刻更新，观察浏览器何时复用本地副本，何时向源站校验。',
    fields:[
      ['ttl','max-age（秒）','60','0–999'],
      ['age','初始年龄（秒）','15','0–999'],
      ['times','访问时刻（秒）','0 44 45 70 105 106','升序，最多 14 项'],
      ['update','源站更新时刻（秒）','65','1–9999，0 表示不更新']
    ],
    alt:['0','0','0 2 7 8','7'],
    time:'每次 O(1)',space:'O(1)',
    note:'模拟单份带 ETag 的已存表示。忽略传输延迟，假设校验后年龄归零。每次只比较时间和一个版本标记，响应体存储另计。',
    code:`function* cacheVisits(ttl: number, age: number,
  times: number[], update: number) {
  let since = -age, version = 1, requests = 0
  for (const t of times) {
    const currentAge = t - since
    if (currentAge < ttl) {
      yield { t, version, status: '本地' }
      continue
    }
    const remote = update && t >= update ? 2 : 1
    const status = version === remote ? 304 : 200
    requests++
    version = remote
    since = t
    yield { t, version, status }
  }
  return { visits: times.length, requests, version }
}`,
    run(v,emit){
      const ttl=whole(v.ttl,'寿命',0,999), age=whole(v.age,'初始年龄',0,999)
      const ts=stamps(v.times), u=whole(v.update,'更新时刻',0,9999)
      let since=-age, version=1, requests=0, t=0
      const seen=[], marks=[]
      const frame=(line,msg,idx=-1,elapsed=t-since)=>{
        const w=318*Math.min(elapsed/Math.max(1,ttl),1)
        const fresh=elapsed<ttl
        const bar=label(3,24,'年龄')+rect(74,8,318,20,pale)+rect(74,8,w,20,fresh?sea:ember)
          +label(74,49,elapsed+' 秒',fresh?sea:ember)
          +label(392,49,'寿命 '+ttl+' 秒',dim,'end')
        emit(line,msg,{'时刻':t+' s','本地版本':'v'+version,'往返':requests},
          chart(56,'缓存当前年龄与寿命',bar)+tracks(['访问','源站更新','校验'],Math.max(1,...ts),t,
            [...marks,...(u&&u<=ts.at(-1)?[[1,u,null,'',ember]]:[])],'s')
          +row('访问结果',seen,[idx]))
      }
      frame(3,'浏览器已有 v1，年龄从收到响应时的值开始累计。')
      ts.forEach((at,i)=>{
        t=at
        const elapsed=t-since
        marks.push([0,t])
        frame([5,6],`时刻 ${t} 秒，当前年龄 ${elapsed} 秒，${elapsed<ttl?'小于':'达到或超过'}新鲜寿命 ${ttl} 秒。`)
        if(elapsed<ttl) {
          seen.push('本地 v'+version)
          frame(7,'直接使用已存副本，无需询问源站。',i)
        } else {
          const remote=u&&t>=u?2:1
          marks.push([2,t,null,'',ember]); requests++
          const status=remote===version?304:200
          frame([10,11,12],`携带 v${version} 发起条件请求。源站当前为 v${remote}，响应 ${status}。`)
          version=remote; since=t; seen.push(status+' · v'+version)
          frame([13,14,15],(status===304?'沿用原响应体':'换成新响应体')+'，从本次校验时刻重新计龄。',i)
        }
      })
      frame(17,`共访问 ${ts.length} 次，直接复用 ${ts.length-requests} 次，网络校验 ${requests} 次。最终持有 v${version}。`)
    }
  })

  add({
    id:'lru',sec:'03.2',title:'LRU 缓存淘汰',
    summary:'将命中的键移到队尾，超出容量时淘汰最久未使用的键。',
    fields:[['ops','访问序列','+A +B A +C B A +D','+A 写入，A 读取。键为 1–3 位字母或数字，最多 18 步'],['cap','容量','2','1–8 个键']],
    alt:['+A +B +A +C A B C','2'],
    time:'典型每次 O(1)',space:'O(C)',
    note:'C 为容量。演示利用 Map 的插入顺序。假设键长度有界，哈希读写和取首项均摊常数，JS 规范不承诺此界。最终导出键数组另需 O(C) 时间和空间。',
    code:`function lru(ops: string[], capacity: number) {
  const q = new Map<string, true>()
  let hits = 0
  for (const op of ops) {
    const write = op.startsWith('+')
    const k = write ? op.slice(1) : op
    const found = q.has(k)
    if (!write && !found) continue
    if (!write) hits++
    q.delete(k)
    q.set(k, true)
    if (q.size > capacity) {
      q.delete(q.keys().next().value!)
    }
  }
  return { keys: [...q.keys()], hits }
}`,
    run(v,emit){
      const ops=words(v.ops,18), c=whole(v.cap,'容量',1,8)
      check(ops.every(x=>/^\+?[a-zA-Z0-9]{1,3}$/.test(x)),'请输入 +A 写入或 A 读取。键限 1–3 位字母或数字。')
      const q=new Map(), out=[]
      let hits=0, reads=0, i=-1
      const frame=(line,msg,k='')=>{
        const keys=[...q.keys()]
        const slots=Array.from({length:Math.max(c,q.size)},(_,j)=>keys[j]??'·')
        emit(line,msg,{'占用':q.size+'/'+c,'读命中':hits+'/'+reads,'淘汰':out.length},
          eventRow('操作',ops,i)+row('最旧 → 最新',slots,[keys.indexOf(k)],all(keys),pos(slots,x=>x==='·'))
          +row('淘汰记录',out))
      }
      frame([2,3],'缓存为空。带加号的键表示写入，其余表示读取。')
      ops.forEach((op,j)=>{
        i=j
        const w=op.startsWith('+'),k=w?op.slice(1):op, found=q.has(k)
        if(!w)reads++
        frame([5,6,7],`${w?'写入':'读取'} ${k}。${found?'缓存中存在这个键。':'当前没有这个键。'}`,k)
        if(!w&&!found) return frame(8,'读取未命中，顺序和容量不变。')
        if(!w)hits++
        if(found){q.delete(k);frame(w?10:[9,10],`先从原位置移除 ${k}，随后移到最新端。`)}
        q.set(k,true)
        frame([11,12],`把 ${k} 放到队尾。${q.size>c?'超过容量，需要腾出一个位置。':'容量足够。'}`,k)
        if(q.size>c){const oldest=q.keys().next().value; q.delete(oldest);out.push(oldest)
          frame(13,`移除最久未使用的键 ${oldest}。`,k)}
      })
      i=ops.length
      frame(16,`最终缓存从旧到新为 ${[...q.keys()].join(' → ')||'空'}。共读取 ${reads} 次，命中 ${hits} 次。`)
    }
  })

  add({
    id:'flight',sec:'03.3',title:'在途请求去重',
    summary:'相同业务键只共享尚未结束的请求。观察完成后再次访问为何会开启新请求。',
    fields:[['events','到达时刻与键','0:A 2:B 4:A 8:B 10:A','毫秒:键，按时刻升序，键为 1–3 位字母或数字，最多 14 项'],['cost','请求耗时（毫秒）','6','1–999']],
    alt:['0:A 0:A 5:A 5:A 6:B 9:A','5'],
    time:'每次到达 O(1) 期望',space:'O(u)',
    note:'同一毫秒先完成再到达。u 为同时在途的不同键数。假设键长度有界且 Map 操作期望常数。模拟用结束时刻标识任务，实际应在 Promise.finally 中按任务身份清理。',
    code:`function flights() {
  const pending = new Map<string, number>()
  function request(key: string, t: number,
                   cost: number) {
    const finish = pending.get(key)
    if (finish !== undefined) return finish
    pending.set(key, t + cost)
    return t + cost
  }
  function complete(key: string, end: number) {
    if (pending.get(key) === end)
      pending.delete(key)
  }
  const remaining = () => pending.size
  return { request, complete, remaining }
}`,
    run(v,emit) {
      const cost=whole(v.cost,'耗时',1,999)
      const events=words(v.events,14).map(x=>{
        check(/^\d{1,4}:[A-Za-z0-9]{1,3}$/.test(x),'每项格式如 10:A，时刻为 0–9999 的整数，键限 1–3 位字母或数字。')
        const [t,key]=x.split(':');return {t:+t,key}
      })
      check(events.every((e,i)=>!i||e.t>=events[i-1].t),'按到达时间从早到晚输入。')
      const keys=[...new Set(events.map(e=>e.key))]
      check(keys.length<=5,'最多演示 5 个不同的键。')
      const pending=new Map(), requests=[], calls=[]
      let t=0, saved=0
      const frame=(line,msg,key='')=>{
        const items=[...pending].map(([k,e])=>k+' @'+e.end)
        const marks=requests.map(j=>[keys.indexOf(j.key),j.t,j.end,'#'+j.id,j.end<=t?dim:sea])
        emit(line,msg,{'时刻':t+' ms','发出':requests.length,'合并':saved,'在途':pending.size},
          tracks(keys,events.at(-1).t+cost,t,marks)+row('在途键与结束时刻',items,[[...pending.keys()].indexOf(key)])
          +row('每次调用复用的请求编号',calls,[calls.length-1]))
      }
      // 耗时相同，完成顺序等于发出顺序。游标只前进，避免反复扫描已结束请求。
      let cursor=0
      const settle=until=>{
        while(cursor<requests.length&&requests[cursor].end<=until){
          const job=requests[cursor++]
          t=job.end
          pending.delete(job.key)
          frame([11,12],`${job.key} 的第 ${job.id} 号请求完成，移除共享入口。`)
        }
      }
      frame(2,'在途表为空，时间轴按业务键分行。')
      for(const e of events){
        settle(e.t); t=e.t
        const hit=pending.get(e.key)
        frame(5,`在 ${t} 毫秒查询键 ${e.key}。`,e.key)
        if(hit){
          saved++;calls.push(e.key+'#'+hit.id)
          frame(6,`已有请求 #${hit.id}，共享同一个结果，到 ${hit.end} 毫秒完成。`,e.key)
        }else{
          const job={...e,end:t+cost,id:requests.length+1}
          requests.push(job);pending.set(e.key,job);calls.push(e.key+'#'+job.id)
          frame([7,8],`启动请求 #${job.id}，登记到在途表，预计 ${job.end} 毫秒完成。`,e.key)
        }
      }
      settle(Infinity)
      frame(14,`清理后在途表大小为 ${pending.size}。${calls.length} 次调用共发出 ${requests.length} 次请求，节省 ${saved} 次。`)
    }
  })

  add({
    id:'pool',sec:'03.3',title:'并发池与动态补位',
    summary:'每个空闲槽立即领取队首任务。比较并发上限变化前后的完工时间。',
    fields:[['costs','任务时长（毫秒）','80 40 30 10','1–999，最多 14 项'],['slots','并发槽数','2','1–5']],
    alt:['100 5 5 5 5 5 5','3'],
    time:'O(nk)',space:'O(k)',
    note:'演示按 k 个槽的最早空闲时刻做离线排程，k 为并发数，n 为任务数。实际用异步 worker 共享游标时，领取 n 项只需 O(n)。忽略网络竞争。',
    code:`function makespan(costs: number[], k: number) {
  const free = new Array<number>(k).fill(0)
  for (const ms of costs) {
    let slot = 0
    for (let j = 1; j < k; j++)
      if (free[j] < free[slot]) slot = j
    const start = free[slot]
    free[slot] = start + ms
  }
  return free.reduce((a, b) => Math.max(a, b))
}`,
    run(v,emit){
      const a=sequence(v.costs,1,999,14),k=whole(v.slots,'槽数',1,5)
      const free=Array(k).fill(0), marks=[]
      const horizon=a.reduce((s,x)=>s+x,0)/k+(1-1/k)*Math.max(...a)
      let t=0, count=0, slot=-1
      const frame=(line,msg)=>{
        emit(line,msg,{'时刻':t+' ms','已分配':count+'/'+a.length,'最晚结束':Math.max(...free)+' ms'},
          tracks(free.map((_,i)=>'槽 '+(i+1)),Math.ceil(horizon),t,marks)
          +row('槽位下次可用时刻',free,[slot])
          +row('任务耗时（从 1 号开始）',a,[],pos(a,(_,i)=>i<count),pos(a,(_,i)=>i>=count)))
      }
      frame(2,'所有槽在 0 毫秒可用。横条按任务编号显示计划中的占用时段。')
      a.forEach((ms,i)=>{
        slot=free.indexOf(Math.min(...free));t=free[slot]
        frame([4,5,6,7],`任务 ${i+1} 选择最早可用的槽 ${slot+1}，从 ${t} 毫秒开始。`)
        free[slot]=t+ms;count++
        marks.push([slot,t,t+ms,'#'+count,i%2?ink:sea])
        frame(8,`运行 ${ms} 毫秒，槽 ${slot+1} 将在 ${free[slot]} 毫秒释放。`)
      })
      t=Math.max(...free);slot=-1
      frame(10,`所有任务在 ${t} 毫秒完工。若完全串行，则需要 ${a.reduce((s,x)=>s+x,0)} 毫秒。`)
    }
  })


  add({
    id:'bucket',sec:'03.3',title:'令牌桶限流',
    summary:'每个请求消耗一枚令牌。先补充、再判断，区分突发容量与长期速率。',
    fields:[['times','到达时刻（毫秒）','0 0 0 0 250 500 1000 4000','升序，最多 14 项'],['capacity','桶容量','3','1–10 枚'],['rate','每秒补充','2','1–30 枚']],
    alt:['0 100 200 300 1500 1500 1500 1500','1','5'],
    time:'每次 O(1)',space:'O(1)',
    note:'按千分之一枚的整数单位计算，避免累加小数误差。处理 n 次到达共 O(n)。本例余额不足时立即拒绝，延后执行还需计算排队空间。',
    code:`function* admit(times: number[], capacity: number,
                rate: number) {
  const cap = capacity * 1000
  let balance = cap, previous = 0
  for (const t of times) {
    const gain = rate * (t - previous)
    balance = Math.min(cap, balance + gain)
    previous = t
    const ok = balance >= 1000
    if (ok) balance -= 1000
    yield ok
  }
  return balance / 1000
}`,
    run(v,emit) {
      const times=stamps(v.times), c=whole(v.capacity,'容量',1,10),rate=whole(v.rate,'补充速率',1,30)
      const marks=[]
      let bal=c*1000, t=0, i=-1, pass=0, reject=0
      const frame=(line,msg)=>{
        let bars=''
        for(let j=0;j<c;j++){
          const x=5+j*420/c, w=420/c-5
          const f=Math.min(1,Math.max(0,bal/1000-j))
          bars+=rect(x,4,w,41,pale)+rect(x,4+41*(1-f),w,41*f,sea)
            +label(x+w/2,63,'#'+(j+1),dim,'middle',12)
        }
        emit(line,msg,{'时刻':t+' ms','余额':bal/1000,'放行':pass,'拒绝':reject},
          chart(71,'令牌桶可用余额',bars)+eventRow('到达时刻',times,i)
          +tracks(['放行','拒绝'],Math.max(1,...times),t,marks))
      }
      frame([3,4],`初始满桶 ${c} 枚。每毫秒补充 ${rate} 个千分单位。`)
      times.forEach((time,j)=>{
        i=j
        const gain=(time-t)*rate
        t=time
        const extra=Math.max(0,bal+gain-c*1000)
        bal=Math.min(c*1000,bal+gain)
        frame([6,7,8],`补充 ${gain/1000} 枚。${extra?'桶已满，溢出 '+extra/1000+' 枚。':'余额未超上限。'}`)
        const ok=bal>=1000
        if(ok){pass++;bal-=1000}else reject++
        marks.push([ok?0:1,t,null,'',ok?sea:ember])
        frame(ok?[9,10,11]:[9,11],ok?'扣除一枚令牌，允许通过。':'不足一枚，本次请求被拒绝，不扣减余额。')
      })
      i=times.length
      frame(13,`${times.length} 个请求中放行 ${pass} 个，拒绝 ${reject} 个，余额 ${bal/1000} 枚。`)
    }
  })

  function timing(debounce) {
    const id=debounce?'debounce':'throttle'
    add({
      id,sec:'03.3',title:debounce?'尾沿防抖':'首沿节流',
      summary:debounce?'每次输入重新安排截止点，静默满一段时间后只触发最后一项。':'通过首个事件，窗口内的后续事件直接跳过，不补发尾沿。',
      fields:[['times','输入时刻（毫秒）','0 60 110 210 230 470','升序，最多 14 项'],['gap','等待间隔（毫秒）','100','1–9999']],
      alt:['0 0 99 100 101 201 510','100'],
      time:'O(n)',space:'O(1)',
      note:debounce?'n 个有序事件各处理一次，只存一个截止点。相同时刻先让旧定时器执行。用生成器返回触发时刻，不含实际事件循环延迟。':'扫描 n 个有序事件，只记下次允许的时刻。本例按最近一次实际触发计时，窗口为左闭右开。',
      code:debounce?`function* debounceAt(times: number[], gap: number) {
  let due: number | null = null, sent = 0
  for (const t of times) {
    if (due !== null && due <= t) {
      sent++
      yield due
    }
    due = t + gap
  }
  if (due !== null) {
    sent++
    yield due
  }
  return sent
}`:`function* throttleAt(times: number[], gap: number) {
  let next = 0, sent = 0
  for (const t of times) {
    if (t < next) continue
    next = t + gap
    sent++
    yield t
  }
  return sent
}`,
      run(v,emit){
        const times=stamps(v.times), gap=whole(v.gap,'间隔',1,9999)
        let due=null, t=0, i=-1, last=null
        const out=[], bars=[], inputs=[]
        const frame=(line,msg)=>{
          const active=due!=null&&debounce?[[1,last,due,'等待',ink]]:[]
          const marks=[...inputs,...bars,...active,...out.map(at=>[2,at])]
          emit(line,msg,{'时刻':t+' ms',[debounce?'截止点':'下次允许']:due==null?'—':due+' ms','触发':out.length},
            tracks(['输入',debounce?'静默期':'节流窗','触发'],times.at(-1)+gap,t,marks)
            +eventRow('输入时刻',times,i)+row('触发时刻',out,[],all(out)))
        }
        if(!debounce)due=0
        frame(2,debounce?'初始没有定时器，橙色虚线表示模拟时钟。':'时刻 0 起允许触发。每次放行后打开一个节流窗口。')
        function fire(line){
          t=due;out.push(t);bars.push([1,last,t,'完成',sea]);due=null
          frame(line,`静默期满，在 ${t} 毫秒触发 ${last} 毫秒到达的最后一个事件。`)
        }
        times.forEach((at,j)=>{
          if(debounce&&due!=null&&due<=at)fire([4,5,6])
          t=at;i=j
          inputs.push([0,t,null,'',ink])
          if(debounce){
            if(due!=null){
              frame(4,`${t} 毫秒早于截止点 ${due}，原计划即将被覆盖。`)
              bars.push([1,last,t,'取消',dim])
            }
            due=t+gap;last=t
            frame(8,`重新计时。若没有新的输入，将在 ${due} 毫秒触发。`)
          }else if(t<due){
            frame(4,`当前 ${t} 毫秒还在节流窗内。跳过，不延长窗口。`)
          }else{
            due=t+gap;out.push(t);bars.push([1,t,due,'节流',sea])
            frame([5,6,7],`立即触发。早于 ${due} 毫秒的后续事件都将被跳过。`)
          }
        })
        i=times.length
        if(debounce)fire([10,11,12])
        frame(debounce?14:9,`共输入 ${times.length} 次，实际触发 ${out.length} 次，时间为 ${out.join('、')} 毫秒。`)
      }
    })
  }
  timing(true)
  timing(false)

  add({
    id:'retry',sec:'03.3',title:'指数退避与全抖动',
    summary:'给可安全重试的读取安排等待时间。用固定随机样本重放同一条重试轨迹。',
    fields:[['ratios','每轮随机样本（千分数）','320 710 200 910 500 880','0–999，样本数等于失败次数，最多 9 次'],['base','首次上界（毫秒）','250','1–8000，封顶 8000'],['floor','每轮最短等待（毫秒）','0','0–20000，模拟服务端提示'],['deadline','总预算（毫秒）','15000','1–90000']],
    alt:['80 100 950 450','500','1000','2500'],
    time:'O(r)',space:'O(1)',
    note:'r 为失败次数。忽略单次请求用时，预算只累计等待。每轮用给定千分数模拟均匀随机数，若可重试则在最后一次等待后成功。实际还要判断错误是否允许重试。',
    code:`function* retryAt(samples: number[], base: number,
                  floor: number, budget: number) {
  let t = 0
  for (let i = 0; i < samples.length; i++) {
    const limit = Math.min(8000, base * 2 ** i)
    const jitter = Math.floor(limit * samples[i]/1000)
    const wait = Math.max(jitter, floor)
    if (t + wait > budget) return
    t += wait
    yield t
  }
  return t
}`,
    run(v,emit){
      const a=sequence(v.ratios,0,999,9),base=whole(v.base,'首次上界',1,8000)
      const floor=whole(v.floor,'等待下限',0,20000),budget=whole(v.deadline,'总预算',1,90000)
      const records=[],out=[]
      let t=0
      function frame(line,msg){
        const max=Math.max(1,...records.flatMap(r=>[r.limit,r.wait]))
        let body=label(4,17,'每轮',dim)+label(81,17,'浅色为随机上界，实色为计划等待',dim)
        records.forEach(({limit,wait,stop},i)=>{
          const y=30+22*i
          body+=label(5,y+11,'第 '+(i+1)+' 次')+rect(81,y,259*limit/max,14,pale)
            +rect(81,y+3,Math.max(1,259*wait/max),8,stop?ember:sea)+label(423,y+11,wait+' ms',stop?ember:ink,'end')
        })
        emit(line,msg,{'已重试':out.length,'累计等待':t+' ms','剩余':budget-t+' ms'},
          chart(36+22*records.length,'等待计划与指数上界',body)+row('随机样本（千分数）',a,[records.length-1])
          +row('重试时刻',out,[],all(out)))
      }
      frame(3,'首次请求在时刻 0 失败。从第 1 个样本计算首次重试时间。')
      for(const [i,r] of a.entries()){
        const limit=Math.min(8000,base*2**i), jitter=Math.floor(limit*r/1000), wait=Math.max(jitter,floor)
        records.push({limit,wait,stop:t+wait>budget})
        frame([5,6,7],`上界 ${limit} × ${r}/1000，向下取整得 ${jitter}。结合等待下限，计划等待 ${wait} 毫秒。`)
        if(t+wait>budget) return frame(8,`再等 ${wait} 毫秒将超过预算，停止重试。已发出 ${out.length} 次重试。`)
        t+=wait;out.push(t)
        frame([9,10],`到达 ${t} 毫秒，发起第 ${i+1} 次重试。`)
      }
      frame(12,`第 ${a.length} 次重试成功，累计等待 ${t} 毫秒。`)
    }
  })


  add({
    id:'resume',sec:'03.4',title:'分片上传与断点续传',
    summary:'模拟上传中途断线。根据服务端 HEAD 返回的偏移续传，比较本地确认与真实落盘量。',
    fields:[['size','文件大小（MiB）','13','0–100'],['chunk','分片上限（MiB）','5','1–100'],['cut','断线时已落盘（MiB）','7','0 表示不断线，不能大于文件大小']],
    alt:['15','5','10'],
    time:'O(⌈B/S⌉ + 1) 次请求',space:'O(1) 进度状态',
    note:'B 是文件大小，S 是分片上限。假设一次断线，其余 PATCH 都完整接收。以 MiB 为单位模拟 tus 的单写者，不计传输缓冲，实际协议使用字节。',
    code:`function* upload(size: number, chunk: number,
                 cut: number) {
  let pos = 0, disk = 0
  yield { method: 'HEAD', pos }
  while (pos < size) {
    const end = Math.min(size, pos + chunk)
    yield { method: 'PATCH', pos, end }
    if (cut > pos && cut <= end) {
      disk = cut       // 已落盘，确认包未到达
      pos = disk       // 重连后 HEAD 的结果
      yield { method: 'HEAD', pos }
    } else {
      disk = end
      pos = disk
      yield { method: '204', pos }
    }
  }
  return pos
}`,
    run(v,emit){
      const size=whole(v.size,'大小',0,100),chunk=whole(v.chunk,'分片上限',1,100)
      const cut=whole(v.cut,'断线位置',0,size)
      let ack=0,disk=0,heads=1,total=0,range=''
      const parts=[]
      function frame(line,msg,active=null){
        const x=t=>92+316*t/Math.max(size,1)
        let body=label(92,16,'0',dim)+label(409,16,size+' MiB',dim,'end')
        ;[['本地确认',ack],['实际落盘',disk],['分片记录',0]].forEach(([s,v],i)=>{
          const y=27+i*39
          body+=label(4,y+16,s)+rect(92,y,316,23,pale)
          if(i<2)body+=rect(92,y,x(v)-92,23,i===1&&ack!==disk?ember:sea)
        })
        parts.forEach(([lo,hi],j)=>{
          const width=x(hi)-x(lo)
          body+=rect(x(lo),105,width-0.75,23,j%2?ink:sea,1)
          if(width>30)body+=label((x(lo)+x(hi))/2,121,'#'+(j+1),'white','middle',13)
        })
        if(active!=null)body+=rect(x(ack),105,x(active)-x(ack),23,ember)
        if(cut)body+=`<path d="M${x(cut)} 22V131" stroke="${ember}" stroke-dasharray="3 3" stroke-width="2"/>`
        body+=label(4,151,range||'尚未发送 PATCH',dim)
        emit(line,msg,{'已确认':ack+' MiB','已落盘':disk+' MiB','HEAD':heads,'PATCH':total},
          chart(159,'本地确认、磁盘进度与分片',body)+row('最近 5 个已落盘区间',parts.slice(-5).map(([a,b])=>'['+a+', '+b+')')))
      }
      frame([3,4],'HEAD 确认这是一个空的上传资源，起始偏移为 0。')
      while(ack<size){
        const end=Math.min(size,ack+chunk)
        total++;range=`PATCH #${total}   [${ack}, ${end}) MiB`
        frame([6,7],`从已确认位置 ${ack} 开始，计划发送至 ${end}，采用左闭右开区间。`,end)
        if(cut>ack&&cut<=end){
          disk=cut;parts.push([ack,cut])
          frame([8,9],`在 ${disk} MiB 处中断，服务端已有 ${disk} MiB，本地却只确认了 ${ack} MiB。`)
          heads++;ack=disk
          frame([10,11],`重连后先 HEAD。服务端返回偏移 ${ack}，按此位置恢复，避免重复上传。`)
        }else{
          disk=end;parts.push([ack,end]);ack=disk
          frame([13,14,15],`收到 204，服务端连续前缀已达 ${ack} MiB。`)
        }
      }
      frame(18,`已完成 ${ack} MiB，共发出 ${total} 次 PATCH、${heads} 次 HEAD。`)
    }
  })

  add({
    id:'coalesce',sec:'03.5',title:'实时流去重与按帧合并',
    summary:'设备分别维护版本。两帧之间只绘制每台设备最新的完整状态，拒绝乱序覆盖。',
    fields:[['events','设备版本和绘制时机','A7 B2 A9 A8 | A9 B3 A10 |','字母加整数，| 表示绘制。最多 20 项、6 台设备']],
    alt:['A3 A3 A2 | A1 | B1 B2 B3 A4'],
    time:'O(n + Σd)',space:'O(u)',
    note:'n 为消息与帧标记数，d 为每帧变化设备数，u 为设备总数。假设哈希操作均摊常数。每条被绘制的状态对应至少一次更新，Σd ≤ n。只合并全量状态，末尾自动补绘。',
    code:`type Tick = { id: string, rev: number }
function* coalesced(events: (Tick | null)[]) {
  const latest = new Map<string, number>()
  const dirty = new Set<string>()
  for (let i = 0; i <= events.length; i++) {
    const e = events[i]
    if (!e) {
      if (dirty.size)
        yield Array.from(dirty, id =>
          ({ id, rev: latest.get(id)! }))
      dirty.clear()
      continue
    }
    const old = latest.get(e.id) ?? -1
    if (e.rev <= old) continue
    latest.set(e.id, e.rev)
    dirty.add(e.id)
  }
  return latest
}`,
    run(v,emit){
      const ops=words(v.events,20)
      check(ops.every(x=>x==='|'||/^[a-zA-Z]\d{1,3}$/.test(x)),'请输入 A7 B2 | A8 这样的序列。版本为 0–999，竖线前后留空格。')
      const keys=[...new Set(ops.filter(x=>x!=='|').map(x=>x[0]))]
      check(keys.length&&keys.length<=6,'请输入 1–6 台设备的状态。')
      const latest=new Map(),dirty=new Set(),screen=new Map()
      let i=-1,paints=0,ignored=0
      const frame=(line,msg,id='')=>{
        const table=keys.map(k=>[k,latest.get(k)??'—',dirty.has(k)?'待绘制':'—',screen.get(k)??'—'])
        const changed=pos(keys,k=>dirty.has(k))
        emit(line,msg,{'待绘制':dirty.size,'过旧或重复':ignored,'绘制次数':paints},
          eventRow('到达顺序',ops,i)
          +grid(['设备','最新版本','本帧状态','屏幕版本'],table,[[keys.indexOf(id),1]],changed.map(j=>[j,2])))
      }
      frame([3,4],'先登记最新版本，再把设备加入本帧待绘制集合。')
      for(i=0;i<=ops.length;i++){
        const op=ops[i]
        if(op==='|'||!op){
          if(!dirty.size){if(op)frame([7,8,12],'没有更新，不触发绘制。');continue}
          for(const id of dirty)screen.set(id,latest.get(id))
          paints++
          frame([9,10],`合并输出 ${[...dirty].map(id=>id+latest.get(id)).join('、')}，每个设备本帧仅绘制一次。`)
          dirty.clear()
          frame(11,'清空待绘制集合，最新版本仍保留用于下一帧判重。')
          continue
        }
        const id=op[0],rev=Number(op.slice(1)),old=latest.get(id)??-1
        frame(14,`收到 ${op}。${old===-1?'本地暂无该设备版本。':'已有版本 '+old+'。'}`,id)
        if(rev<=old){
          ignored++;frame(15,'该版本没有更新，直接丢弃，屏幕内容保持不变。',id)
        }else{
          const replaced=dirty.has(id)
          latest.set(id,rev);dirty.add(id)
          frame([16,17],replaced?'覆盖本帧较早的状态，待绘制的设备数量不变。':'记录新版本，等待下一帧统一绘制。',id)
        }
      }
      frame(19,`最终屏幕版本 ${keys.map(k=>k+screen.get(k)).join('、')}。绘制 ${paints} 次，丢弃 ${ignored} 条过期或重复消息。`)
    }
  })

  add({
    id:'backpressure',sec:'03.5',title:'背压与连续确认窗口',
    summary:'发送方限制未确认事件的数量。只有消费端按序持久化并确认，窗口才向前滑动。',
    fields:[['total','总消息数','12','1–24'],['cap','窗口容量','4','1–12'],['acks','每轮最多确认条数','2 0 3 3 4','0–24，最多 16 项。允许在未完成时停止']],
    alt:['10','3','0 0 2 1 0'],
    time:'O(r) 计数模拟',space:'O(1) 计数状态',
    note:'r 为确认轮数，每轮只计算边界。真实传输 n 条消息还需要 O(n) 工作与 O(W) 个在途记录，W 为窗口容量。此处假设有序、等长，初始可立即发送一窗。',
    code:`function* windowFlow(n: number, cap: number,
                     quotas: number[]) {
  let ack = 0, sent = Math.min(n, cap)
  yield { ack, sent }
  for (const limit of quotas) {
    if (ack === n) break
    ack = Math.min(sent, ack + limit)
    sent = Math.min(n, ack + cap)
    yield { ack, sent }
  }
  return { ack, inFlight: sent - ack, left: n - sent }
}`,
    run(v,emit){
      const n=whole(v.total,'消息数',1,24),cap=whole(v.cap,'窗口',1,12)
      const qs=sequence(v.acks,0,24,16)
      let ack=0,sent=Math.min(n,cap), i=-1
      const ids=Array.from({length:n},(_,j)=>j+1)
      const frame=(line,msg,finished=false)=>{
        let body=''
        ids.forEach((id,j)=>{
          const x=5+(j%12)*35,y=5+Math.floor(j/12)*34
          body+=rect(x,y,31,29,id<=ack?sea:id<=sent?ember:pale)
            +label(x+15.5,y+19,id,id<=sent?'white':ink,'middle')
        })
        const bottom=14+34*Math.ceil(n/12)
        ;[[sea,'已确认'],[ember,'在途'],[pale,'未发送']].forEach(([c,s],j)=>{
          body+=rect(7+138*j,bottom,13,13,c)+label(27+138*j,bottom+12,s)
        })
        emit(line,msg,{'已确认':ack,'在途':sent-ack,'空位':cap-sent+ack,'待发':n-sent},
          chart(bottom+24,'发送窗口与确认进度',body)+eventRow('本轮消费上限',qs,i,finished)
          +row('在途编号',ids.slice(ack,sent)))
      }
      frame([3,4],`发送第 1 至 ${sent} 号消息。橙色表示已发出但尚未确认。`)
      for(i=0;i<qs.length&&ack<n;i++){
        const count=Math.min(sent-ack,qs[i])
        ack+=count
        frame(7,`本轮最多处理 ${qs[i]} 条，连续确认 ${count} 条。${!count?'发送方不能越过窗口上限。':'已确认到第 '+ack+' 号。'}`)
        const old=sent
        sent=Math.min(n,ack+cap)
        frame([8,9],sent===old?'没有可补发的新消息。':`窗口向前移动，补发第 ${old+1} 至 ${sent} 号。`)
      }
      frame(11,ack===n?`全部 ${n} 条已确认，在途为零。共使用 ${i} 轮消费额度。`:`消费记录已用完。目前在途 ${sent-ack} 条、未发送 ${n-sent} 条，等待后续确认。`,true)
    }
  })

