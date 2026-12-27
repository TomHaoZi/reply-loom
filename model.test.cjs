const test=require('node:test'), assert=require('node:assert/strict');
const analyze=require('./model.js');
const example=(...queries)=>queries.map(query=>({panel:'Search',query}));
test('final error differs from a temporary stale write',()=>{
 const m=analyze(example('ma','map','maple'));
 assert.deepEqual(m.counts.every,{failed:4,stale:6});
 assert.deepEqual(m.counts.label,{failed:0,stale:0});
 assert.equal(m.replay([0,1,2],'every').failed,false);
 assert.equal(m.replay([0,1,2],'every').stale,true);
});
test('a repeated query can have an older version',()=>{
 const m=analyze(example('map','maple','map'));
 assert.deepEqual(m.counts.label,{failed:3,stale:6});
 assert.equal(m.replay([2,1,0],'label').visible.Search,0);
});
test('global filtering starves the other panel',()=>{
 const r=example('one','two','three');r[1].panel='Preview';
 const m=analyze(r);
 assert.equal(m.counts.global.failed,6);
 assert.deepEqual(m.replay([2,0,1],'global').missing,['Preview']);
 assert.deepEqual(m.replay([2,0,1],'panel').visible,{Search:2,Preview:1});
});
test('all 720 permutations are unique and per-panel filtering is safe',()=>{
 const r=example('a','b','a','a','b','b');r[0].panel=r[4].panel='Preview';
 const m=analyze(r);
 assert.equal(new Set(m.orders.map(o=>o.join())).size,720);
 assert.equal(m.counts.every.failed,630);
 assert.deepEqual(m.counts.panel,{failed:0,stale:0});
 for(const o of m.orders) assert.equal([...o].sort().join(),'0,1,2,3,4,5');
});
test('invalid sizes, labels and panel names are rejected',()=>{
 for(const r of [[],example('a'),example('a',' '),example('a','a'.repeat(25)),example('a','\u200b'),example('a','ab\u202ecd'),Array(2),[null,null],example(...'abcdefg'),[{},{}]])assert.throws(()=>analyze(r));
});
test('all panel assignments agree with independent counting formulas',()=>{
 const factorial=n=>n<2?1:n*factorial(n-1);
 for(let n=2;n<=6;n++){
   const total=factorial(n);
   for(let mask=0;mask<2**n;mask++){
     const rows=Array.from({length:n},(_,i)=>({panel:mask&(1<<i)?'Search':'Preview',query:String(i%3)}));
     const groups=['Search','Preview'].map(k=>rows.filter(r=>r.panel===k)).filter(a=>a.length);
     const m=analyze(rows);
     // Within each panel, every candidate is equally often the last to arrive.
     const alternatives=groups.reduce((v,a)=>v*a.length,1);
     const ties=groups.reduce((v,a)=>v*a.filter(r=>r.query===a.at(-1).query).length,1);
     assert.deepEqual(m.counts.every,{failed:total-total/alternatives,stale:alternatives>1?total:0});
     assert.deepEqual(m.counts.label,{failed:total-total/ties,stale:ties>1?total:0});
     assert.deepEqual(m.counts.global,{failed:groups.length>1?total:0,stale:0});
     assert.deepEqual(m.counts.panel,{failed:0,stale:0});
   }
 }
});
