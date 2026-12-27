const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {spawnSync}=require('node:child_process');
(async()=>{
 const browser=await chromium.launch();
 try{
 const p=await browser.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(30000);
 await p.goto(process.argv[2] || pathToFileURL(process.cwd()+'/index.html').href);
 const read=id=>p.textContent('#'+id);
 assert.equal(await read('counts'),'4 of 6 end incorrectly');
 for(const width of [1440,1024,880,768,390,320]){
   await p.setViewportSize({width,height:960});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width));
   if(width===1440||width===390)await p.screenshot({path:'lab-'+width+'.png',fullPage:true});
 }
 await p.click('#next');assert.match(await read('status'),/Correct finish/);
 await p.click('#find');assert.equal(await read('status'),'Stale result');
 await p.click('#prev');await p.click('#play');await p.waitForFunction(()=>document.querySelector('#progress').textContent==='1 / 3');await p.click('#play');
 assert.equal(await read('progress'),'1 / 3');
 assert.match(await read('play'),/Resume/);
 for(const [index,expected] of [[1,3],[2,6],[3,540],[0,4]]){
   await p.selectOption('#preset',{index});
   assert.equal(await read('counts'),expected+' of '+(index===3?720:6)+' end incorrectly');
   for(const fixed of [false,true]){
     if(fixed)await p.click('#fix');
     const dl=p.waitForEvent('download');await p.click('#save');
     const file=await (await dl).path();
     const run=spawnSync(process.execPath,[file],{encoding:'utf8'});
     if(fixed)assert.equal(run.status,0,run.stdout+run.stderr);
     else assert.match(run.stdout,/ERR_ASSERTION/);
   }
 }
 await p.click('#toggle');
 await p.fill('[aria-label="Query 1"]',' ');assert.ok(await p.isHidden('#plot'));
 await p.fill('[aria-label="Query 1"]','<img src=x>');assert.equal(await p.locator('img').count(),0);
 for(let i=0;i<3;i++)await p.click('#add');
 assert.equal(await read('counts'),'0 of 720 end incorrectly');
 assert.ok(await p.isDisabled('#add'));
 await p.click('[aria-label="Remove request 3"]');
 assert.equal(await read('counts'),'0 of 120 end incorrectly');
 await p.click('#help');await p.keyboard.press('Escape');assert.ok(await p.isHidden('dialog'));
 for(const file of ['model.js','ui.js']){
   const offline=await browser.newPage();
   await offline.route('**/'+file,route=>route.abort());
   await offline.goto(p.url());
   assert.ok(await offline.isHidden('#play'));
   assert.match(await offline.innerText('#bootMessage'),/Reload/);
   await offline.unroute('**/'+file);
   await offline.reload();
   assert.equal(await offline.innerText('#counts'),'4 of 6 end incorrectly');
   await offline.close();
 }
 assert.deepEqual(errors,[]);console.log('PASS: six widths, replay, all presets, eight exported tests, edits, limits and help');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
