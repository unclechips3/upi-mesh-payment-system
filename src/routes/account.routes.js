const router = require("express").Router();
const Account = require("../models/account.model");
const { createAccount, getAccountsByUserId } = require("../controllers/account.controller");

// Trust the authenticated identity, never a client-supplied owner.
router.post("/", (req, res) => {
    req.body = { bankName: req.body?.bankName, userId: req.userId };
    return createAccount(req, res);
});

router.get("/user/:userId", (req, res) => {
    if (req.params.userId !== req.userId) return res.sendStatus(403);
    return getAccountsByUserId(req, res);
});

router.get("/", async (req, res) => {
    const accounts = await Account.find({ userId: req.userId });
    res.json({ success: true, count: accounts.length, accounts });
});

// Query by owner AND number. A different owner's account looks absent.
async function owned(req, res, next) {
    const { accountNumber } = req.params;
    if (!/^\d{10}$/.test(accountNumber)) return res.sendStatus(400);
    req.account = await Account.findOne({ accountNumber, userId: req.userId });
    if (!req.account) return res.status(404).json({ message: "Account not found" });
    next();
}

router.get("/number/:accountNumber", owned, async (req, res) => {
    await req.account.populate("userId", "name upiId");
    res.json({ success: true, account: req.account });
});

router.get("/balance/:accountNumber", owned, (req, res) => {
    const { accountNumber, bankName, status, balance } = req.account;
    res.json({ success: true, accountNumber, bankName, status, currency: "INR",
        balanceInPaise: balance, balanceInRupees: (balance / 100).toFixed(2) });
});
module.exports = router;
