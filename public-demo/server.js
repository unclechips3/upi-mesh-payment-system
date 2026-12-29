// Public exhibition only. No .env, Atlas access or personal credentials.
const express = require("express");
const {rateLimit} = require("express-rate-limit");
const crypto = require("node:crypto");
const {open} = require("./packet");
const app = express();
const sessions = new Map();
const id = () => crypto.randomBytes(24).toString("hex");
const {privateKey, publicKey} = crypto.generateKeyPairSync("rsa",{modulusLength:3072});
const pem = publicKey.export({type:"spki",format:"pem"});
const lifetime = 30 * 60 * 1000;
function expire() {
    for(const [key,s] of sessions) if(s.until<=Date.now()) sessions.delete(key);
}
setInterval(expire,60000).unref();
app.disable("x-powered-by");
app.use((req,res,next)=>{
    res.set({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",
        "Content-Security-Policy":"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"});
    next();
});
app.get("/health",(_,res)=>res.json({ok:true}));
app.use(express.static(__dirname+"/web"));
app.use("/api",rateLimit({limit:600,windowMs:60000,keyGenerator:()=>"global"}));
app.use(express.json({limit:"5kb"}));
app.post("/api/session", (req,res)=>{
    expire();
    if(sessions.size>=500) return res.sendStatus(503);
    const token=id();
    sessions.set(token,{alias:id(),until:Date.now()+lifetime, balance:500000, recipient:100000, ledger:[], permits:new Map()});
    res.json({token});
});
app.post("/api/offline/ingest", (req,res)=>{
    try {
        const {permit,amountPaise:amount}=open(privateKey,req.body);
        const [sid,key]=permit.split(".");
        const s=Array.from(sessions.values()).find(item=>item.alias===sid);
        const ticket=s?.permits.get(key);
        if (!ticket || Date.now()>=s.until || !Number.isInteger(amount) || amount<100 ||
            amount>10000 || amount%100) return res.sendStatus(400);
        if(ticket.receipt) {
            if(ticket.amount!==amount) return res.sendStatus(409);
            return res.json({receipt:ticket.receipt,replayed:true});
        }
        if(s.balance<amount) return res.sendStatus(409);
        // Synchronous single-process demo. The local project uses MongoDB transactions.
        const receipt=crypto.randomUUID();
        s.balance-=amount;
        s.recipient+=amount;
        Object.assign(ticket,{receipt,amount});
        s.ledger.unshift({_id:receipt,from:"8000000001",upiId:"rahul-demo@mesh",
            amountPaise:amount,createdAt:new Date()});
        res.status(201).json({receipt,replayed:false});
    } catch {res.sendStatus(400);}
});
app.use("/api",(req,res,next)=>{
    req.token=req.get("Authorization")?.match(/^Bearer ([a-f0-9]{48})$/)?.[1];
    req.demo=sessions.get(req.token);
    if(!req.demo || Date.now()>=req.demo.until) return res.status(401).json({message:"Session expired. Reload to restart."});
    next();
});
app.get("/api/accounts",(req,res)=>res.json({accounts:[{bankName:"Demo Bank",accountNumber:"8000000001",balance:req.demo.balance}]}));
app.get("/api/payments",(req,res)=>res.json({payments:req.demo.ledger}));
app.post("/api/offline/permit",(req,res)=>{
    if(req.demo.permits.size>=50) return res.sendStatus(429);
    const key=id();
    req.demo.permits.set(key,{});
    res.json({permit:req.demo.alias+"."+key,publicKey:pem});
});
app.use((err,req,res,next)=>res.sendStatus(400));
app.listen(Number(process.env.PORT||3100),"0.0.0.0",()=>console.log("Public demo ready"));
