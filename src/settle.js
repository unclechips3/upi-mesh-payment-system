const db = require("mongoose").connection;
const Account = require("./models/account.model");
const User = require("./models/user.model");
const Payment = require("./models/payment.model");

function fail(status, message) {
    throw Object.assign(new Error(message), { paymentStatus: status });
}

function replay(payment, input) {
    for (const field of ["from", "to", "upiId", "amountPaise"]) {
        if (payment[field] !== input[field]) fail(409, "Key already used for different instructions");
    }
    return { payment, replayed: true };
}

module.exports = async function settle(input) {
    const {sender, key, from, to, upiId, amountPaise} = input;
    const identity = {sender, key};
    await Payment.init();
    try {
        return await db.transaction(async session => {
            const prior = await Payment.findOne(identity).session(session);
            if (prior) return replay(prior, input);
            const receiver = await User.findOne({upiId}).session(session);
            if (!receiver) fail(404, "Receiver missing");
            if (receiver.id === String(sender)) fail(400, "Choose another user");

            // Reserving the key, debiting and crediting commit together.
            const [payment] = await Payment.create([{...input, receiver:receiver._id}], {session});
            const debit = await Account.updateOne({
                userId:sender, accountNumber:from, status:"ACTIVE",
                balance:{$gte:amountPaise}
            }, {$inc:{balance:-amountPaise}}, {session});
            if (!debit.modifiedCount) fail(409, "Source unavailable or insufficient balance");

            const credit = await Account.updateOne({
                userId:receiver._id, accountNumber:to, status:"ACTIVE",
                balance:{$lte:Number.MAX_SAFE_INTEGER - amountPaise}
            }, {$inc:{balance:amountPaise}}, {session});
            if (!credit.modifiedCount) fail(409, "Destination unavailable or mismatched");
            return {payment, replayed:false};
        }, {readPreference:"primary", readConcern:{level:"snapshot"}, writeConcern:{w:"majority"}});
    } catch (error) {
        // Another request might have committed the same key first.
        if (error.code === 11000) {
            const prior = await Payment.findOne(identity);
            if (prior) return replay(prior, input);
        }
        throw error;
    }
};
