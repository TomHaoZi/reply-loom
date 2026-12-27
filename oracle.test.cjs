const assert=require('node:assert/strict'), analyze=require('./model.js');
let samples=0,traces=0,states=0;
function* perm(n){
 if(!n){yield [];return}
 for(const p of perm(n-1))for(let at=0;at<n;at++)yield [...p.slice(0,at),n-1,...p.slice(at)];
}
for(let n=2;n<=6;n++){
 const orders=[...perm(n)];
 for(let x=0;x<(n<5?4**n:12);x++){
 const rows=Array.from({length:n},(_,i)=>{
 const digit=n<5?(x>>(2*i))&3:((x+7*i+i*i+(x*i>>1))%4);
 return {panel:digit&1?'Preview':'Search',query:digit&2?'b':'a'};
 });
 const m=analyze(rows);
 assert.deepEqual(m.orders.map(String).sort(),orders.map(String).sort());
 samples++;
 const panels=[...new Set(rows.map(r=>r.panel))];
 const last=k=>rows.findLastIndex(r=>r.panel===k);
 for(const rule of ['every','label','global','panel']){
 const allow=i=>rule==='every'||(rule==='label'?rows[i].query===rows[last(rows[i].panel)].query:rule==='panel'?last(rows[i].panel)===i:i===n-1);
 let failed=0,stale=0;
 for(const o of orders){
 const t=m.replay(o,rule);
 traces++;
 let flash=false;
 for(let j=0;j<n;j++){
 const i=o[j],wrong=allow(i)&&i!==last(rows[i].panel);
 flash ||=wrong;
 const visible={};
 for(const key of panels){
 const accepted=o.slice(0,j+1).findLast(k=>rows[k].panel===key&&allow(k));
 if(accepted!==undefined)visible[key]=accepted;
 }
 assert.deepEqual(t.steps[j],{i,accept:allow(i),wrong,visible});states++;
 }
 const bad=panels.some(k=>o.findLast(i=>rows[i].panel===k&&allow(i))!==last(k));
 assert.equal(t.failed,bad);assert.equal(t.stale,flash);failed+=bad;stale+=flash;
 }
 assert.deepEqual(m.counts[rule],{failed,stale});
 }
 }
}
console.log({samples,traces,states});
