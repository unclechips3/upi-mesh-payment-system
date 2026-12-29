const mongoose = require("mongoose");

const accountSchema = new mongoose.Schema({

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },

    accountNumber: {
        type: String,
        required: true,
        unique: true,
        immutable: true
    },

    bankName: {
        type: String,
        required: true,
        trim: true,
        uppercase: true,
        enum: ["SBI", "HDFC", "ICICI", "AXIS", "PNB"]
    },

    balance: {
        type: Number,
        default: 0,
        min: 0,
        required: true,
        validate: {
            validator: Number.isSafeInteger,
            message: "Balance must be an integer in paise"
        }
    },

    status: {
        type: String,
        enum: ["ACTIVE", "BLOCKED", "CLOSED"],
        default: "ACTIVE",
        required: true
    }

}, { timestamps: true });

const Account = mongoose.model("Account", accountSchema);

module.exports = Account;