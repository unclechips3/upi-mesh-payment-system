const router = require("express").Router();
const {rateLimit} = require("express-rate-limit");
const {authenticate} = require("../auth");
const {matches} = require("../secrets");
const Account = require("../models/account.model");
const User = require("../models/user.model");
const settle = require("../settle");
const jwt = require("jsonwebtoken");
const crypto = require("node:crypto");
const fs = require("node:fs");
const {open} = require("./packet");
const {file} = require("./keys");
const issuer = "mesh-offline";
const audience = "mesh-ingest";
const signingKey = crypto.createHmac("sha256",process.env.JWT_SECRET).update("offline-v1").digest();
const privateKey = crypto.createPrivateKey(fs.readFileSync(file));
const publicKey = crypto.createPublicKey(privateKey).export({type:"spki",format:"pem"});
const pinLimit = rateLimit({limit:5,windowMs:60000,keyGenerator:req=>req.userId});
router.use((req,res,next)=>{res.set("Cache-Control","no-store"); next();});

// One online PIN approval authorizes one future demo transfer up to ₹100.
router.post("/permit",authenticate,pinLimit,async (req,res)=>{
    const {from,to,upiId,pin} = req.body || {};
    const valid = n => typeof n==="string" && /^\d{10}$/.test(n);
    if (!valid(from)||!valid(to)||typeof upiId!=="string"||!/^[-a-z0-9._]{1,64}@mesh$/.test(upiId)
        ||typeof pin!=="string"||!/^\d{6}$/.test(pin)) return res.sendStatus(400);
    const sender = await User.findById(req.userId).select("+pinHash");
    if (!sender || !await matches(pin,sender.pinHash)) return res.sendStatus(403);
    const receiver = await User.findOne({upiId});
    if (!receiver || receiver.id===req.userId ||
        !await Account.exists({userId:req.userId,accountNumber:from,status:"ACTIVE"}) ||
        !await Account.exists({userId:receiver.id,accountNumber:to,status:"ACTIVE"}))
        return res.sendStatus(404);
    const permit = jwt.sign({from,to,upiId,cap:10000},signingKey,{
        algorithm:"HS256", issuer,audience,subject:req.userId,jwtid:crypto.randomUUID(),expiresIn:"24h"
    });
    res.json({permit,publicKey});
});

// A relay needs only the sealed envelope. Never return private ledger fields.
router.post("/ingest",rateLimit({limit:40,windowMs:60000}),async (req,res)=>{
    let input;
    try {
        const {permit,amountPaise} = open(privateKey,req.body);
        const p = jwt.verify(permit,signingKey,{issuer,audience,algorithms:["HS256"],maxAge:"24h"});
        if (!Number.isSafeInteger(amountPaise)||amountPaise<1||amountPaise>p.cap) throw Error();
        input = {sender:p.sub,key:"offline-"+p.jti,from:p.from,to:p.to,upiId:p.upiId,amountPaise};
    } catch {
        return res.status(400).json({message:"Invalid or expired packet"});
    }
    try {
        const {payment,replayed} = await settle(input);
        res.status(replayed?200:201).json({receipt:payment.id,replayed});
    } catch (err) {
        res.status(err.paymentStatus || 503).json({message:"Not confirmed. Check transaction history."});
    }
});
module.exports = router;
