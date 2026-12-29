const router = require("express").Router();
const {rateLimit} = require("express-rate-limit");
const User = require("../models/user.model");
const Payment = require("../models/payment.model");
const {matches} = require("../secrets");
const settle = require("../settle");

router.use((req,res,next) => {res.set("Cache-Control","no-store"); next();});
router.get("/", async (req,res) => {
    const payments = await Payment.find({$or:[{sender:req.userId},{receiver:req.userId}]})
        .sort({createdAt:-1}).limit(50).select("-key -__v");
    res.json({payments});
});

const limit = rateLimit({windowMs:60000,limit:5,keyGenerator:req=>req.userId});
router.post("/", limit, async (req,res) => {
    const {from,to,upiId,amountPaise,pin} = req.body || {};
    const key = req.get("Idempotency-Key");
    const digits = value => typeof value === "string" && /^\d{10}$/.test(value);
    if (!key || !/^[a-zA-Z0-9_-]{12,80}$/.test(key) || !digits(from) || !digits(to) ||
        typeof upiId !== "string" || !/^[a-z0-9._-]{1,64}@mesh$/i.test(upiId) ||
        !Number.isSafeInteger(amountPaise) || amountPaise <= 0 ||
        typeof pin !== "string" || !/^\d{6}$/.test(pin))
        return res.status(400).json({message:"Invalid payment fields or retry key"});
    const user = await User.findById(req.userId).select("+pinHash");
    if (!user || !await matches(pin,user.pinHash))
        return res.status(403).json({message:"Incorrect demo PIN"});
    try {
        const result = await settle({sender:req.userId, key, from, to, upiId:upiId.toLowerCase(), amountPaise});
        res.status(result.replayed ? 200 : 201).json(result);
    } catch(error) {
        if (error.paymentStatus) return res.status(error.paymentStatus).json({message:error.message});
        console.error("Settlement failed", error.name, error.code);
        res.status(503).json({message:"Check history and retry with the SAME key"});
    }
});
module.exports = router;
