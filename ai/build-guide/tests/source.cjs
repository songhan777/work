const { chromium }=require('playwright'), {pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
 const p=await browser.newPage({viewport:{width:1180,height:744}});
 await p.context().setOffline(true);
 p.on('pageerror',console.error);
 await p.goto(pathToFileURL(path.resolve('FDE/fde-production-guide.html')).toString());
 const stats=await p.evaluate(()=>{
   const records=[...document.querySelectorAll('details.source,details.v3-source')], errors=[];
   const click=a=>document.querySelector('#fdeCode [data-ce='+a+']').click();
   const total=records.length, start=performance.now();
   for(const [n,src] of records.entries()){
     window.openFdeCode(src.id);
     const text=src.querySelector('pre code').textContent;
     const rows=[...document.querySelectorAll('#fdeCode .ce-row')];
     const result=rows.map(r=>r.textContent).join('\n');
     if(result!==text.replace(/\n$/,''))errors.push([src.id,'source']);
     if(n%6===0){
       click('compare');
       const peer=document.getElementById(document.querySelector('.ce-partner').value);
       const older=src.id.startsWith('src-')?src:peer,newer=older===src?peer:src;
       const get=filter=>[...document.querySelectorAll('#fdeCode .ce-row:not('+filter+')')].map(r=>r.textContent).filter(r=>r!=='末尾换行符').join('\n');
       if(get('.ce-add')!==older.querySelector('pre code').textContent.replace(/\n$/,''))errors.push([src.id,'diff-deletion']);
       if(get('.ce-del')!==newer.querySelector('pre code').textContent.replace(/\n$/,''))errors.push([src.id,'diff-addition']);
     }
   }
   return {total,errors,ms:performance.now()-start}
 });
 console.log(stats);
 assert.deepEqual(stats.errors,[]);
 await p.keyboard.press('Escape');
 await p.waitForTimeout(300);
 console.log('close',await p.locator('pre').count());
 }finally{await browser.close();}
})().catch(e=>{console.log(e);process.exitCode=1})
