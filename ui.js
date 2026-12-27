'use strict';
const $=id=>document.getElementById(id);
const presets=[['ma','map','maple'],['map','maple','map'],['ocean','waves','oceanic'],['map','lake','maple','river','map','lake']];
const rules={
  every:['Accept every reply','true'],
  label:['Match query text','query === latestQuery[panel]'],
  global:['One global ID','id === lastSent'],
  panel:['Latest ID per panel','id === latestId[panel]']
};
let rows, model, order, step, timer, policy, previous;
const reasons={
 every:'Any reply can paint a panel, even when its request is out of date.',
 label:'Matching text can admit an old result when the same query runs twice.',
 global:'A single ID can block the newest reply for another panel.',
 panel:'Each panel remembers its own newest request ID and ignores older replies.'
};
const narrow=matchMedia('(max-width: 799px)');
function expand(open){
 $('toggle').setAttribute('aria-expanded',String(open));
 $('settings').hidden=!open;
 $('toggle').textContent=open?'Hide editor ↑':'Edit requests & rule ↓';
}
function layout(){expand(!narrow.matches || !!$('error').textContent)}
narrow.addEventListener('change',layout);
$('toggle').onclick=()=>expand($('settings').hidden);
$('view').onclick=()=>{expand(false);$('board').focus();$('board').scrollIntoView({block:'start'})};

function playLabel(){
  $('play').textContent=timer?'Ⅱ Pause':step>0 && step<rows.length?'▶ Resume':'▶ Replay';
}
function stop(){clearInterval(timer);timer=null;playLabel()}
function load(){
  previous=null;const n=$('preset').selectedIndex;
  rows=presets[n].map((query,i)=>({query,panel:(n===2 && i===1)||(n===3 && i%2===1)?'Preview':'Search'}));
  policy=['every','label','global','label'][n];
  fields();check();layout();
}
function fields(){
  $('fields').replaceChildren();
  rows.forEach((r,i)=>{
    const row=document.createElement('div');
    row.className='row';
    row.innerHTML='<b>'+(i+1)+'</b><select aria-label="Panel '+(i+1)+'"><option>Search</option><option>Preview</option></select><input maxlength="24" aria-label="Query '+(i+1)+'"><button aria-label="Remove request '+(i+1)+'">×</button>';
    const [,select,input,remove]=row.children;
    select.value=r.panel;input.value=r.query;input.setAttribute('aria-describedby','error');
    select.onchange=()=>{r.panel=select.value;custom()};
    input.oninput=()=>{r.query=input.value;custom()};
    remove.disabled=rows.length===2;
    remove.onclick=()=>{rows.splice(i,1);fields();custom();$('add').focus()};
    $('fields').append(row);
  });
  $('add').disabled=rows.length>=6;
}
function custom(){$('preset').selectedIndex=presets.length;check()}
function check(){
  $('reason').textContent=reasons[policy];
  stop();previous=null;
  const invalid=rows.findIndex(r=>!validQuery(r.query));
  document.querySelectorAll('.row input').forEach((el,i)=>el.setAttribute('aria-invalid',String(!validQuery(rows[i].query))));
  $('view').disabled=$('toggle').disabled=invalid!==-1;
  try{model=analyze(rows)}catch(e){
    document.querySelector('[value="'+policy+'"]').checked=true;
    $('error').textContent=invalid>=0?'Enter a visible query for request '+(invalid+1)+' without direction controls.':e.message;
    document.querySelector('.output').hidden=$('save').disabled=true;return;
  }
  $('error').textContent='';
  document.querySelector('.output').hidden=$('save').disabled=false;
  order=model.orders.length-1; step=rows.length; draw();
}
function choose(key){
  stop();$('reason').textContent=reasons[key];previous=key==='panel'?policy:null;policy=key;step=rows.length;
  if(!document.querySelector('.output').hidden)draw();
}
for(const [key,[name]] of Object.entries(rules)){
  const label=document.createElement('label');
  label.innerHTML='<input type="radio" name="rule" value="'+key+'">'+name;
  label.firstChild.onchange=()=>choose(key);
  $('rules').append(label);
}
function draw(){
  playLabel();
  const {orders,counts,replay,latest}=model;
  const seq=orders[order],trace=replay(seq,policy),n=rows.length;
  const current=trace.steps[step-1],visible=current?.visible||{};
  const total=orders.length,{failed,stale}=counts[policy];
  document.querySelector('[value="'+policy+'"]').checked=true;
  $('find').hidden=!failed;
  $('ruleName').textContent='Rule · '+rules[policy][0];
  $('reason').textContent=reasons[policy];
  $('plot').setAttribute('aria-label','Arrival order. '+trace.steps.map(({i,accept,wrong},j)=>'Request '+(i+1)+' '+rows[i].panel+' '+rows[i].query+', '+(j>=step?'pending':wrong?'stale':accept?'applied':'ignored')).join('. '));
  $('hint').textContent='Order '+(order+1)+' first. Checks all '+total+' orders. '+(failed||stale?'Expect a failure. ':'Expect a pass. ')+'Run node reply.test.cjs';
  $('saved').textContent='';
  $('step').setAttribute('aria-valuetext',step+' of '+n+' replies received');
  $('position').textContent=(order+1)+' / '+total;
  $('step').max=n;$('step').value=step;$('progress').textContent=step+' / '+n;
  const height=n*46;
  const split=Object.keys(latest).length>1;
  const paths=[];
  $('step').style.setProperty('--interval',100/n+'%');
  $('plot').replaceChildren();
  for(const [j,s] of trace.steps.entries()){
    const y=s.i*46+23,z=j*46+23;
    const color=j>=step?'#9bbab1':s.wrong?'#ff9baf':s.accept?'#9bf4bb':'#bbc6c1';
    // Stagger crossings and draw the current arrival above earlier strands.
    const active=j===step-1;
    const shift=30*(s.i/(n-1)-.5);
    const d='M0 '+y+' C'+(41+shift)+' '+y+' '+(59+shift)+' '+z+' 100 '+z;
    const dash=j>=step?'2 5':s.accept?'':'6 4';
    const strand='<g><path d="'+d+'" stroke="var(--board)" stroke-width="'+(active?8:6)+'"/>'+
      '<path d="'+d+'" stroke="'+color+'" stroke-width="'+(active?4:2)+'" '+
      (dash?'stroke-dasharray="'+dash+'" ':'')+(active?'class="current"':'')+'/></g>';
    if(j>=step) paths.unshift(strand);
    else paths.push(strand);
    for(const side of ['left','right']){
      const el=document.createElement('div');
      el.className=side+(j===step-1?' recent':'');el.title=rows[s.i].panel+' · '+rows[s.i].query;el.style.top=((side==='left'?y:z)-16)+'px';
      el.style.color=color;
      const badge=document.createElement('b');badge.textContent=s.i+1;
      const caption=document.createElement('span');
      caption.textContent=side==='left'?rows[s.i].query:j>=step?'Pending':s.wrong?'Stale':s.accept?'Applied':'Ignored';
      if(split && side==='left'){
        const panel=document.createElement('small');
        panel.textContent=rows[s.i].panel;
        caption.prepend(panel);
      }
      el.append(badge,caption);$('plot').append(el);
    }
  }
  $('plot').style.height=height+'px';
  $('plot').insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 100 '+height+'" preserveAspectRatio="none" fill="none">' + paths.join('') + '</svg>');
  $('event').textContent=current?'#'+(current.i+1)+(current.accept?' updated ':' skipped ')+rows[current.i].panel+' · '+rows[current.i].query:'Waiting for the first reply.';
  const end=step===n;
  $('status').textContent=!end?'Replay in progress':trace.failed?trace.missing.length?'A panel is empty':'Stale result':trace.stale?'Correct finish after a stale write':'Correct result';
  $('status').className=end&&(trace.failed||trace.stale)?'bad':'';
  $('comparison').replaceChildren();
  const mismatches=Object.keys(latest).filter(k=>visible[k]!==latest[k]);
  $('explain').textContent=!end?'Follow each request number from left to right.':trace.missing.length?'The global ID blocked the latest '+trace.missing[0]+' reply.':mismatches.length?mismatches.map(k=>k+' showed #'+(visible[k]+1)+' instead of #'+(latest[k]+1)+'.').join(' ')+(policy==='label'?' Same query, older version.':''):trace.stale?'An old result appeared briefly before the latest reply arrived.':'Only the latest request for each panel reached the screen.';
  const describe=i=>i==null?'Empty':'#'+(i+1)+' '+rows[i].query;
  for(const key of Object.keys(latest)){
    const tr=$('comparison').insertRow();
    for(const val of [key,describe(latest[key]),describe(visible[key])]){
      const cell=tr.insertCell();cell.textContent=val;
      if(cell.cellIndex===2 && end && visible[key]!==latest[key])cell.className='bad';
    }
  }
  $('counts').textContent=failed+' of '+total+' end incorrectly';
  $('bar').style.setProperty('--bad',(failed/total*100)+'%');
  $('detail').textContent=stale+' of '+total+' contain a stale write, even if later corrected.';
  $('fix').disabled=policy==='panel'&&!previous;
  $('fix').textContent=policy==='panel'?(previous?'Undo fix':'Fix active'):'Apply fix';
  if(policy==='panel')$('explain').textContent=end?'Each panel kept only its latest reply. '+(previous?'Incorrect finishes across all orders: '+counts[previous].failed+' → 0.':''):$('explain').textContent;
  $('code').textContent='if ('+rules[policy][1]+') {\n  render(panel, result);\n}';
}
$('preset').onchange=load;
$('add').onclick=()=>{rows.push({panel:'Search',query:'query '+(rows.length+1)});fields();custom();$('fields').lastChild.querySelector('input').select()};
$('help').onclick=()=>document.querySelector('dialog').showModal();
$('fix').onclick=()=>choose(previous||'panel');
for(const [id,delta] of [['prev',-1],['next',1]])$(id).onclick=()=>{
  stop();const n=model.orders.length;order=(order+delta+n)%n;step=rows.length;draw()
};
$('find').onclick=()=>{
  stop();
  for(let j=1;j<=model.orders.length;j++){
    const k=(order+j)%model.orders.length;
    if(model.replay(model.orders[k],policy).failed){order=k;step=rows.length;draw();break}
  }
};
$('step').oninput=()=>{stop();step=+$('step').value;draw()};
$('play').onclick=()=>{
  if(timer)return stop();
  if(step===rows.length)step=0;
  draw();$('play').textContent='Ⅱ Pause';
  timer=setInterval(()=>{step++;draw();if(step===rows.length)stop()},950);
};
$('save').onclick=()=>{
  try{
  const src=`// Reply Loom | Run with node reply.test.cjs | IDs start at 1
const test = require('node:test');
const assert = require('node:assert/strict');
const requests = ${JSON.stringify(rows,null,2)};
const selected = ${JSON.stringify(model.orders[order].map(i=>i+1))};
const number = ${order+1};
function* permutations(ids) {
  if (!ids.length) yield [];
  for (const id of ids) {
    for (const tail of permutations(ids.filter(other=>other!==id))) yield [id,...tail];
  }
}
const lastSent = requests.length;
const latestId = {}, latestQuery = {};
requests.forEach(({panel,query},i)=>{
  latestId[panel]=i+1;
  latestQuery[panel]=query;
});
// Edit this function to try your own rule.
function accept(id, panel, query) {
  return ${rules[policy][1]};
}
function inspect(order) {
  const visible = {}, stale = [];
  for (const id of order) {
    const {panel,query} = requests[id-1];
    if (!accept(id,panel,query)) continue;
    if (id !== latestId[panel]) stale.push(panel+' request '+id);
    visible[panel] = id;
  }
  const wrong = Object.keys(latestId).filter(k=>visible[k]!==latestId[k]);
  return {visible,stale,wrong};
}
test('Only current replies may paint each panel',t=>{
  const first = inspect(selected);
  t.diagnostic('Order '+number+' = '+selected.join(' > '));
  t.diagnostic('Expected '+JSON.stringify(latestId)+' | Visible '+JSON.stringify(first.visible));
  t.diagnostic('Stale writes: '+(first.stale.join(', ')||'none'));
  let total=0, failed=0, stale=0;
  for (const ids of permutations(requests.map((_,i)=>i+1))) {
    const result = ids.join()===selected.join() ? first : inspect(ids);
    total++;
    if (result.wrong.length) failed++;
    if (result.stale.length) stale++;
  }
  t.diagnostic(failed+' of '+total+' end incorrectly. '+stale+' of '+total+' contain a stale write.');
  assert.deepEqual({failed,stale},{failed:0,stale:0});
});
`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([src],{type:'text/plain'}));
  a.download='reply.test.cjs';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
  $('saved').textContent='Download requested. Check your Downloads folder for reply.test.cjs.';
  }catch{
    $('saved').textContent='Download unavailable. Enable downloads for this page and try again.';
  }
};
if(typeof analyze==='function' && typeof validQuery==='function'){
  load();
  document.querySelector('main').hidden=false;
  $('help').hidden=false;
  $('boot').hidden=true;
}
