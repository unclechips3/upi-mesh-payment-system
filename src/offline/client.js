const fs = require("node:fs");
const path = require("node:path");
const {dir} = require("./keys");
const {seal} = require("./packet");
const permitPath = path.join(dir,"permit.json");
const queue = path.join(dir,"queue");
fs.mkdirSync(queue,{recursive:true, mode:0o700});
const read = file => JSON.parse(fs.readFileSync(file,"utf8"));
const pending = () => fs.readdirSync(queue).filter(n=>n.endsWith(".json"));
function save(file,value) {
    const tmp = file + "." + process.pid;
    fs.writeFileSync(tmp,JSON.stringify(value),{flag:"wx",mode:0o600});
    fs.renameSync(tmp,file);
}
async function call(route,body,token) {
    const headers = {"Content-Type":"application/json"};
    if(token) headers.Authorization = "Bearer "+token;
    const result = await fetch("http://127.0.0.1:"+Number(process.env.PORT||3000)+"/api/"+route,{
        method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(20000)
    });
    if (!result.ok) throw Error(route+" HTTP "+result.status);
    return result.json();
}
async function main(command,amount) {
    if (command==="prepare") {
        if (pending().length || fs.existsSync(permitPath)) throw Error("Use the existing permit or pending packet first.");
        const {token} = await call("auth/login",{email:process.env.DEMO_EMAIL,password:process.env.DEMO_PASSWORD});
        const grant = await call("offline/permit",{from:"8484170976",to:"7000000001",upiId:"rahul-demo@mesh",pin:process.env.DEMO_PIN},token);
        save(permitPath,grant);
        console.log("Permit ready. No money moved.");
    } else if(command==="queue") {
        if (!/^(?:[1-9]\d?|100)$/.test(amount)) throw Error("Enter whole rupees from 1 to 100.");
        if (!fs.existsSync(permitPath)) throw Error("Run prepare online first.");
        const {permit,publicKey} = read(permitPath);
        const {jti,exp} = require("jsonwebtoken").decode(permit);
        if (!/^[0-9a-f-]{36}$/.test(jti) || exp*1000<=Date.now()) throw Error("Invalid or expired permit.");
        const file = path.join(queue,jti+".json");
        if (!fs.existsSync(file)) save(file,seal(publicKey,permit,Number(amount)*100));
        fs.unlinkSync(permitPath);
        console.log("PENDING • encrypted packet saved. No debit yet.");
    } else if (command==="send") {
        for (const name of pending()) {
            const file = path.join(queue,name);
            const packet = read(file);
            const first = await call("offline/ingest",packet);
            console.log(first.replayed?"Already settled":"Settled",first.receipt);
            const second = await call("offline/ingest",packet);
            if (!first.receipt || !second.replayed || first.receipt!==second.receipt) throw Error("Check history before retrying");
            save(path.join(dir,"last-receipt.json"),first);
            fs.unlinkSync(file);
            console.log("Duplicate confirmed. One payment ID.");
        }
    } else if (command!=="status") throw Error("Use prepare, queue 100, status or send.");
    console.log("Pending packets:",pending().length);
}
main(...process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1});
