// Explicit local fixture only. Never reset an existing balance.
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/user.model");
const Account = require("../models/account.model");
const Payment = require("../models/payment.model");
const uid = "70a000000000000000000001";
const aid = "70a000000000000000000002";
const upiId = "rahul-demo@mesh";
const accountNumber = "7000000001";

async function setup() {
    await mongoose.connect(process.env.MONGO_URI);
    await Promise.all([User.init(), Account.init(), Payment.init()]);
    const indexes = await Payment.collection.indexes();
    if (!indexes.some(i=>i.unique && i.key.sender===1 && i.key.key===1 && Object.keys(i.key).length===2))
        throw Error("Missing retry index");
    await mongoose.connection.transaction(async session => {
        let user = await User.findById(uid).select("+passwordHash +pinHash").session(session);
        if (!user) {
            [user] = await User.create([{_id:uid, name:"Rahul Demo",email:"rahul-demo@example.com",upiId}],{session});
        }
        if (user.upiId!==upiId || user.passwordHash || user.pinHash) throw Error("Fixture conflict");
        let account = await Account.findById(aid).session(session);
        if (!account) {
            [account] = await Account.create([{_id:aid,userId:uid,accountNumber,bankName:"HDFC",balance:100000}],{session});
        }
        if (account.accountNumber!==accountNumber || String(account.userId)!==uid) throw Error("Fixture conflict");
    });
    console.log("Demo receiver ready. Existing balances preserved.");
}
setup().catch(e=>{console.error("Setup failed. Check Atlas access, transaction support and fixture collisions.",e.name,e.code);process.exitCode=1})
.finally(()=>mongoose.disconnect());
