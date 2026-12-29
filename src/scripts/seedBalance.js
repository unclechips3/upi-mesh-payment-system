require("dotenv").config();

const mongoose = require("mongoose");

const connectDB = require("../config/db");

const Account = require("../models/account.model");

// Add virtual test funds
const seedBalance = async () => {
    try {

        // Connect to MongoDB
        await connectDB();

        // Virtual SBI account
        const accountNumber = "8484170976";

        // Amount in rupees
        const amount = 5000;

        // Convert rupees into paise
        const amountInPaise = amount * 100;

        // Add funds only to an eligible account
        const account = await Account.findOneAndUpdate(
            {
                accountNumber,
                status: "ACTIVE",
                balance: 0
            },
            {
                $inc: {
                    balance: amountInPaise
                }
            },
            {
                returnDocument: "after"
            }
        );

        if (!account) {
            console.log(
                "Account not found, inactive or already funded"
            );

            return;
        }

        console.log("Virtual funds added successfully");

        console.log(
            "Account number:",
            account.accountNumber
        );

        console.log(
            "Bank name:",
            account.bankName
        );

        console.log(
            "Balance in paise:",
            account.balance
        );

        console.log(
            "Balance in rupees:",
            (account.balance / 100).toFixed(2)
        );

    } catch (error) {

        console.error(
            "Failed to add virtual funds:",
            error.name
        );

        process.exitCode = 1;

    } finally {

        await mongoose.disconnect();

        console.log("Database disconnected");
    }
};

seedBalance();