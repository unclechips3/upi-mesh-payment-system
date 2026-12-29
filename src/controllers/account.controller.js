const mongoose = require("mongoose");
const crypto = require("crypto");

const User = require("../models/user.model");
const Account = require("../models/account.model");

// Generate a 10-digit account number
const generateAccountNumber = () => {
    return crypto.randomInt(
        1000000000,
        10000000000
    ).toString();
};

// 1. Create bank account
const createAccount = async (req, res) => {
    try {
        const { userId, bankName } = req.body || {};

        if (!userId || !bankName) {
            return res.status(400).json({
                success: false,
                message: "User ID and bank name are required"
            });
        }

        if (
            typeof userId !== "string" ||
            !mongoose.isObjectIdOrHexString(userId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        if (
            typeof bankName !== "string" ||
            !bankName.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid bank name"
            });
        }

        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        await Account.init();

        let account;

        for (let attempt = 1; attempt <= 3; attempt++) {

            const accountNumber = generateAccountNumber();

            try {
                account = await Account.create({
                    userId: user._id,
                    accountNumber,
                    bankName: bankName.trim().toUpperCase()
                });

                break;

            } catch (error) {

                if (
                    error.code === 11000 &&
                    error.keyPattern?.accountNumber
                ) {
                    continue;
                }

                throw error;
            }
        }

        if (!account) {
            return res.status(503).json({
                success: false,
                message: "Could not generate an account number"
            });
        }

        return res.status(201).json({
            success: true,
            message: "Bank account created successfully",
            account
        });

    } catch (error) {

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Invalid account data or bank name"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// 2. Retrieve accounts belonging to a user
const getAccountsByUserId = async (req, res) => {
    try {
        const { userId } = req.params;

        if (!mongoose.isObjectIdOrHexString(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const accounts = await Account.find({ userId })
            .populate("userId", "name upiId");

        return res.status(200).json({
            success: true,
            count: accounts.length,
            accounts
        });

    } catch (error) {

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// 3. Retrieve account by account number
const getAccountByNumber = async (req, res) => {
    try {
        const { accountNumber } = req.params;

        if (!/^\d{10}$/.test(accountNumber)) {
            return res.status(400).json({
                success: false,
                message: "Invalid account number"
            });
        }

        const account = await Account.findOne({
            accountNumber
        }).populate("userId", "name upiId");

        if (!account) {
            return res.status(404).json({
                success: false,
                message: "Account not found"
            });
        }

        return res.status(200).json({
            success: true,
            account
        });

    } catch (error) {

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// 4. Check account balance
const getBalance = async (req, res) => {
    try {
        const { accountNumber } = req.params;

        if (!/^\d{10}$/.test(accountNumber)) {
            return res.status(400).json({
                success: false,
                message: "Invalid account number"
            });
        }

        const account = await Account.findOne({
            accountNumber
        }).select("accountNumber bankName balance status -_id");

        if (!account) {
            return res.status(404).json({
                success: false,
                message: "Account not found"
            });
        }

        const balanceInRupees = account.balance / 100;

        return res.status(200).json({
            success: true,
            accountNumber: account.accountNumber,
            bankName: account.bankName,
            balanceInPaise: account.balance,
            balanceInRupees: balanceInRupees.toFixed(2),
            currency: "INR",
            status: account.status
        });

    } catch (error) {

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

module.exports = {
    createAccount,
    getAccountsByUserId,
    getAccountByNumber,
    getBalance
};