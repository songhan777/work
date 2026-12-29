'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const all = sel => [...document.querySelectorAll(sel)];
  const node = (tag, content, className) => {
    const el = document.createElement(tag);
    if (content != null) el.textContent = String(content);
    if (className) el.className = className;
    return el;
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.classList.add('ic');
    svg.setAttribute('aria-hidden', 'true');
    const ref = document.createElementNS(ns, 'use');
    ref.setAttribute('href', '#i-' + name);
    svg.append(ref);
    return svg;
  }
  function btn(text, fn, cls = 'text') {
    const b = node('button', text, cls);
    b.type = 'button';
    b.onclick = fn;
    return b;
  }
  function pair(main, hint, error) {
    const div = node('div');
    div.append(node('strong', main));
    if (hint) div.append(node('small', hint, error ? 'warning' : ''));
    return div;
  }
  const line = (...items) => {
    const div = node('div', null, 'line');
    div.append(...items);
    return div;
  };
  const roles = {admin:'管理员', reviewer:'审核员', member:'成员'};
  const statuses = {
    ready:'可用', queued:'排队中', processing:'处理中', failed:'处理失败', retired:'已撤下',
    pending:'待审核', approved:'已批准', rejected:'已拒绝', active:'正常', frozen:'已停用'
  };
  const delivery = {ready:'待投递', pending:'待投递', sending:'投递中', leased:'投递中',
    delivered:'已送达', parked:'待人工核查', failed:'投递失败', retry:'等待重试'};
  const modes = {extractive:'原文摘录', source_review:'请复核原文', abstain:'无可用依据', expired:'引用失效', openai:'模型生成', ollama:'模型生成'};
  function badge(key, label) {
    const tint = ['ready','approved','active','delivered'].includes(key) ? 'good' :
      ['queued','processing','pending','leased','retry'].includes(key) ? 'wait' :
      ['failed','frozen','parked','rejected'].includes(key) ? 'bad' : '';
    return node('span', label || statuses[key] || key || '—', 'badge ' + tint);
  }
  const date = value => value ? new Date(value).toLocaleString('zh-CN', {hour12:false}) : '—';
  const fmt = n => Number(n || 0).toLocaleString('zh-CN');
  const refId = id => {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('无效记录编号');
    return String(id);
  };
  const trimmed = id => {
    const value = $(id).value.trim();
    if (!value) { $(id).focus(); throw Error('请填写有效内容'); }
    return value;
  };

  // 所有业务数据只用文本节点渲染。凭证不落盘，退出时清空视图并取消旧身份的请求。
  let token = '', user = null, identity = 0, page = 'chat', context = 0;
  let activeSession = null, streaming = false, historyLoading = false;
  let listSeq = 0, sessionSeq = 0, records = [], poll, toastTimer;
  const inflight = new Set(), ticketKeys = new Map();
  const admin = () => user?.role === 'admin';
  const reviewer = () => admin() || user?.role === 'reviewer';
  function notify(message, error = false) {
    clearTimeout(toastTimer);
    $('toast').className = error ? 'error' : '';
    $('toast').textContent = message;
    $('toast').hidden = false;
    toastTimer = setTimeout(() => $('toast').hidden = true, error ? 6500 : 3300);
  }
  function issue(e) {
    if (e.name !== 'AbortError' && user) notify(e.message, true);
  }
  async function api(path, {method='GET', data, onEvent, timeout=20000} = {}) {
    const epoch = identity;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    inflight.add(ctrl);
    const invalid = () => { if (epoch !== identity) throw new DOMException('身份已变化', 'AbortError'); };
    try {
      const headers = {};
      if (token) headers.Authorization = 'Bearer ' + token;
      let body = data;
      if (data != null && !(data instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(data);
      }
      const req = await fetch('/api' + path, {method, headers, body, signal:ctrl.signal,
        cache:'no-store', redirect:'error', credentials:'omit', mode:'same-origin'});
      invalid();
      if (!req.ok) {
        const msg = await req.json().catch(() => ({}));
        invalid();
        if (req.status === 401 && token) {
          signout('登录已失效，请重新登录。');
          invalid();
        }
        const detail = typeof msg.detail === 'string' ? msg.detail : ({
          401:'租户、账号或密码有误',403:'当前身份没有此操作权限',413:'上传文件过大',
          422:'请检查输入格式',429:'请求过于频繁，请稍后再试'
        }[req.status] || '请求失败，请稍后重试');
        const trace = req.headers.get('X-Trace-Id');
        throw Error(req.status + ' · ' + detail + (trace ? '　追踪号 ' + trace : ''));
      }
      if (req.status === 204) return null;
      if (onEvent) return await readStream(req, x => { invalid(); onEvent(x); });
      const raw = await req.text();
      invalid();
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      invalid();
      if (ctrl.signal.aborted) throw Error('请求超时，请刷新列表或会话确认处理结果。');
      if (e instanceof TypeError) throw Error('连接中断，请检查网络和网关。');
      if (e instanceof SyntaxError) throw Error('服务返回格式异常，请检查网关和接口版本。');
      throw e;
    } finally {
      clearTimeout(timer);
      inflight.delete(ctrl);
    }
  }
  const post = (path, data, options) => api(path, {method:'POST', data, ...options});
  async function readStream(req, onEvent) {
    if (!req.body || !req.headers.get('Content-Type')?.includes('text/event-stream')) {
      throw Error('服务未返回事件流，请检查网关配置。');
    }
    const reader = req.body.getReader(), decoder = new TextDecoder();
    let buffer = '', finished;
    function consume(row) {
      if (!row.startsWith('data:')) return;
      const evt = JSON.parse(row.slice(5).trim());
      if (evt.error) throw Error(evt.error);
      if (evt.done) finished = evt;
      else if (typeof evt.delta === 'string') onEvent(evt.delta);
    }
    try {
      for (;;) {
        const {done, value} = await reader.read();
        buffer += decoder.decode(value, {stream:!done});
        const rows = buffer.split(/\r?\n/);
        buffer = rows.pop();
        for (const row of rows) consume(row);
        if (done) { consume(buffer); break; }
      }
      if (!finished || !finished.turn_id || !finished.session_id || typeof finished.answer !== 'string') {
        throw Error('未收到完整答复，已丢弃临时内容。请刷新会话核对。');
      }
      return finished;
    } finally {
      await reader.cancel().catch(() => {});
    }
  }
  function menu(open) {
    $('workspace').classList.toggle('expanded', open);
    $('menu').setAttribute('aria-expanded', String(open));
    $('desk').inert = open && matchMedia('(max-width:930px)').matches;
    if (open) $('closeMenu').focus();
  }
  $('menu').onclick = () => menu(true);
  $('shade').onclick = $('closeMenu').onclick = () => menu(false);
  matchMedia('(max-width:930px)').addEventListener('change', () => menu(false));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('popup').open) menu(false);
  });
  function signout(message) {
    ++identity; ++context; ++listSeq; ++sessionSeq;
    token = ''; user = null;
    for (const controller of inflight) controller.abort();
    clearTimeout(poll);
    clearTimeout(toastTimer);
    menu(false);
    $('popup').close();
    $('modalForm').onsubmit = null;
    ticketKeys.clear();
    records = [];
    streaming = historyLoading = false;
    activeSession = null;
    $('workspace').hidden = true;
    for (const name of ['who','role','avatar','org','recents','messages','fields','records','metrics',
                        'toast','count','modalError','dialogTitle']) $(name).replaceChildren();
    for (const name of ['password','question','filter','username']) $(name).value = '';
    $('who').removeAttribute('title');
    $('org').removeAttribute('title');
    $('toast').hidden = true;
    $('welcome').hidden = false;
    $('loginError').textContent = message || '';
    $('connect').disabled = false;
    $('username').focus();
  }
  $('logout').onclick = async () => {
    const epoch = identity;
    $('logout').disabled = true;
    let message = '';
    try { await post('/auth/logout', {}, {timeout:5000}); }
    catch { message = '本页已退出，未能确认服务器撤销登录凭证。'; }
    finally {
      if (epoch === identity) signout(message);
      $('logout').disabled = false;
    }
  };
  window.addEventListener('pagehide', () => { if (user || inflight.size) signout(); });
  $('login').onsubmit = async e => {
    e.preventDefault();
    if ($('connect').disabled) return;
    $('connect').disabled = true;
    $('loginError').textContent = '';
    try {
      const data = await post('/auth/login', {
        tenant_id:trimmed('tenant'), username:trimmed('username'), password:$('password').value
      });
      if (!data?.token || !data.user?.username) throw Error('登录信息不完整');
      ++identity;
      token = data.token; user = data.user;
      $('password').value = '';
      $('who').textContent = user.username;
      $('who').title = user.username;
      $('avatar').textContent = user.username[0];
      $('role').textContent = roles[user.role] || '成员';
      $('org').textContent = user.tenant_id + '　/　' + user.department_id;
      $('org').title = $('org').textContent;
      all('[data-admin]').forEach(b => b.hidden = !admin());
      $('welcome').hidden = true;
      $('workspace').hidden = false;
      newChat(false);
      loadSessions();
    } catch (ex) {
      if (ex.name !== 'AbortError') $('loginError').textContent = ex.message;
      $('password').value = '';
      $('password').focus();
    } finally {
      $('connect').disabled = false;
    }
  };
  $('connect').disabled = false;

  function selectPage(next) {
    menu(false);
    if ((next === 'users' || next === 'audit') && !admin()) return;
    ++listSeq;
    clearTimeout(poll);
    page = next;
    $('chat').hidden = next !== 'chat';
    $('listing').hidden = next === 'chat';
    all('nav button').forEach(b => {
      if (b.dataset.page === next) {
        $('crumb').textContent = b.textContent;
        b.setAttribute('aria-current', 'page');
      } else b.removeAttribute('aria-current');
    });
    highlightSession();
    if (next !== 'chat') {
      setupList();
      loadList();
    } else scrollChat();
  }
  for (const b of all('nav button')) b.onclick = () => selectPage(b.dataset.page);
  $('browse').onclick = () => selectPage('docs');
  function highlightSession() {
    for (const b of all('#recents button')) {
      if (page === 'chat' && Number(b.dataset.session) === activeSession) b.setAttribute('aria-current','true');
      else b.removeAttribute('aria-current');
    }
  }
  async function loadSessions() {
    const seq = ++sessionSeq;
    try {
      const rows = await api('/sessions');
      if (seq !== sessionSeq) return;
      $('recents').replaceChildren();
      if (!rows.length) $('recents').append(node('small','暂无历史会话'));
      for (const row of rows) {
        const button = btn(row.title || '会话 ' + row.id, () => openChat(row.id), '');
        button.title = row.title || date(row.created_at);
        button.dataset.session = refId(row.id);
        $('recents').append(button);
      }
      highlightSession();
    } catch (e) {
      if (seq !== sessionSeq) return;
      $('recents').replaceChildren(node('small', '读取失败，请刷新会话'));
      issue(e);
    }
  }
  $('syncSessions').onclick = loadSessions;
  function lockComposer() {
    $('ask').disabled = $('question').disabled = streaming || historyLoading;
    $('new').disabled = streaming;
  }
  function scrollChat() { $('timeline').scrollTop = $('timeline').scrollHeight; }
  function newChat(focus = true) {
    if (streaming) return;
    ++context;
    activeSession = null;
    historyLoading = false;
    $('question').value = '';
    $('greeting').hidden = false;
    $('messages').replaceChildren();
    lockComposer();
    selectPage('chat');
    $('timeline').scrollTop = 0;
    if (focus) $('question').focus();
  }
  $('new').onclick = () => newChat();
  for (const b of all('.suggestions button')) b.onclick = () => {
    $('question').value = b.textContent.trim();
    $('question').focus();
  };
  async function openChat(id) {
    if (streaming) { notify('请等待当前答复结束后再切换会话。'); return; }
    const seq = ++context;
    activeSession = id;
    selectPage('chat');
    $('question').value = '';
    $('greeting').hidden = true;
    historyLoading = true;
    lockComposer();
    $('messages').replaceChildren(node('p', '正在读取会话…', 'empty'));
    try {
      const turns = await api('/sessions/' + refId(id));
      if (seq !== context) return;
      $('messages').replaceChildren();
      for (const turn of turns) {
        const box = addMessage(turn.question);
        finish(box, turn);
      }
      if (!turns.length) $('messages').append(node('p', '暂无可读记录。', 'empty'));
      scrollChat();
    } catch (ex) {
      if (seq === context) { newChat(false); issue(ex); }
    } finally {
      if (seq === context) { historyLoading = false; lockComposer(); }
    }
  }
  function addMessage(question) {
    const item = node('article', null, 'exchange');
    const response = node('div', null, 'response');
    const brand = node('img');
    brand.src = 'north.svg'; brand.alt = ''; brand.width = 32; brand.height = 32;
    const box = node('div', null, 'message');
    response.append(brand, box);
    item.append(node('div', question, 'query'), response);
    $('messages').append(item);
    return box;
  }
  function finish(box, turn) {
    const title = line(node('strong', '北辰助手'), badge(turn.mode, modes[turn.mode] || turn.mode));
    if (turn.model && turn.model !== 'none') title.append(node('small',turn.model));
    if (turn.created_at) title.append(node('small',date(turn.created_at)));
    box.replaceChildren(title, node('div',turn.answer,'answer'));
    if (turn.sources?.length) {
      const refs = node('div', null, 'citations');
      turn.sources.forEach((s, i) => {
        const d = node('details');
        d.append(node('summary', '[' + (i + 1) + ']　' + s.title + '　v' + s.version + ' · 片段 ' + s.ordinal),
                 node('div',s.quote,'quote'));
        refs.append(d);
      });
      box.append(refs);
    } else box.append(node('small', '本轮没有可展示的引用。'));
    const votes = node('div', null, 'votes');
    const id = turn.turn_id || turn.id;
    let helpful = turn.helpful;
    const style = () => {
      yes.setAttribute('aria-pressed', String(helpful === true));
      no.setAttribute('aria-pressed', String(helpful === false));
    };
    const rate = async value => {
      yes.disabled = no.disabled = true;
      try {
        await post('/feedback', {turn_id:id, helpful:value});
        helpful = value;
        style();
        notify('已记录反馈');
      } catch (ex) { issue(ex); }
      finally { yes.disabled = no.disabled = false; }
    };
    const yes = btn('有帮助', () => rate(true));
    const no = btn('没帮助', () => rate(false));
    style();
    if (id) votes.append(yes, no);
    votes.append(btn('申请协助', () => ticketDialog(turn.question)));
    box.append(votes);
  }
  $('question').onkeydown = e => {
    if (!e.isComposing && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      $('composer').requestSubmit();
    }
  };
  $('composer').onsubmit = async e => {
    e.preventDefault();
    if (historyLoading || streaming || !user) return;
    const question = $('question').value.trim();
    if (!question) { notify('请输入问题',true); return; }
    const seq = context;
    const body = {question};
    if (activeSession != null) body.session_id = activeSession;
    streaming = true;
    lockComposer();
    $('greeting').hidden = true;
    $('question').value = '';
    const box = addMessage(question);
    const answer = node('div', '正在检索部门文档…', 'answer loading');
    box.append(line(node('strong','北辰助手'), badge('processing','生成中 · 待复核')),answer);
    scrollChat();
    let text = '';
    try {
      const turn = await post('/chat', body, {timeout:180000, onEvent:chunk => {
        if (seq !== context) return;
        const pane = $('timeline');
        const nearEnd = pane.scrollHeight - pane.scrollTop - pane.clientHeight < 90;
        text += chunk;
        answer.textContent = text;
        if (nearEnd) scrollChat();
      }});
      if (seq !== context) return;
      activeSession = turn.session_id;
      finish(box, {...turn, question});
      loadSessions();
      scrollChat();
    } catch (ex) {
      if (seq !== context) return;
      box.replaceChildren(node('p',ex.message,'answer'));
      $('question').value = question;
      issue(ex);
    } finally {
      if (seq === context) {
        streaming = false;
        lockComposer();
        if (page === 'chat' && !$('popup').open && innerWidth > 740) $('question').focus();
      }
    }
  };
  $('help').onclick = () => ticketDialog($('question').value);
  Object.assign(delivery, {disabled:'未启用投递', legacy:'历史记录'});
  const sections = {
    docs: {
      endpoint:'/documents', heading:'知识库文档', intro:'仅检索本部门的可用版本。处理中的文档会自动刷新状态。',
      action:'上传文档', open:uploadDialog, allow:reviewer, icon:'upload',
      placeholder:'搜索文档标题', match:r => r.title, group:r => r.status,
      groups:['ready','queued','processing','failed','retired'],
      columns:['文档标题','版本','状态','片段数','上传时间','操作'],
      cells:r => [pair(r.title,r.error,true),'v' + r.version,badge(r.status),fmt(r.chunk_count),date(r.created_at),
        reviewer() && r.status !== 'retired' ? btn('撤下', () => retire(r),'text danger') : '—'],
      empty:'本部门还没有文档，审核员或管理员可上传资料。'
    },
    tickets: {
      endpoint:'/requests', heading:'工单申请', intro:'本地批准和下游送达分别记录。申请人不能审核自己的工单。',
      action:'发起申请', open:() => ticketDialog(''), allow:() => true,
      placeholder:'搜索编号、摘要或申请人', match:r => [r.id,r.summary,r.username].join(' '), group:r => r.status,
      groups:['pending','approved','rejected'],
      columns:['申请与摘要','申请人','审核状态','下游投递','申请时间','操作'],
      cells:r => [pair(r.summary, '申请 #' + r.id),r.username,badge(r.status),
        r.delivery ? badge(r.delivery === 'ready' ? 'pending' : r.delivery, delivery[r.delivery] || r.delivery) : '—',
        date(r.created_at), reviewer() && r.status === 'pending' && r.username !== user.username ?
          line(btn('批准', () => decide(r, true)), btn('拒绝', () => decide(r, false), 'text danger')) : '—'],
      empty:'还没有工单申请。需要人工核实时可发起申请。'
    },
    users: {
      endpoint:'/users', heading:'租户成员', intro:'管理员按租户维护账号。文档和工单权限按所在部门分配。',
      action:'添加成员', open:userDialog, allow:admin,
      placeholder:'搜索用户名或部门', match:r => [r.username,r.department_id].join(' '), group:r => r.role,
      groups:['member','reviewer','admin'],
      columns:['用户名','部门','角色','状态','操作'],
      cells:r => [pair(r.username, '#' + r.id),r.department_id,roles[r.role],badge(r.active ? 'active' : 'frozen'),
        r.id === user.id ? '当前账号' : btn(r.active ? '停用' : '启用', () => toggleUser(r), r.active ? 'text danger' : 'text')],
      empty:'暂无成员。'
    },
    audit: {
      endpoint:'/audit', heading:'审计事件', intro:'核对近期事件、操作人和业务记录编号。时间按当前设备所在时区显示。',
      allow:() => false, placeholder:'搜索操作人、部门、事件或对象', match:r => [r.username,r.department_id,r.action,r.object_id].join(' '),
      columns:['事件编号','操作人','事件','对象编号','时间'],
      cells:r => ['#' + r.id,pair(r.username,r.department_id),r.action,r.object_id ?? '—',date(r.created_at)],
      empty:'暂无可查事件。'
    },
    stats: {
      endpoint:'/stats', heading:'部门运行概览', intro:'统计仅反映当前部门。使用刷新按钮获取最新数据。',
      action:'测试模型连接', open:probeDialog, allow:admin, icon:'stats'
    }
  };
  function setupList() {
    const cfg = sections[page];
    records = [];
    $('records').replaceChildren(node('p','正在加载…','empty'));
    $('metrics').replaceChildren();
    $('listing').scrollTop = 0;
    $('heading').textContent = cfg.heading;
    $('description').textContent = cfg.intro;
    $('action').hidden = !cfg.allow();
    $('action').onclick = cfg.open || null;
    $('action').replaceChildren(icon(cfg.icon || 'plus'), cfg.action || '');
    $('tools').hidden = !cfg.columns;
    $('filter').value = '';
    $('filter').placeholder = cfg.placeholder || '';
    $('count').textContent = '';
    $('scope').hidden = !cfg.groups;
    $('scope').replaceChildren(new Option('全部' + (page === 'users' ? '角色' : '状态'), ''));
    for (const value of cfg.groups || []) $('scope').append(new Option(statuses[value] || roles[value], value));
    $('reload').disabled = false;
  }
  async function loadList() {
    if (page === 'chat' || !user) return;
    const seq = ++listSeq;
    const cfg = sections[page];
    clearTimeout(poll);
    $('reload').disabled = true;
    try {
      const result = await api(cfg.endpoint);
      if (seq !== listSeq) return;
      if (page === 'stats') { showStats(result); return; }
      records = result;
      renderTable();
      const needsRefresh = (page === 'docs' && records.some(r => ['queued','processing'].includes(r.status))) ||
        (page === 'tickets' && records.some(r => ['leased','ready'].includes(r.delivery)));
      if (needsRefresh) poll = setTimeout(() => {
        if (seq === listSeq && !document.hidden && !$('popup').open) loadList();
      }, 4500);
    } catch (ex) {
      if (seq !== listSeq) return;
      records = [];
      $('count').textContent = '';
      $('metrics').replaceChildren();
      $('records').replaceChildren(node('p',ex.message,'empty'));
      issue(ex);
    } finally {
      if (seq === listSeq) $('reload').disabled = false;
    }
  }
  $('reload').onclick = loadList;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !$('popup').open && ['tickets','docs'].includes(page)) loadList();
  });
  function renderTable() {
    const cfg = sections[page];
    if (!cfg?.columns) return;
    const query = $('filter').value.trim().toLowerCase(), group = $('scope').value;
    const visible = records.filter(r => (!group || group === cfg.group(r)) &&
      (!query || String(cfg.match(r)).toLowerCase().includes(query)));
    $('count').textContent = visible.length + ' / ' + records.length + ' 条';
    $('records').replaceChildren();
    if (!visible.length) {
      const empty = node('div', null, 'empty');
      empty.append(icon(page), node('p', records.length ? '没有匹配的记录，请修改筛选条件。' : cfg.empty));
      $('records').append(empty);
      return;
    }
    const table = node('table'), head = table.createTHead().insertRow(), body = table.createTBody();
    table.setAttribute('aria-label',cfg.heading);
    for (const column of cfg.columns) {
      const cell = node('th',column);
      cell.scope = 'col';
      head.append(cell);
    }
    for (const record of visible) {
      const row = body.insertRow();
      row.dataset.id = String(record.id);
      cfg.cells(record).forEach((content,i) => {
        const cell = row.insertCell();
        cell.dataset.label = cfg.columns[i];
        cell.append(content ?? '—');
      });
    }
    $('records').append(table);
  }
  $('filter').oninput = $('scope').onchange = renderTable;
  function showStats(info) {
    const positive = Number(info.positive || 0), total = positive + Number(info.negative || 0);
    const currency = Number(info.cost ?? 0).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:6});
    $('metrics').replaceChildren();
    for (const [label,value] of [['可用文档',fmt(info.documents)],['累计提问',fmt(info.questions)],
                                [reviewer() ? '待审核申请' : '本人待审申请',fmt(info.pending)],['估算费用（元）',currency]]) {
      const card = node('div',null,'metric');
      card.append(node('small',label),node('strong',value));
      $('metrics').append(card);
    }
    const feedback = node('div',null,'block');
    feedback.append(node('h3','回答反馈'),node('p',total ? '有帮助 ' + fmt(positive) + ' 次　·　没帮助 ' +
      fmt(info.negative) + ' 次　·　好评率 ' + (100*positive/total).toFixed(1) + '%' : '还没有反馈，暂不计算好评率。'));
    if (total) {
      const progress = node('progress');
      progress.setAttribute('aria-label','好评率');
      progress.max = total;
      progress.value = positive;
      feedback.append(progress);
    }
    const usage = node('div',null,'block');
    usage.append(node('h3','模型与用量'),
      node('p','服务 ' + info.provider + '　·　模型 ' + (info.model || '未启用')),
      node('p','输入 ' + fmt(info.input_tokens) + ' tokens　·　输出 ' + fmt(info.output_tokens) + ' tokens'),
      node('p','费用按已配置的单价和记录的用量估算。请以供应商账单为准。'));
    $('records').replaceChildren(feedback,usage);
  }

  // 弹窗一次只提交一个操作。失败时保留输入，重试工单时复用幂等键。
  function input(id, label, type, attrs = {}) {
    const wrap = node('label',label), el = node(['textarea','select'].includes(type) ? type : 'input');
    if (el.tagName === 'INPUT') el.type = type;
    Object.assign(el, {id,required:true}, attrs);
    wrap.append(el);
    return wrap;
  }
  function dialog(title, fields, action, save, danger = false) {
    $('dialogTitle').textContent = title;
    $('fields').replaceChildren(...fields);
    $('modalError').textContent = '';
    $('confirm').textContent = action;
    $('confirm').classList.toggle('danger',danger);
    const epoch = identity;
    const busy = active => {
      for (const id of ['confirm','dismiss','cancel']) $(id).disabled = active;
      for (const el of all('#fields input,#fields textarea,#fields select')) el.readOnly = active;
    };
    busy(false);
    $('modalForm').onsubmit = async e => {
      e.preventDefault();
      if ($('confirm').disabled) return;
      busy(true);
      $('modalError').textContent = '';
      try {
        const message = await save();
        if (epoch !== identity) return;
        $('popup').close();
        if (message) notify(message);
      } catch (ex) {
        if (epoch === identity) $('modalError').textContent = ex.message;
      } finally {
        if (epoch === identity) busy(false);
      }
    };
    $('popup').showModal();
    $('fields').querySelector('input,textarea')?.focus();
  }
  $('cancel').onclick = $('dismiss').onclick = () => $('popup').close();
  $('popup').oncancel = event => { if ($('confirm').disabled) event.preventDefault(); };
  $('popup').onclose = () => {
    $('fields').replaceChildren();
    $('modalForm').onsubmit = null;
    if (user && page !== 'chat') loadList();
  };
  function uploadDialog() {
    dialog('上传文档', [
      node('p','上传到 ' + user.department_id + ' 部门。同名文档会生成新版本，处理完成后生效。'),
      input('subject','文档标题','text',{maxLength:100,placeholder:'例如 差旅报销办法'}),
      input('file','选择文件','file',{accept:'.txt,.md,.pdf,.docx'}),
      node('small','支持 UTF-8 TXT、Markdown、含文字的 PDF 和 DOCX。单个文件不超过 5 MiB。请先确认资料可交由已配置的模型处理。')
    ], '开始处理', async () => {
      const file = $('file').files[0];
      if (!file || !file.size || file.size > 5242880 || !/\.(txt|md|pdf|docx)$/i.test(file.name)) {
        throw Error('文件格式或大小不符合要求。');
      }
      const form = new FormData();
      form.append('title', trimmed('subject'));
      form.append('file',file);
      await post('/documents', form,{timeout:90000});
      $('filter').value = $('scope').value = '';
      return '已提交文档，请查看处理状态。';
    });
    $('file').onchange = () => {
      if (!$('subject').value.trim()) $('subject').value = ($('file').files[0]?.name || '').replace(/\.[^.]+$/,'').slice(0,100);
    };
  }
  function retire(row) {
    dialog('撤下文档',[node('p','确定撤下《' + row.title + '》v' + row.version + '？撤下后不可检索该版本，旧版不会自动恢复。')],
      '确认撤下', async () => {
        await api('/documents/' + refId(row.id),{method:'DELETE'});
        if (activeSession && !streaming) {
          ++context;
          activeSession = null;
          historyLoading = false;
          $('messages').replaceChildren();
          $('greeting').hidden = false;
          $('question').value = '';
          lockComposer();
        }
        return '已撤下文档';
      }, true);
  }
  function ticketDialog(question) {
    dialog('申请人工协助', [
      node('p','请求将提交给本部门审核员。请勿填写密码、密钥或未经授权的敏感信息。'),
      input('summary','申请摘要','textarea',{maxLength:500,rows:4,placeholder:'说明需要核实的事项',value:String(question || '').slice(0,500)})
    ], '提交申请', async () => {
      const summary = trimmed('summary');
      if (!ticketKeys.has(summary)) {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        ticketKeys.set(summary, [...bytes].map(x => x.toString(16).padStart(2,'0')).join(''));
      }
      await post('/requests', {summary,key:ticketKeys.get(summary)});
      ticketKeys.delete(summary);
      if (page !== 'tickets') selectPage('tickets');
      else $('filter').value = $('scope').value = '';
      return '申请已提交';
    });
  }
  function decide(row, approve) {
    const name = approve ? '批准' : '拒绝';
    dialog(name + '申请 #' + row.id,[node('p',row.username + ' 提交的申请'),node('strong',row.summary),
      node('p',approve ? '批准后会记录本地审批结果，外部送达请另行核对投递状态。' : '拒绝后本次申请将结束。')],
      '确认' + name,async () => {
        await post('/requests/' + refId(row.id) + (approve ? '/approve' : '/reject'), {});
        return '已' + name + '申请';
      }, !approve);
  }
  function userDialog() {
    const name = {minLength:3,maxLength:40,pattern:'[a-z0-9_\\-]{3,40}',autocomplete:'off',spellcheck:false};
    const role = input('userRole','角色','select');
    for (const value of ['member','reviewer','admin']) role.lastChild.append(new Option(roles[value], value));
    dialog('添加租户成员',[
      node('small','用户名和部门标识均为 3～40 位小写字母、数字、下划线或短横线。管理员可维护整个租户的成员。'),
      input('newName','用户名','text',name),
      input('newDept','部门标识','text',{...name,value:user.department_id}),
      role,
      input('newPassword','登录密码','password',{minLength:12,maxLength:128,autocomplete:'new-password',placeholder:'12～128 位'})
    ], '创建账号',async () => {
      await post('/users',{username:trimmed('newName'),password:$('newPassword').value,
        role:$('userRole').value,department_id:trimmed('newDept')});
      $('filter').value = $('scope').value = '';
      return '已创建成员，请通过安全渠道交付凭证。';
    });
  }
  function toggleUser(row) {
    const action = row.active ? '停用' : '启用';
    dialog(action + '成员账号',[node('p','即将' + action + ' ' + row.username + ' 在 ' + row.department_id + ' 部门的账号。')],
      '确认' + action, async () => {
        await api('/users/' + refId(row.id),{method:'PATCH',data:{active:!row.active}});
        return '账号已' + action;
      }, row.active);
  }
  function probeDialog() {
    dialog('测试模型连接',[node('p','本次检查可能向已配置的模型服务发出请求并产生费用。请确认已获授权。')],
      '确认测试', async () => {
        const result = await post('/models/probe', {}, {timeout:150000});
        if (!result.ok) throw Error(result.detail || '模型连接检查未通过');
        return result.detail || '模型连接检查成功';
      });
  }
})();
