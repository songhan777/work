const {spawn,execFileSync}=require('node:child_process');
const {writeFileSync,existsSync,openSync,closeSync}=require('node:fs');
const assert=require('node:assert/strict');
const bin=(process.env.GUIDE_DBPKG || './dbpkg')+'/node_modules/@embedded-postgres/windows-x64/native/bin/';
const run=(exe,...args)=>execFileSync(exe,args,{stdio:'inherit',windowsHide:true,timeout:35000});
const node=(...args)=>run(process.execPath,...args);
const pw=require('node:crypto').randomBytes(32).toString('hex');
Object.assign(process.env,{PORT:'37949',HOST:'127.0.0.1',NODE_ENV:'test',
 JWT_SECRET:require('node:crypto').randomBytes(32).toString('hex'),
 DATABASE_URL:'postgresql://shop:'+pw+'@127.0.0.1:55448/postgres'});
const dir=(process.env.GUIDE_DBROOT || '.')+'/db'+Date.now();
writeFileSync(dir+'.pw',pw);
run(bin+'initdb.exe','-U','shop','-D',dir,'--locale=C','--encoding=UTF8','--auth=scram-sha-256','--pwfile='+dir+'.pw');
run(bin+'pg_ctl.exe','-D',dir,'-l',dir+'.log','-o','-h 127.0.0.1 -p 55448','-w','start');
(async()=>{
 let app;
 try{
 node('node_modules/prisma/build/index.js','migrate','deploy');
 node('scripts/seed.cjs');
 const apiPw=require('node:crypto').randomBytes(32).toString('hex');
 process.env.GUIDE_ROLE_PW=apiPw;
 const inDb=(text)=>node('-e',`
   const fs=require('node:fs'), db=new (require('@prisma/client').PrismaClient)();
   (async()=>{try{ ${text} }finally{await db.$disconnect()}})()`);
 const grant=`for(const q of fs.readFileSync('examples/ops/grant-api.sql','utf8').split(';'))
    if(q.trim())await db.$executeRawUnsafe(q)`;
 inDb(`await db.$executeRawUnsafe("CREATE ROLE shop_api LOGIN PASSWORD '"+process.env.GUIDE_ROLE_PW+"'");
   ${grant}
   const [p]=await db.$queryRawUnsafe(\`SELECT has_column_privilege('shop_api','"User"','passwordHash','SELECT') AS secret,
   has_table_privilege('shop_api','"Order"','DELETE') AS del, has_column_privilege('shop_api','"Product"','priceCents','UPDATE') AS price\`);
   if(Object.values(p).some(Boolean))throw Error('excess privilege');`);
 delete process.env.GUIDE_ROLE_PW;
 const log=openSync(dir+'.api.log','w');
 app=spawn(process.execPath,['dist/main.js'],{stdio:['ignore',log,log],windowsHide:true,
   env:{...process.env,NODE_ENV:process.env.GUIDE_EXTRAS?'development':'test',
        DATABASE_URL:'postgresql://shop_api:'+apiPw+'@127.0.0.1:55448/postgres'}});
 closeSync(log);
 const get=(route)=>fetch('http://127.0.0.1:37949/'+route,{redirect:'error',headers:{connection:'close'},signal:AbortSignal.timeout(4000)});
 for(let i=0;i<50;i++){
    await new Promise(r=>setTimeout(r,150));
    if(app.exitCode!==null)throw Error('API 未能启动');
    if((await get('health/ready').catch(()=>null))?.ok)break;
    if(i===49)throw Error('API 未就绪');
 }
 inDb(`await db.$executeRawUnsafe('REVOKE SELECT ON "Order" FROM shop_api')`);
 assert.equal((await get('health/ready')).status,503);
 assert.equal((await get('health/live')).status,200);
 inDb(grant);
 assert.equal((await get('health/ready')).status,200);
 console.log('Access boundaries OK, readiness 200 -> 503 -> 200, liveness 200');
 if(process.env.GUIDE_EXTRAS){
   for(const route of ['docs','docs-json','docs-yaml'])assert.equal((await get(route)).status,200);
   const all=(await (await get('metrics')).text()).split('\n').filter(l=>l.startsWith('shop_http_duration_seconds_count{')&&l.includes('route="/orders"'));
   assert.equal(all.length,12);assert.ok(all.every(l=>l.endsWith(' 0')));
   console.log('OpenAPI endpoints, 12 histogram counts before traffic OK');
 }
 const {readFileSync}=require('node:fs');
 const diag=readFileSync('examples/ops/lock-waits.sql','utf8');
 inDb(`
   const q=${JSON.stringify(diag)};
   const row=await db.product.findFirstOrThrow();
   await db.$transaction(async tx=>{
     const [holder]=await tx.$queryRawUnsafe('SELECT pg_backend_pid() AS pid FROM "Product" WHERE sku=$1 FOR UPDATE',row.sku);
     const wait=db.product.update({where:{sku:row.sku},data:{stock:row.stock}}).then(()=>true);
     let found=false;
     for(let n=0;n<30&&!found;n++){
       await new Promise(resolve=>setTimeout(resolve,50));
       const rows=await db.$queryRawUnsafe(q);
       found=rows.some(r=>r.wait_event_type==='Lock'&&r.blocked_by.includes(holder.pid));
     }
     if(!found)throw Error('pg_stat_activity query');
     console.log('pg_stat_activity observed lock and correct blocker');
     global.pending=wait;
   });
   await global.pending;
 `);
 node('--test','scripts/smoke.test.cjs');
 if(existsSync('scripts/race.mjs'))node('scripts/race.mjs');
 const [business,plan]=await Promise.all([import('./business.mjs'),import('./plan.mjs')]);
 const sqls=[...business.default,...plan.default].flatMap(c=>c.sections.flatMap(s=>s.blocks)).filter(x=>x.lang==='sql');
 const getQuery=prefix=>JSON.stringify(sqls.find(x=>x.file.startsWith(prefix)).text);
 inDb(`
   const race=await db.$queryRawUnsafe(${getQuery('核验本地实验数据')});
   if(race.length!==1||race[0].stock!==0||race[0].orders!==1n||race[0].events!==1n) throw Error('race SQL');
   const active=await db.$queryRawUnsafe(${getQuery('db/waiting')});
   const reserve=${getQuery('db/reserve')};
   let rollback=false;
   try{await db.$transaction(async tx=>{
     const dec=async(qty,price)=>tx.$queryRawUnsafe(reserve,'TEA-01',qty,price);
     for(const [qty,price] of [[0,2500],[1,2400],[11,2500]])if((await dec(qty,price)).length)throw Error('bad reserve');
     if((await dec(1,2500))[0].stock!==9)throw Error('reserve');
     throw Error('expected rollback');
   })}catch(e){if(e.message!=='expected rollback')throw e; rollback=true}
   if(!rollback||(await db.product.findUnique({where:{sku:'TEA-01'}})).stock!==10)throw Error('rollback');
   console.log('Race reconciliation, transaction list, stock predicate and rollback OK');
 `);
 if(existsSync('scripts/lock-drill.cjs')){
   for(const ms of [800,400,800,400,800,400])node('scripts/lock-drill.cjs',String(ms));
   if(existsSync('examples/ops/order-health.sql'))node('-e',`
     const db = new (require('@prisma/client').PrismaClient)();
     const sql = require('node:fs').readFileSync('examples/ops/order-health.sql','utf8');
     (async()=>{try{
       const [backlog,inconsistent]=sql.split(';').filter(s=>s.trim());
       const result=await db.$queryRawUnsafe(backlog);
       if(result[0].unsent!==20n)throw Error('outbox count');
       const age=Number(result[0].oldest_unsent_seconds);
       if(!(age>=0 && age<900))throw Error('outbox age '+age);
       if((await db.$queryRawUnsafe(inconsistent)).length)throw Error('event mismatch');
       const [a,b,c]=await db.outbox.findMany({take:3});
       const hits=await db.$transaction(async tx=>{
         await tx.outbox.delete({where:{id:a.id}});
         await tx.outbox.update({where:{id:b.id},data:{orderId:c.orderId}});
         let hits;
         for(const zone of ['UTC','Asia/Shanghai','America/New_York']){
           await tx.$executeRawUnsafe("SET LOCAL TIME ZONE '"+zone+"'");
           hits=await tx.$queryRawUnsafe(inconsistent);
           const [row]=await tx.$queryRawUnsafe(backlog);
           if(Math.abs(Number(row.oldest_unsent_seconds)-age)>5||hits.map(x=>x.created_events).sort().join()!=='0,0,2')throw Error('Timezone: '+zone);
         }
         await tx.outbox.create({data:a});
         await tx.outbox.update({where:{id:b.id},data:{orderId:b.orderId}});
         return hits;
       });
       if(hits.map(x=>x.created_events).sort().join()!= '0,0,2'||(await db.$queryRawUnsafe(inconsistent)).length)throw Error('SQL anomaly');
       console.log('SQL checks: 20 unsent, age',age,'s; injected 2 missing, 1 duplicate, restored 0 inconsistent');
     }finally{await db.$disconnect()}})();
   `);
 }
 if(existsSync('jest.config.cjs')){
   process.env.TEST_TOKEN=execFileSync(process.execPath,['scripts/token.cjs'],{windowsHide:true,encoding:'utf8'}).trim();
   node('node_modules/jest/bin/jest.js','--runInBand','--coverage');
 }
 if(process.env.GUIDE_EXTRAS){
   const m=(await (await get('metrics')).text()).split('\n');
   function count(code){return Number(m.find(l=>l.startsWith('shop_http_duration_seconds_count{')&&l.includes('route="/orders"')&&l.includes('status="'+code+'"'))?.split(' ').at(-1))}
   assert.ok(count(201)>=21 && count(409)>=4 && count(401)>=2);
   assert.ok(m.some(l=>l.startsWith('shop_http_duration_seconds_bucket{') && l.includes('le="0.3"') && l.includes('status="201"')));
   console.log('Histogram sample check',{ok:count(201),conflict:count(409),unauthorized:count(401)});
 }
 if(process.env.GUIDE_K6)execFileSync(process.execPath,['scripts/replay.cjs'],{stdio:'inherit',windowsHide:true,timeout:100000});
 inDb(`
   const q=fs.readFileSync('examples/db/order-history.sql','utf8');
   const page=q.replace('EXPLAIN (ANALYZE, BUFFERS)','');
   const rows=await db.$queryRawUnsafe(page);
   const last=rows.at(-1);
   const next=page.replaceAll('--  ','  ').replace('2026-10-01 12:00:00.123',last.createdAt.toISOString().replace('T',' ').slice(0,23)).replace('00000000-0000-4000-8000-000000000002',last.id);
   const keys=async()=>[...rows,...await db.$queryRawUnsafe(next)].map(r=>r.id);
   const before=await keys();
   if(before.length!==await db.order.count()||new Set(before).size!==before.length)throw Error('paging');
   await db.$queryRawUnsafe(q);
   await db.$executeRawUnsafe(fs.readFileSync('examples/db/order-history-index.sql','utf8'));
   await db.$queryRawUnsafe(q);
   if((await keys()).join()!==before.join())throw Error('index broke sort');
   console.log('EXPLAIN, CONCURRENTLY and cursor checks OK',before.length);
 `);
 }finally{
 if(app)app.kill();
 run(bin+'pg_ctl.exe','-D',dir,'-m','fast','-w','stop');
 }
})();
