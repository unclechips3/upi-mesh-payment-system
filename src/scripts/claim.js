require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/user.model");
const { valid, hash } = require("../secrets");
async function claim() {
    const { DEMO_PASSWORD: password, DEMO_PIN: pin } = process.env;
    if (!valid(password, pin)) throw Error("Invalid input");
    await mongoose.connect(process.env.MONGO_URI);
    const result = await User.updateOne({
        _id: "6b3387728a97e663a197a2f5", upiId: "rishit@mesh",
        passwordHash: { $exists: false }, pinHash: { $exists: false }
    }, { $set: { passwordHash: await hash(password), pinHash: await hash(pin) } });
    console.log(result.modifiedCount ? "Login enabled" : "No change. Already set up or user missing.");
}
claim().catch(e => { console.error("Setup failed", e.name); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
