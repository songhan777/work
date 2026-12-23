(()=>{
 const el=id=>document.getElementById(id),target=el('replay'),line=el('ops-range'),slider=el('ops-fail');
 const series=JSON.parse(target.querySelector('.sim').dataset.series);
 const buttons=Array.from(target.querySelectorAll('[data-minute]'));
 const fmt=n=>n.toLocaleString('en-US');
 const events=[
 [0,'观察基线','旧版近 5 分钟共 500 笔，未出现系统失败。开始 5% 灰度，持续对照新旧版本。'],
 [1,'等待中','灰度组 10 笔有 8 笔失败，旧版 190 笔均成功。立即停扩量并启动回退，无需等全站告警。'],
 [2,'等待中','影响限于灰度流量，按 P2 接手。确认旧版容量与回退路径，查订单写入和支付状态。'],
 [4,'等待中','库存查询超时配置从 600 毫秒误改为 60 毫秒。保留配置差异与追踪号，继续回退。'],
 [6,'告警中','错误率已连续 5 分钟超过 1%。通知关联到正在处理的事件，确认回退进度，不重复派单。'],
 [8,'告警中','旧版已接管全部流量。窗口仍包含回退前的失败记录，按请求时间和版本核对新提交。'],
 [12,'告警解除','窗口错误率降至 0.8%。剩余 8 笔失败来自旧窗口，继续核账和观察，暂不关闭事件。'],
 [13,'恢复观察','近 5 分钟未出现新的系统失败。核验支付、订单、库存与审计记录，继续观察至 10:23。'],
 [23,'业务签收','回退后 15 分钟内 3,000 笔成功，P95 为 620 毫秒，64 笔失败均已核清。新版保持冻结，整改后重新评审。']
 ];
 function render(){
  const m=Number(line.value),[total,errors]=series[m],ratio=100*errors/total,at='10:'+String(m).padStart(2,'0');
  const [,phase,note]=events.filter(([t])=>t<=m).at(-1);
  el('ops-alert').textContent=phase;
  el('ops-alert').dataset.state=m>0&&m<12?'warning':'normal';
  el('ops-time').textContent=at;line.setAttribute('aria-valuetext',at);
  target.querySelector('output').textContent=at;
  el('ops-count').textContent=fmt(errors)+' / '+fmt(total);el('ops-rate').textContent=ratio.toFixed(2)+'%';
  el('ops-action').textContent=note;
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.minute)===m)));
  const dot=target.querySelector('.play-cursor circle');
  dot.setAttribute('cx',67+m*32);dot.setAttribute('cy',222-ratio*40);
  target.querySelector('.play-cursor path').setAttribute('d','M'+(67+m*32)+' 37V224')
 }
 function budget(){
  const f=+slider.value,rest=1000-f;
  el('failed-label').textContent=fmt(f);slider.setAttribute('aria-valuetext',fmt(f)+' 笔');
  el('ops-availability').textContent='成功率 '+((1000000-f)/10000).toFixed(4).replace(/0$/,'')+'%';
  el('ops-left').textContent=rest>0?'还可容纳 '+fmt(rest)+' 笔失败':rest===0?'刚好达标，预算已用尽':'已超出 '+fmt(-rest)+' 笔，未达标';
  el('ops-left').parentNode.dataset.state=f>=800?'warning':'normal';
  el('ops-budget-action').textContent='预算已使用 '+(f/10).toFixed(1).replace(/\.0$/,'')+'%。'+(f>=1000?'暂停普通发布，优先恢复可靠性。':f>=800?'收紧非必要变更，复核高风险依赖。':'满足灰度条件后可按计划发布。')
 }
 line.addEventListener('input',render);slider.addEventListener('input',budget);
 buttons.forEach(btn=>btn.onclick=()=>{line.value=btn.dataset.minute;render()});
 render();budget();
 window.addEventListener('pageshow',()=>{render();budget()})
})();
