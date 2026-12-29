const {simulate,deliver}=require("./network");
const assert=require("node:assert/strict");
const test=require("node:test");
test("one hop per round, no loops",()=>{
    const {rounds,duplicates}=simulate("opaque",9);
    assert.deepEqual(rounds.map(r=>r.length),[2,2,2]);
    assert.equal(new Set(rounds.flat().map(e=>e.to)).size,6);
    assert.ok(duplicates>0);
});
test("two hops stop before bridges",()=>assert.equal(simulate("P",2).arrivals.length,0));
test("zero TTL prevents forwarding",()=>assert.equal(simulate("P",0).rounds.length,0));
test("both bridges get the original bytes at TTL zero",()=>{
    assert.deepEqual(simulate("opaque",3).arrivals.map(a=>[a.payload,a.ttl]),[["opaque",0],["opaque",0]]);
});
test("one receipt for the two deliveries",async()=>{
    let i=0;
    await deliver(simulate("P").arrivals,async()=>({receipt:"a",replayed:i++>0}));
    assert.equal(i,2);
});
test("a partial failure or mismatched receipts cannot clear the packet",async()=>{
    const copies=simulate("P").arrivals;
    let i=0;
    await assert.rejects(deliver(copies,async()=>{if(i++) throw Error();return {receipt:"a",replayed:false}}));
    await assert.rejects(deliver(copies,async()=>({receipt:String(i++),replayed:true})));
});
