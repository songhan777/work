// Check lesson structure, inline sources and the standalone release, without network access.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.resolve(__dirname,'..',file),'utf8').replace(/\r\n/g,'\n');
const context = vm.createContext({window:{}});
const html = read('NetLab.html');
assert.doesNotMatch(html, /<script src=|<link rel="stylesheet"/i);
const entries = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
const scripts = [...html.matchAll(/<script>\n([\s\S]*?)\n<\/script>/gi)].map(m=>m[1]);
assert.equal(scripts.length,entries.length);
for(const [i,src] of entries.entries()){
  assert.equal(scripts[i]===read(src).replace(/<\/script/gi,'<\\/script'),true,'Rebuild '+src);
  const script = new vm.Script(scripts[i],{filename:src});
  if(src!=='app.js')script.runInContext(context);
}
for(const file of ['lab.css','styles.css'])assert.ok(html.includes(read(file)),file);
const {LESSONS,LABS,SAMPLES,PROJECTS,WEEKS,TERMS,REFERENCES,networkScene}=context.window;
const unique=names=>assert.equal(new Set(names).size,names.length);
for(const group of [LESSONS,LABS,SAMPLES])unique(group.map(x=>x.id));
assert.equal(LESSONS.length,8);
assert.equal(PROJECTS.length,7);
assert.equal(WEEKS.length,8);
assert.equal(LABS.length,13);
assert.equal(SAMPLES.length,13);
const chapters=new Set(LESSONS.map(o=>o.id));
unique(TERMS.map(t=>t[0]));
for(const [name,full,desc,ch] of TERMS)assert.ok(name&&full&&desc&&chapters.has(ch),name);
const topics=LESSONS.flatMap(o=>o.topics);
for(const t of topics){
 for(const prop of ['title','summary','why','analogy','detail','steps','example','pitfall','source','url'])assert.ok(t[prop]?.length,t.title+' '+prop);
 assert.ok(t.steps.length>1);
 assert.equal(new URL(t.url).protocol,'https:');
 const [q,opts,answer,why]=t.quiz;
 assert.ok(q&&opts[answer]&&Number.isInteger(answer)&&why);
 if(t.table)t.table.forEach(row=>assert.equal(row.length,t.table[0].length));
}
for(const r of REFERENCES)assert.equal(new URL(r[3]).protocol,'https:');
const files=new Set();
for(const s of SAMPLES){
 assert.ok(s.files.length&&s.steps.length&&s.flow.length&&s.errors.length&&s.notes.length);
 for(const f of s.files){
   files.add(f.name);
   assert.equal(f.code,read(f.name).replace(/\r\n/g,'\n').trimEnd(),f.name);
   if(f.name.endsWith('.js'))new vm.Script(f.code,{filename:f.name});
 }
}
for(const p of PROJECTS)assert.ok(p.checks.length&&p.tasks.length&&SAMPLES.find(x=>x.id===p.sample),p.title);
assert.equal(WEEKS.reduce((a,w)=>a+w.tasks.length,0),32);
assert.doesNotMatch(networkScene(),/undefined|NaN/);
console.log('PASS: standalone HTML and sources, '+topics.length+' lessons and quizzes, '+TERMS.length+' glossary entries, '+files.size+' example files, 7 projects, 32 weekly tasks.');
