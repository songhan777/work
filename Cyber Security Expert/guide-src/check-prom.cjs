'use strict';
// node guide-src/check-prom.cjs  (Node 22+, PROMTOOL and PROMETHEUS point to matching 3.x binaries or use PATH)
// --unit-only runs offline tests. Default adds loopback scraping; --soak waits for real 5m timers and recovery.
// --notify runs the local webhook test with ALERTMANAGER and AMTOOL on PATH or set to absolute paths.
// --export writes the checked rules, tests and P95 query to a new directory under .validation.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process'),http=require('node:http');
const {setTimeout:delay}=require('node:timers/promises');
const html=fs.readFileSync(path.join(__dirname,'..','network-security-expert-guide.html'),'utf8');
function get(id){
 const pos=html.indexOf('id="'+id+'"');
 assert(pos!==-1,id);
 const m=html.slice(pos,html.indexOf('</details>',pos)).match(/<pre\b[^>]*><code>([\s\S]*?)<\/code><\/pre>/);
 assert(m,id);
 return m[1].replace(/<\/?span\b[^>]*>/g,'').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&amp;','&').replace(/\r\n?/g,'\n');
}
const bin=name=>{
 const n=name+(process.platform==='win32'?'.exe':'');
 const local=path.join(__dirname,'.validation',n);
 return process.env[name.toUpperCase()]?path.resolve(process.env[name.toUpperCase()]):fs.existsSync(local)?local:n;
};
const work=fs.mkdtempSync(path.join(__dirname,'.prom-test-'));
function save(name,txt){fs.writeFileSync(path.join(work,name),txt,'utf8')}
const opts={cwd:work,windowsHide:true};
function run(name,...args){
 const res=spawnSync(bin(name),args,{...opts,encoding:'utf8',timeout:45000});
 if(res.error)throw res.error;
 console.log('$',name,...args,'\n'+(args[0]==='--version'?res.stdout.split('\n')[0]:res.stdout.trim()));
 if(res.stderr)console.log(res.stderr);
 assert.equal(res.status,0,name+' '+args.join(' '));
 return res.stdout;
}
const check=(...args)=>run('promtool',...args);
function files(){
 const tool=check('--version'),server=run('prometheus','--version');
 const version=s=>s.match(/version (3\.\d+\.\d+)/)[1];
 assert.equal(version(tool),version(server));
 save('orders.rules.yml',get('orders-rules'));
 save('orders.test.yml',get('orders-tests'));
 save('audit.rules.yml',get('code-11'));
 check('check','rules','orders.rules.yml','audit.rules.yml');
 check('test','rules','orders.test.yml');
 console.log('orders unit tests:',get('orders-tests').match(/^  - name:/gm).length,'scenarios,',get('orders-tests').match(/\beval_time:/g).length,'assertions');
}
function cleanup(){
 if(path.dirname(work)===__dirname&&/^\.prom-test-[\w-]+$/.test(path.basename(work)))fs.rmSync(work,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}

function moreChecks(){
 const query=get('orders-hist');
 // Use two instances, so summing per-instance quantiles would be caught.
 const tests=[];
 for(const [name,counts,expected] of [
   ['normal',[[50,50,50,50],[30,50,50,50]],0.7],
   ['boundary',[[50,50,50,50],[30,45,50,50]],0.8],
   ['slow',[[30,45,50,50],[35,45,50,50]],1.2],
   ['capped-without-tail',[[30,45,null,50],[35,45,null,50]],0.8],
   ['no-observations',[[0,0,0,0],[0,0,0,0]],'NaN']
 ]){
   const input_series=counts.flatMap((row,i)=>row.map((n,j)=>n===null?null:{
    series:`orders_submit_duration_seconds_bucket{job="orders",instance="node-${i}",le="${['0.4','0.8','1.6','+Inf'][j]}"}`,
    values:'0+'+n+'x15'
   }).filter(Boolean));
   const exp_alerts=['slow','capped-without-tail'].includes(name)?[{exp_labels:{job:'orders',severity:'warning'},exp_annotations:{summary:'订单提交耗时超标'}}]:[];
   // Millisecond precision for display. For zero observations, verify the actual NaN via self-inequality.
   const expr=expected==='NaN'?'('+query+') != bool ('+query+')':'round(('+query+') * 1000)';
   tests.push({name,input_series,promql_expr_test:[{expr,eval_time:'15m',exp_samples:[{labels:'{job="orders"}',value:expected==='NaN'?1:expected*1000}]}],
     alert_rule_test:[{alertname:'OrdersLatencyHigh',eval_time:'15m',exp_alerts}]});
 }
 // Each step is one minute, with 4 increments in the left-open window.
 const values=[0,0],series=[[],[]],ratioTests=[];
 const ledger=JSON.parse(html.match(/data-series='(\[\[.*?\]\])'/)[1]);
 for(let m=-5;m<=23;m++){
  for(let j=0;j<2;j++)series[j].push(values[j]);
  if(m>=0){
   const end=series[0].length-1;
   // increase extrapolates at most one additional minute here, without going below zero.
   const [ok,err]=series.map(s=>{const first=s[end-4],delta=s[end]-first;return delta+Math.min(first,delta/4)});
   const p=(err/(err+ok));
   ratioTests.push({expr:'sum(orders:submissions:increase5m{result="error"}) / sum(orders:submissions:increase5m)',eval_time:(m+5)+'m',exp_samples:[{labels:'{}',value:p}]});
   const [n,e]=series.map(s=>s[end]-s[end-5]);
   assert.deepEqual(ledger[m],[n+e,e]);
  }
  const errors=m>=0&&m<8?8:0;
  values[1]+=errors;values[0]+=(m<0?100:200)-errors;
 }
 const input_series=series.map((s,i)=>({series:'orders_submissions_total{job="orders",result="'+(i?'error':'ok')+'"}',values:s.join(' ')}));
 tests.push({name:'all-24-replay-points',input_series,promql_expr_test:ratioTests});
 const extra={rule_files:['orders.rules.yml'],evaluation_interval:'1m',fuzzy_compare:true,tests};
 save('extra.test.yml',JSON.stringify(extra,null,2));
 check('test','rules','extra.test.yml');
 {
  save('audit.test.yml',get('audit-tests'));
  check('test','rules','audit.test.yml');
  console.log('audit unit tests:',get('audit-tests').match(/^  - name:/gm).length,'scenarios,',get('audit-tests').match(/\beval_time:/g).length,'assertions');
 }
 console.log('P95 5 cases, 24 independent ledger & PromQL comparisons PASS');
 if(process.argv.includes('--export')){
  const dest=path.join(__dirname,'.validation','suite');
  fs.mkdirSync(dest,{recursive:true});
  for(const name of ['orders.rules.yml','orders.test.yml','audit.rules.yml','audit.test.yml','extra.test.yml'])
   fs.copyFileSync(path.join(work,name),path.join(dest,name));
  fs.writeFileSync(path.join(dest,'orders-p95.promql'),query,'utf8');
  fs.copyFileSync(path.join(__dirname,'prometheus-tests.md'),path.join(dest,'README.md'));
  console.log('Exported to',dest)
 }
}
const listen=s=>new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',()=>resolve(s.address().port))});
const close=s=>new Promise(r=>s.close(r));
async function stop(child){
 if(child?.pid&&child.exitCode===null&&child.signalCode===null){
  const done=new Promise(r=>child.once('exit',r));child.kill();await done
 }
}
async function live(){
 const long=process.argv.includes('--soak');
 const notify=process.argv.includes('--notify');
 const messages=[];
 let healthy=false,count=0,error=0,logs='',problem,child,manager,am='',omitError=notify;
 const fixture=http.createServer((req,res)=>{
  if(notify&&req.url==='/webhook'&&req.method==='POST'){
   let body='';req.on('data',b=>body+=b);req.on('end',()=>{
    try{const msg=JSON.parse(body);messages.push(...msg.alerts);res.writeHead(200).end()}
    catch{res.writeHead(400).end()}
   });return
  }
  res.setHeader('Content-Type','text/plain; version=0.0.4; charset=utf-8');
  if(req.url==='/audit'){res.statusCode=healthy?200:503;res.end(healthy?'audit_heartbeat 1\n':'');return}
  count+=100;
  error+=healthy?0:2;
  const body=`# TYPE orders_submissions_total counter
orders_submissions_total{result="ok"} ${count-error}
orders_submissions_total{result="error"} ${error}
# TYPE orders_submit_duration_seconds histogram
orders_submit_duration_seconds_bucket{le="0.4"} ${count*0.80}
orders_submit_duration_seconds_bucket{le="0.8"} ${count*0.95}
orders_submit_duration_seconds_bucket{le="1.6"} ${count}
orders_submit_duration_seconds_bucket{le="+Inf"} ${count}
orders_submit_duration_seconds_count ${count}
orders_submit_duration_seconds_sum ${count*0.4}
`;
  res.end(omitError?body.replace(/^orders_submissions_total\{result="error"\}.*\n/m,''):body);
 });
 try{
 const mock=await listen(fixture),probe=http.createServer(),port=await listen(probe);
 await close(probe);
 const target='127.0.0.1:'+mock;
 if(notify){
  const reserve=http.createServer();
  am='127.0.0.1:'+await listen(reserve);await close(reserve);
  assert.notEqual(am,'127.0.0.1:'+port);
  save('alertmanager.yml',`route:
  receiver: loopback
  group_by: [alertname, job, result]
  group_wait: 1s
  group_interval: 2s
  repeat_interval: 30m
receivers:
  - name: loopback
    webhook_configs:
      - url: 'http://${target}/webhook'
        send_resolved: true
`);
  run('amtool','check-config','alertmanager.yml');
  manager=spawn(bin('alertmanager'),['--config.file=alertmanager.yml','--storage.path=amdata','--web.listen-address='+am,'--cluster.listen-address='],opts);
  manager.on('error',e=>problem=e);
  for(const pipe of [manager.stdout,manager.stderr])pipe.on('data',b=>logs=(logs+b).slice(-5000));
  await waitFor('Alertmanager /-/ready',20,async()=>(await fetch('http://'+am+'/-/ready',{signal:AbortSignal.timeout(2000)})).ok);
 }
 save('prometheus.yml',`global:
  scrape_interval: 1s
  scrape_timeout: 800ms
  evaluation_interval: 1s
rule_files: [orders.rules.yml, audit.rules.yml]
scrape_configs:
  - job_name: orders
    static_configs: [{targets: ['${target}']}]
  - job_name: shop-lab-audit
    metrics_path: /audit
    static_configs: [{targets: ['${target}']}]
`+(notify?`alerting:
  alertmanagers:
    - static_configs: [{targets: ['${am}']}]
`:''));
 check('check','config','prometheus.yml');
 const address='127.0.0.1:'+port;
 child=spawn(bin('prometheus'),['--config.file=prometheus.yml','--storage.tsdb.path=data','--web.listen-address='+address,'--storage.tsdb.retention.time=1h'],opts);
 child.on('error',e=>problem=e);
 for(const pipe of [child.stdout,child.stderr])pipe.on('data',b=>logs=(logs+b).slice(-5000));
 const api=async p=>{
  const r=await fetch('http://'+address+p,{signal:AbortSignal.timeout(3000)});
  if(!r.ok)throw Error(r.status+' '+p);
  if(!p.startsWith('/api/'))return r.text();
  const json=await r.json();assert.equal(json.status,'success');return json.data;
 };
 const query=async q=>(await api('/api/v1/query?query='+encodeURIComponent(q))).result;
 const value=async q=>Number((await query(q))[0]?.value[1]);
 async function waitFor(label,seconds,fn){
  const end=Date.now()+seconds*1000;let last;
  while(Date.now()<end){
   if(problem||(child&&child.exitCode!==null)||(manager&&manager.exitCode!==null))throw problem||Error('server stopped');
   try{if(await fn()){console.log('PASS',label,'at',count/100,'scrapes');return}}catch(e){last=e}
   await delay(850)
  }
  throw Error(label+' timed out '+(last||''))
 }
 await waitFor('server /-/ready',25,async()=>!!await api('/-/ready'));
 await waitFor('healthy orders, synthetic failed audit, P95=0.8 s',15,async()=>count>=300&&await value('up{job="orders"}')===1&&await value('up{job="shop-lab-audit"}')===0&&Math.abs(await value(get('orders-hist'))-0.8)<1e-8);
 const list=async()=>(await api('/api/v1/rules')).groups.flatMap(g=>g.rules);
 if(notify){
  const notice=status=>messages.find(a=>a.status===status&&a.labels.alertname==='OrdersResultSeriesMissing'&&a.labels.job==='orders'&&a.labels.result==='error'&&a.labels.severity==='warning'&&a.annotations.summary==='订单提交结果序列缺失');
  await waitFor('missing error counter -> webhook firing',140,()=>!!notice('firing'));
  omitError=false;
  await waitFor('restored error counter -> webhook resolved',100,()=>!!notice('resolved'));
  assert(notice('firing').fingerprint&&notice('firing').fingerprint===notice('resolved').fingerprint);
  console.log('PASS Alertmanager: same alert fingerprint and expected summary received on loopback');
  if(!long)return;
 }
 await waitFor('all 8 rule evaluations healthy, both warnings pending',135,async()=>{
  const rules=await list();
  const state=n=>rules.find(r=>r.name===n)?.state;
  return rules.length===8&&rules.every(r=>r.health==='ok'&&!r.lastError)&&state('OrdersSubmitFailureRateHigh')==='pending'&&state('AuditCollectorDown')==='pending'&&state('OrdersLatencyHigh')==='inactive'
 });
 console.log('LIVE',JSON.stringify((await list()).map(r=>[r.name,r.state||r.health])));
 const ratio=await value('sum(orders:submissions:increase5m{result="error"}) / sum(orders:submissions:increase5m)');
 assert(Math.abs(ratio-0.02)<1e-6,'live ratio '+ratio);
 if(long)await waitFor('both real alerts firing',380,async()=>(await list()).filter(r=>['OrdersSubmitFailureRateHigh','AuditCollectorDown'].includes(r.name)&&r.state==='firing').length===2);
 healthy=true;
 await waitFor('audit recovered',10,async()=>await value('up{job="shop-lab-audit"}')===1);
 await waitFor('audit alert inactive',45,async()=>(await list()).some(r=>r.name==='AuditCollectorDown'&&r.state==='inactive'));
 if(long)await waitFor('orders alert inactive and rule engines healthy',245,async()=>(await list()).every(r=>r.health==='ok'&&(r.type==='recording'||r.state==='inactive')));
 }catch(e){console.error(logs);throw e}
 finally{
  await stop(child);await stop(manager);
  fixture.closeAllConnections();await close(fixture)
 }
}
(async()=>{try{files();moreChecks();if(!process.argv.includes('--unit-only'))await live()}finally{cleanup()}})().catch(e=>{console.error(e);process.exitCode=1})
