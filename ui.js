'use strict';
const $=id=>document.getElementById(id);
const presets=[['ma','map','maple'],['map','maple','map'],['ocean','waves','oceanic']];
const rules={
  every:['Accept every reply','true'],
  label:['Match query text','query === latestQuery[panel]'],
  global:['One global ID','id === lastSent'],
  panel:['Latest ID per panel','id === latestId[panel]']
};
let rows, model, order, step, timer, policy;
function stop(){clearInterval(timer);timer=null;$('play').textContent='▶ Replay'}
function load(){
  const n=$('preset').selectedIndex;
  rows=presets[n].map((query,i)=>({query,panel:n===2 && i===1?'Preview':'Search'}));
  policy=['every','label','global'][n];
  fields();check();
}
function fields(){
  $('fields').replaceChildren();
  rows.forEach((r,i)=>{
    const row=document.createElement('div');
    row.className='row';
    row.innerHTML='<b>'+(i+1)+'</b><select aria-label="Panel '+(i+1)+'"><option>Search</option><option>Preview</option></select><input maxlength="24" aria-label="Query '+(i+1)+'"><button aria-label="Remove request '+(i+1)+'">×</button>';
    const [,select,input,remove]=row.children;
    select.value=r.panel;input.value=r.query;
    select.onchange=()=>{r.panel=select.value;custom()};
    input.oninput=()=>{r.query=input.value;custom()};
    remove.disabled=rows.length===2;
    remove.onclick=()=>{rows.splice(i,1);fields();custom();$('add').focus()};
    $('fields').append(row);
  });
  $('add').disabled=rows.length>=6;
}
function custom(){$('preset').selectedIndex=3;check()}
function check(){
  stop();
  try{model=analyze(rows)}catch(e){
    document.querySelector('[value="'+policy+'"]').checked=true;
    $('error').textContent=e.message;
    document.querySelector('.output').hidden=$('save').disabled=true;return;
  }
  $('error').textContent='';
  document.querySelector('.output').hidden=$('save').disabled=false;
  order=model.orders.length-1; step=rows.length; draw();
}
function choose(key){
  stop();policy=key;step=rows.length;
  if(!document.querySelector('.output').hidden)draw();
}
for(const [key,[name]] of Object.entries(rules)){
  const label=document.createElement('label');
  label.innerHTML='<input type="radio" name="rule" value="'+key+'">'+name;
  label.firstChild.onchange=()=>choose(key);
  $('rules').append(label);
}
function draw(){
  const {orders,counts,replay,latest}=model;
  const seq=orders[order],trace=replay(seq,policy),n=rows.length;
  const current=trace.steps[step-1],visible=current?.visible||{};
  const total=orders.length,{failed,stale}=counts[policy];
  document.querySelector('[value="'+policy+'"]').checked=true;
  $('find').hidden=!failed;
  $('plot').setAttribute('aria-label','Arrival order '+seq.map(i=>i+1).join(', '));
  $('position').textContent=(order+1)+' / '+total;
  $('step').max=n;$('step').value=step;$('progress').textContent=step+' / '+n;
  const height=n*46;
  let lines='';
  $('plot').replaceChildren();
  for(const [j,s] of trace.steps.entries()){
    const y=s.i*46+23,z=j*46+23;
    const color=j>=step?'#739185':s.wrong?'#ff9baf':s.accept?'#9bf4bb':'#bbc6c1';
    lines+='<path d="M0 '+y+' C42 '+y+' 58 '+z+' 100 '+z+'" stroke="'+color+'" stroke-width="3" vector-effect="non-scaling-stroke" '+(!s.accept?'stroke-dasharray="5 4"':'')+'/>';
    for(const side of ['left','right']){
      const el=document.createElement('div');
      el.className=side;el.style.top=((side==='left'?y:z)-16)+'px';
      el.style.color=color;
      const badge=document.createElement('b');badge.textContent=s.i+1;
      const caption=document.createElement('span');
      caption.textContent=side==='left'?rows[s.i].query:j>=step?'Pending':s.wrong?'Stale':s.accept?'Applied':'Ignored';
      el.append(badge,caption);$('plot').append(el);
    }
  }
  $('plot').style.height=height+'px';
  $('plot').insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 100 '+height+'" preserveAspectRatio="none" fill="none">'+lines+'</svg>');
  $('event').textContent=current?'#'+(current.i+1)+(current.accept?' updated ':' skipped ')+rows[current.i].panel+' · '+rows[current.i].query:'Waiting for the first reply.';
  const end=step===n;
  $('status').textContent=!end?'Replay in progress':trace.failed?trace.missing.length?'A panel is empty':'Stale result':trace.stale?'Correct finish after a stale write':'Correct result';
  $('status').className=end&&(trace.failed||trace.stale)?'bad':'';
  $('comparison').innerHTML='<b>Panel</b><b>Expected</b><b>On screen</b>';
  const describe=i=>i==null?'Empty':'#'+(i+1)+' '+rows[i].query;
  for(const key of Object.keys(latest)){
    for(const val of [key,describe(latest[key]),describe(visible[key])]){
      const cell=document.createElement('span');cell.textContent=val;$('comparison').append(cell);
    }
  }
  $('counts').textContent=failed+' of '+total+' end incorrectly';
  $('bar').style.setProperty('--bad',(failed/total*100)+'%');
  $('detail').textContent=stale+' of '+total+' contain a stale write, even if later corrected.';
  $('fix').disabled=policy==='panel';$('fix').textContent=policy==='panel'?'Fix active':'Apply fix';
  $('code').textContent='if ('+rules[policy][1]+') {\n  render(panel, result);\n}';
}
$('preset').onchange=load;
$('add').onclick=()=>{rows.push({panel:'Search',query:'query '+(rows.length+1)});fields();custom();$('fields').lastChild.querySelector('input').select()};
$('help').onclick=()=>document.querySelector('dialog').showModal();
$('fix').onclick=()=>choose('panel');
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
  const src=`// Reply Loom | Run with node reply.test.cjs | IDs start at 1
const test = require('node:test');
const assert = require('node:assert/strict');
const requests = ${JSON.stringify(rows,null,2)};
const orders = ${JSON.stringify(model.orders.map(o=>o.map(i=>i+1)))};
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
test('Only current replies may paint each panel',()=>{
  for(const order of orders){
    const visible={};
    for(const id of order){
      const {panel,query}=requests[id-1];
      if(accept(id,panel,query)){
        assert.equal(id,latestId[panel],'stale write on '+panel+' in '+order);
        visible[panel]=id;
      }
    }
    assert.deepEqual(visible,latestId,'wrong final panels in '+order);
  }
});
`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([src],{type:'text/plain'}));
  a.download='reply.test.cjs';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
};
load();
