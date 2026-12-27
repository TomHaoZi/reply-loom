'use strict';
// Requests are numbered in launch order. All are pending before the first reply.
function validQuery(value) {
  return typeof value==='string' && value.length<=24 &&
    /[^\s\p{Default_Ignorable_Code_Point}\p{Cc}]/u.test(value) && !/\p{Bidi_Control}/u.test(value);
}
function analyze(rows) {
  if (!Array.isArray(rows) || rows.length < 2 || rows.length > 6 ||
      Array.from(rows).some(r => !r || !['Search','Preview'].includes(r.panel) || !validQuery(r.query)))
    throw Error('Use 2–6 requests with a panel and a label of 1–24 characters.');
  const latest = Object.fromEntries(rows.map((r,i)=>[r.panel,i]));
  const ids = rows.map((_,i)=>i);
  const orders = [];
  function visit(prefix,rest) {
    if (!rest.length) orders.push(prefix);
    for (const i of rest) visit([...prefix,i],rest.filter(j=>j!==i));
  }
  visit([],ids);
  const policies = {
    every: ()=>true,
    label: (i,last)=>rows[i].query===rows[last].query,
    global: i=>i===rows.length-1,
    panel: (i,last)=>i===last
  };
  function replay(order,policy) {
    const visible = {};
    const steps = order.map(i=>{
      const key = rows[i].panel, last = latest[key];
      const accept = policies[policy](i,last);
      if (accept) visible[key]=i;
      return {i,accept,wrong:accept && i!==last,visible:{...visible}};
    });
    const missing = Object.keys(latest).filter(k=>visible[k]===undefined);
    const failed = Object.keys(latest).some(k=>visible[k]!==latest[k]);
    return {steps,missing,failed,stale:steps.some(s=>s.wrong),visible};
  }
  const counts = {};
  for (const policy of Object.keys(policies)) {
    const traces = orders.map(o=>replay(o,policy));
    counts[policy]={failed:traces.filter(t=>t.failed).length,
                    stale:traces.filter(t=>t.stale).length};
  }
  return {orders,latest,replay,counts};
}
if (typeof module!=='undefined') module.exports=analyze;
