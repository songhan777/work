// Standalone behavioral regression tests against an ephemeral loopback-only Uvicorn server.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const cp=require('node:child_process'),events=require('node:events'),readline=require('node:readline');
const py=path.join(path.dirname(process.execPath),'..','..','python','python.exe');
const proj=path.resolve(__dirname,'../FDE/example-project');
const data={passed:[],unexpected:[],expected403:0,dialogs:0};
const file=path.join(__dirname,'console-test.json');
const code=`
import os,sys,threading,secrets,tempfile,uvicorn,socket,json
from pathlib import Path
os.environ['JWT_SECRET']=secrets.token_hex(32)
from app.issue import issue
with tempfile.TemporaryDirectory(prefix='console-test-',dir=sys.argv[1]) as td:
    os.environ['DB_PATH']=str(Path(td)/'temp.db')
    config=uvicorn.Config("app.api:app",host="127.0.0.1",port=0,log_level="warning",access_log=False)
    srv=uvicorn.Server(config)
    s=socket.socket()
    s.bind(('127.0.0.1',0))
    print(json.dumps({'port':s.getsockname()[1], 'tokens':{x:issue(x) for x in ['lin','mei','bo']}}),flush=True)
    def stop():
        sys.stdin.readline()
        srv.should_exit=True
    threading.Thread(target=stop,daemon=True).start()
    srv.run(sockets=[s])
`;
const sleep=ms=>new Promise(res=>setTimeout(res,ms));
let marker='startup';
async function run(){
    const child=cp.spawn(py,['-B','-c',code,__dirname],{cwd:proj,windowsHide:true,env:{...process.env,PYTHONPATH:path.join(__dirname,'api-deps'),PYTHONUTF8:'1'},stdio:['pipe','pipe','pipe']});
    let browser,err='';
    child.stderr.on('data',v=>err+=v.toString());
    const finished=new Promise((r)=>child.on('exit',r));
    try{
        const lines=readline.createInterface({input:child.stdout});
        const ready=await Promise.race([events.once(lines,'line').then(a=>a[0]),finished.then(()=>null)]);
        if(!ready) throw Error('server startup failed: '+err.split('\n').slice(-3).join(' '));
        const {port,tokens}=JSON.parse(ready);
        const root='http://127.0.0.1:'+port;
        let healthy=false;
        for(let i=0;i<70;i++) {
            const r=await fetch(root+'/health').catch(()=>null);
            if(r && r.ok){healthy=true;break;}
            await sleep(120);
        }
        assert(healthy);
        data.passed.push('Uvicorn loopback health');
        marker='headless';
        browser=await chromium.launch({channel:'chrome',headless:true});
        const page=await browser.newPage({viewport:{width:1280,height:860}});
        page.setDefaultTimeout(4500);
        page.on('pageerror',e=>data.unexpected.push('pageerror '+e.name));
        page.on('response',r=>{
            const url=new URL(r.url());
            if(r.status()===401 && url.pathname==='/me')data.expected401=true;
            else if(r.status()>=400)data.unexpected.push(url.pathname+' '+r.status());
        });
        page.on('dialog',async d=>{data.dialogs++;await d.accept()});
        const txt=id=>page.locator('#'+id).innerText();
        const button=async id=>{await page.locator('#'+id).click();await page.waitForFunction(id=>!document.getElementById(id)?.disabled,id)};
        const login=async (name,role)=>{
            await page.locator('#token').fill(tokens[name]);
            await button('connect');assert.equal(await txt('status'),'已连接 · '+role);
            assert.equal(await page.locator('#token').inputValue(),'');
            assert.equal(await page.locator('#admin').isVisible(),role==='审核员')
        };
        const logout=async()=>{
            await button('logout');
            for(const id of ['token','subject','file','body','question','summary'])assert.equal(await page.locator('#'+id).inputValue(),'');
            for(const id of ['history','requests','numbers'])assert.equal(await txt(id),'');
            assert(!await page.locator('#admin').isVisible());
            assert(!await page.locator('#vote').isVisible());
        };
        marker='GET console';
        await page.goto(root+'/');await page.locator('#connect').waitFor();
        await page.fill('#token','demo-invalid');
        await button('connect');assert.match(await txt('status'),/401/);
        assert.equal(data.expected401,true);data.passed.push('invalid token 401 shown, login resets');
        marker='lin ask';
        await login('lin','员工');await button('ask');
        assert.match(await txt('history'),/发票、行程单和审批单/);
        assert.match(await txt('history'),/差旅报销办法 v1 .*片段 1/);
        data.passed.push('lin answer and reference');
        marker='feedback';
        await button('yes');assert.equal(await txt('status'),'反馈已保存');
        data.passed.push('positive feedback');
        marker='follow-up';
        await page.fill('#question','那返程后几个工作日内提交？');
        await button('ask');
        assert.match(await txt('history'),/十个工作日/);assert.equal(await page.locator('#history section').count(),2);
        await button('reset');assert.equal(await txt('history'),'');
        data.passed.push('follow-up and new session');
        marker='idempotent request';
        await button('request');await button('request');
        assert.equal(await page.locator('#requests section').count(),1);assert.match(await txt('requests'),/pending/);
        await page.fill('#summary','申请核实试点纸质凭证');await button('request');
        assert.equal(await page.locator('#requests section').count(),2);
        data.passed.push('repeat and distinct requests');
        marker='clear and bo';
        await logout();await login('bo','员工');assert.equal(await txt('requests'),'');
        await button('ask');assert.match(await txt('history'),/无引用/);
        assert.doesNotMatch(await txt('history'),/差旅报销办法|审批单/);
        await button('no');assert.equal(await txt('status'),'反馈已保存');
        data.passed.push('logout, sales isolation and negative feedback');
        marker='reviewer';
        await logout();await login('mei','审核员');
        assert.equal(await page.locator('#requests section').count(),2);
        await button('approve1');await page.locator('#approve1').waitFor({state:'detached'});
        assert.match(await txt('requests'),/approved · 工单 1/);
        await button('reject2');await page.locator('#reject2').waitFor({state:'detached'});
        assert.match(await txt('requests'),/rejected/);
        assert.equal((await txt('requests')).match(/工单 1/g)?.length,1);
        data.passed.push('reviewer approves one and rejects another');
        marker='file upload';
        await page.locator('#file').setInputFiles({name:'试点发票归档.txt',mimeType:'text/plain',buffer:Buffer.from('电子发票归档期限为七个工作日。','utf8')});
        await page.waitForFunction(()=>document.querySelector('#subject').value==='试点发票归档');
        await button('publish');assert.match(await txt('status'),/已发布 试点发票归档 v1/);
        await page.fill('#body','电子发票归档期限为九个工作日。');
        await button('publish');assert.match(await txt('status'),/已发布 试点发票归档 v2/);
        data.passed.push('UTF-8 upload and update to v2');
        marker='metrics';
        await button('metrics');
        for(const k of ['approved × 1','rejected × 1','answer × 2','feedback × 1','publish × 2','request × 2'])assert((await txt('numbers')).includes(k));
        data.passed.push('finance metrics exclude sales events');
        marker='mobile';
        await page.setViewportSize({width:360,height:780});
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await logout();await login('lin','员工');await page.fill('#question','电子发票归档期限是什么？');
        await button('ask');assert.match(await txt('history'),/九个工作日/);assert.match(await txt('history'),/试点发票归档 v2/);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await button('reload');assert.match(await txt('requests'),/approved · 工单 1/);
        await logout();await login('bo','员工');await page.fill('#question','电子发票归档期限是什么？');
        await button('ask');assert.match(await txt('history'),/无引用/);
        await logout();
        data.passed.push('mobile 360px, v2 access, approval visible, sales isolation');
        assert.equal(data.unexpected.length,0);
        data.ok=true;
    }finally{
        if(browser)await browser.close().catch(()=>null);
        child.stdin.end('\n');
        const rc=await Promise.race([finished,new Promise(res=>setTimeout(()=>res(-1),5000).unref())]);
        if(rc===-1)child.kill();
        data.cleanExit=rc===0;
    }
}
run().catch(e=>{
    data.ok=false;data.failure=marker;
    const msg=String(e.message).replace(/eyJ[\.\w-]+/g,'[redacted]').slice(0,350);
    if(!msg.includes('token')) data.error=msg;
    process.exitCode=1;
}).finally(()=>{fs.writeFileSync(file,JSON.stringify(data,null,2));console.log(data)});
