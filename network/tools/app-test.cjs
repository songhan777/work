// Exercise pure application renderers and state transitions in memory. No browser or packages required.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const src=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const env=vm.createContext({matchMedia:()=>({matches:false}),document:{querySelector:()=>({})}});
vm.runInContext('window=globalThis',env);
for(const file of ['icons','reference','art','lessons','practice','lab']){
 vm.runInContext(src(file+'.js'),env,{filename:file+'.js'});
}
// Stop before wiring document listeners. No real storage or network calls.
const prefix=src('app.js').split("document.addEventListener('click',e=>{")[0];
assert.ok(!prefix.includes('index();readStorage();render();'));
vm.runInContext(prefix+`
 index();
 window.test={catalog,topics,protocolRows,resultsFor,parseBackup,parseState,emptyState,STORE,
   resume:s=>{state=s;return resumeTopic()?.key},
   page:(path,s=emptyState())=>{
    state=s;
    [route,param='',part='']=path.split('/');
    return pages[route]();
   }
 };
})();`,env,{filename:'app.js'});
const {topics,catalog,protocolRows,resultsFor,parseBackup,parseState,emptyState,STORE,resume,page}=env.test;
const state=emptyState();
state.theme='dark';state.mode='list';state.compact=true;state.last='transport/3';
state.stars['learn/transport/3']=true;state.answers['transport/3']=0;
state.memo[0]='<周记>\nTCP & UDP';state.done['w0-0']=true;state.done['verify0-0']=false;
const backup=data=>JSON.stringify({type:STORE,data});
assert.deepEqual(parseBackup(backup(state)),state);
assert.equal(resume(state),'transport/3');
state.read['transport/3']=true;
assert.equal(resume(state),'transport/4');
for(const t of topics)state.read[t.key]=true;
assert.equal(resume(state),undefined);
assert.match(page('home',state),/复习测验/);
assert.match(page('plan',state),/&lt;周记&gt;/);
for(const bad of [{},null,{...state,memo:[]},{...state,read:null},{...state,done:{'w0-99':true}},{...state,answers:{'basics/0':100}}]){
 assert.throws(()=>parseBackup(backup(bad)));
}
assert.throws(()=>parseBackup('invalid'));
assert.equal(parseState({...state,mode:'invalid'}).mode,'grid');
const old=emptyState();delete old.compact;delete old.last;
assert.equal(parseBackup(backup(old)).last,'');
assert.equal(resultsFor('53')[0].to,'tools/ports/53');
assert.equal(resultsFor('53').filter(x=>x.tag==='端口').length,1);
assert.equal(resultsFor('853')[0].to,'tools/ports/853');
assert.equal(resultsFor('443')[0].to,'tools/ports/443');
assert.ok(resultsFor('TCP 握手').some(x=>x.to==='lab/tcp'));
assert.ok(resultsFor('HTTP/3').some(x=>x.to==='lab/request/h3'));
assert.ok(resultsFor('QUIC').some(x=>x.tag==='协议对照'));
assert.match(page('explore'),/href="#lab\/request\/h3"/);
assert.ok(protocolRows.every(r=>r.note&&topics.some(t=>t.key===r.key)));
const destinations=new Set(catalog.map(item=>item.to));
destinations.add('lab/request/h2');
for(const ch of env.LESSONS)destinations.add('quiz/'+ch.id);
const screens=new Set([...destinations].filter(item=>item.split('/').length===1));
for(const [id,items] of [['learn',env.LESSONS],['quiz',env.LESSONS],['code',env.SAMPLES],['project',env.PROJECTS],['lab',env.LABS]]){
 for(const [n,item] of items.entries())screens.add(id+'/'+(item.id||n+1));
}
let links=0;
for(const path of screens){
 const html=page(path);
 assert.ok(html.length>80,path);
 assert.doesNotMatch(html,/(?:href|id)="[^"]*(?:undefined|NaN)|>undefined</,path);
 for(const [,ref] of html.matchAll(/href="#([^"]+)"/g)){
   assert.ok(destinations.has(ref),path+' points to missing page '+ref);
   links++;
 }
 for(const [,ref] of html.matchAll(/data-star="([^"]+)"/g))assert.ok(destinations.has(ref),'missing bookmark '+ref);
}
for(const v of ['map','list','grid'])assert.match(page('home',{...emptyState(),mode:v}),/href="#learn\/trouble"/);
console.log('PASS: '+screens.size+' page renderers, '+links+' internal links, '+protocolRows.length+' protocol rows, backup validation, resume and search.');
