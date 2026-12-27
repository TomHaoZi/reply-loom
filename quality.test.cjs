'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {mkdirSync}=require('node:fs');
const {spawnSync}=require('node:child_process');
const sizes=[[1586,1000],[1440,900],[1024,768],[844,390],[800,600],[799,600],[768,1024],[390,844],[320,568],[568,320]];
const dir='.qa/evidence';
mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch();
 try{
 const page=await browser.newPage({reducedMotion:'reduce'});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.argv[2]||pathToFileURL(process.cwd()+'/index.html').href);
 await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 const audit=async name=>{
   const findings=await page.evaluate(async()=>{
     const {violations}=await axe.run();
     return violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]);
   });
   if(findings.length)errors.push({name,findings});
 };
 const screenshot=async name=>page.screenshot({path:dir+'/'+name+'.png',fullPage:true,animations:'disabled'});
 const fit=async name=>{
   const issues=await page.evaluate(()=>{
     const out=[];
     if(document.documentElement.scrollWidth>innerWidth)out.push('page overflow');
     const cells=[...document.querySelectorAll('tbody tr:first-child td')];
     if(cells.length!==3||cells.some(c=>c.clientWidth<62))out.push('table cells collapsed');
     for(const e of document.querySelectorAll('button,td,.tools,.controls,.row,.summary,.scenario,.export,select')){
       if(!e.offsetWidth)continue;
       const r=e.getBoundingClientRect();
       if(r.x<0||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+1)out.push(e.outerHTML.slice(0,75));
     }
     return out;
   });
   if(issues.length)errors.push({name,issues});
 };
 const text=id=>page.locator('#'+id).innerText();
 for(const [width,height] of sizes){
   await page.setViewportSize({width,height});
   await fit(width);
   if([1586,1440,390,320,844].includes(width)){
     await audit('initial '+width);
     await screenshot('lab-'+width);
   }
   if(width<800)await page.click('#toggle');
   await fit('editor '+width);
   if(width<800)await page.click('#view');
 }
 await page.setViewportSize({width:390,height:844});
 const press=k=>page.keyboard.press(k);
 await page.focus('#help');await press('Enter');
 assert.equal(await page.getByRole('dialog',{name:'How it works'}).count(),1);
 await audit('help');await press('Escape');
 assert.ok(await page.locator('#help:focus').count());
 await press('Tab');assert.ok(await page.locator('#preset:focus').count());
 await press('s');await press('a');await press('m');assert.equal(await text('counts'),'3 of 6 end incorrectly');
 await press('Tab');await press('Space');
 assert.ok(await page.locator('#settings').isVisible());
 await audit('editor');
 const query=page.getByLabel('Query 1',{exact:true});
 await query.fill('  ');
 assert.ok(await page.locator('#save').isDisabled());
 assert.ok(await page.locator('#view').isDisabled());
 assert.equal(await query.getAttribute('aria-invalid'),'true');
 assert.match(await text('error'),/request 1/);
 await audit('empty input');await screenshot('error');
 await query.fill('x'.repeat(24));
 await page.selectOption('[aria-label="Panel 1"]','Preview');
 for(let j=0;j<3;j++)await page.click('#add');
 await page.locator('[aria-label="Query 6"]').fill('版本二 🧵');
 await page.getByRole('radio',{name:'One global ID'}).focus();
 await press('Space');
 assert.equal(await text('counts'),'720 of 720 end incorrectly');
 await page.click('#view');await fit('six rows');
 await audit('six rows');await screenshot('six');
 await page.focus('#step');await press('Home');
 assert.equal(await text('progress'),'0 / 6');
 await press('ArrowRight');assert.equal(await text('progress'),'1 / 6');
 await press('End');assert.equal(await text('status'),'A panel is empty');
 await page.focus('#fix');await press('Enter');
 assert.equal(await text('counts'),'0 of 720 end incorrectly');
 await press('Enter');assert.equal(await text('counts'),'720 of 720 end incorrectly');
 await press('Enter');await audit('fixed');
 const dl=page.waitForEvent('download');await page.click('#save');
 const file=await (await dl).path();
 assert.equal(spawnSync(process.execPath,[file]).status,0);
 // Use the same six-request scenario on a phone, including a non-default permutation.
 await page.selectOption('#preset',{index:3});
 await page.setViewportSize({width:320,height:568});
 await fit('mixed narrow');
 await audit('mixed narrow');
 assert.equal(await text('counts'),'540 of 720 end incorrectly');
 assert.match(await text('explain'),/Search showed #1 instead of #5. Preview showed #2 instead of #6/);
 await page.focus('#prev');await press('Enter');
 assert.equal(await text('position'),'719 / 720');
 await screenshot('mixed');
 assert.match(await page.locator('#plot').getAttribute('aria-label'),/Request 6.*Request 5.*Request 4.*Request 3.*Request 1.*Request 2/);
 for(const fixed of [false,true]){
   if(fixed){await page.focus('#fix');await press('Enter')}
   const pending=page.waitForEvent('download');
   await page.focus('#save');await press('Enter');
   const path=await (await pending).path();
   for(let run=0;run<2;run++){
     const output=spawnSync(process.execPath,[path],{encoding:'utf8'});
     assert.equal(output.status,fixed?0:1);
     assert.match(output.stdout,/Order 719 = 6 > 5 > 4 > 3 > 1 > 2/);
     assert.ok(output.stdout.includes(await text('counts')+'. '+(fixed?0:720)+' of 720 contain a stale write.'));
     assert.ok(output.stdout.includes(fixed?'Stale writes: none':'Stale writes: Search request 1, Preview request 2'));
   }
 }
 await screenshot('mixed-fixed');
 await audit('mixed fixed');
 await page.selectOption('#preset',{index:0});
 await page.evaluate(()=>{URL.createObjectURL=()=>{throw Error('simulated download failure')}});
 await page.click('#save');assert.match(await text('saved'),/unavailable/);
 await page.selectOption('#preset',{index:2});
 await page.click('#fix');await screenshot('fixed');
 await page.setViewportSize({width:1440,height:900});await screenshot('desktop-fixed');
 await page.selectOption('#preset',{index:0});await page.click('#play');
 await page.waitForFunction(()=>document.querySelector('#play').textContent.includes('Replay')&&document.querySelector('#progress').textContent==='3 / 3');
 assert.equal(await text('status'),'Stale result');
 assert.deepEqual(errors,[]);
 console.log('PASS: 10 viewports, 12 axe scans, selected-order exports twice each, keyboard flow, validation, table geometry, undo, 720-order export, rejected download and complete replay');
 }finally{await browser.close()}
})().catch(e=>{console.error(e); process.exitCode=1});
