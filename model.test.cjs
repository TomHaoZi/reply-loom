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
 for(const r of [[],example('a'),example('a',' '),example('a','a'.repeat(25)),example(...'abcdefg'),[{},{}]])assert.throws(()=>analyze(r));
});
