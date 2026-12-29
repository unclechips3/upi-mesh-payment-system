const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    upiId: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Older users have no credentials until the local setup script runs.
    passwordHash: { type: String, select: false },
    pinHash: { type: String, select: false }
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
