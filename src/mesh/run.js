const {simulate,deliver} = require("./network");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const {createInterface} = require("node:readline/promises");

async function main() {
    const [command="demo", raw="3"] = process.argv.slice(2);
    if (!["demo","preview","send"].includes(command)) throw Error("Choose demo, preview or send");
    let file;
    let payload = "Practice packet";
    const dir = path.resolve(".mesh-local");
    if (command !== "demo") {
        const queue = path.join(dir,"queue");
        const names = fs.readdirSync(queue).filter(n=>n.endsWith(".json"));
        if (names.length !== 1) throw Error("Expected one queued packet. Check bash offline.sh status.");
        file = path.join(queue,names[0]);
        payload = fs.readFileSync(file,"utf8");
        JSON.parse(payload);
    }
    const id = crypto.createHash("sha256").update(payload).digest("hex").slice(0,12);
    const {rounds,duplicates,arrivals} = simulate(payload,Number(raw));
    console.log(command==="demo" ? "Practice only • no database or network" : "Encrypted packet "+id);
    rounds.forEach((events,i)=>{
        console.log("Round",i+1);
        for (const hop of events) console.log(" ",hop.from,"→",hop.to,"• TTL",hop.ttl);
    });
    console.log("Duplicate copies skipped:",duplicates);
    console.log("Bridges reached:",arrivals.length,"of 2");
    if (command!=="send") return console.log("No upload. No balance changes.");
    if (arrivals.length!==2) throw Error("Insufficient hops. Queue preserved.");
    const prompt = createInterface({input:process.stdin,output:process.stdout});
    let answer;
    try {
        answer = await prompt.question("Upload this queued virtual payment twice (up to ₹100 to Rahul)? Type SEND: ");
    } finally {prompt.close();}
    if (answer!=="SEND") return console.log("Cancelled. Queue preserved.");
    const port = Number(process.env.PORT||3000);
    const replies = await deliver(arrivals,async body=>{
        const response = await fetch("http://127.0.0.1:"+port+"/api/offline/ingest",{
            method:"POST",headers:{"Content-Type":"application/json"},body,
            redirect:"error",signal:AbortSignal.timeout(25000)
        });
        if (!response.ok) {console.error("Bridge HTTP",response.status);throw Error("Upload failed");}
        return response.json();
    });
    replies.forEach((r,i)=>console.log(arrivals[i].name,r.replayed?"Duplicate":"Settled",r.receipt));
    const tmp = path.join(dir,"receipt-"+crypto.randomUUID());
    fs.writeFileSync(tmp,JSON.stringify(replies[0]),{flag:"wx",mode:0o600});
    fs.renameSync(tmp,path.join(dir,"last-receipt.json"));
    if (fs.readFileSync(file,"utf8")!==payload) throw Error("Queue changed. Check history.");
    fs.unlinkSync(file);
    console.log("One receipt confirmed. Packet removed.");
}
main().catch(error=>{console.error(error.message);process.exitCode=1});
