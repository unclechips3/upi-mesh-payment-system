const mongoose = require("mongoose");
const owner = {type: mongoose.Schema.Types.ObjectId, required: true, ref: "User"};
const schema = new mongoose.Schema({
    sender: owner, receiver: owner,
    key: {type: String, required: true},
    from: String, to: String, upiId: String,
    amountPaise: {type: Number, required: true, min: 1, validate: Number.isSafeInteger},
    status: {type: String, default: "SETTLED", enum: ["SETTLED"]}
}, {timestamps: true});
// One logical instruction per sender and retry key.
schema.index({sender: 1, key: 1}, {unique: true});
schema.index({receiver: 1, createdAt: -1});
schema.index({sender: 1, createdAt: -1});
module.exports = mongoose.model("Payment", schema);
