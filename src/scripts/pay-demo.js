const base = "http://127.0.0.1:"+(process.env.PORT||3000)+"/api/";
const key = "mesh-demo-500-v1";
let token;
async function call(path, body) {
    const headers = {"Content-Type":"application/json"};
    if(token) headers.Authorization = "Bearer "+token;
    if(body && path==="payments") headers["Idempotency-Key"] = key;
    const r = await fetch(base+path,{headers,method:body?"POST":"GET",body:body?JSON.stringify(body):undefined});
    const data = await r.json().catch(()=>({}));
    if (!r.ok) throw Error(path+" HTTP "+r.status+" "+(data.message||"Check the server and retry later"));
    return data;
}
async function demo() {
    token = (await call("auth/login",{email:process.env.DEMO_EMAIL,password:process.env.DEMO_PASSWORD})).token;
    const from = "8484170976";
    const balance = async()=> (await call("accounts/balance/"+from)).balanceInRupees;
    console.log("Before ₹"+await balance());
    const instruction = { from, to:"7000000001", upiId:"rahul-demo@mesh",amountPaise:50000,pin:process.env.DEMO_PIN };
    const first = await call("payments",instruction);
    console.log(first.replayed?"Already settled":"Settled",first.payment._id);
    const again = await call("payments",instruction);
    if (!again.replayed || first.payment._id!==again.payment._id) throw Error("Unexpected retry result");
    console.log("Duplicate recognized. Same payment ID.");
    console.log("After ₹"+await balance());
    const history = await call("payments");
    console.log("Ledger matches in last 50:",history.payments.filter(p=>p._id===first.payment._id).length);
}
demo().catch(e=>{console.error(e.message);process.exitCode=1});
