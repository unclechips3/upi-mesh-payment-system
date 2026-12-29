const express = require("express");
const jwt = require("jsonwebtoken");
const { rateLimit } = require("express-rate-limit");
const User = require("./models/user.model");
const { valid, hash, matches } = require("./secrets");
const router = express.Router();

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 64) throw Error("Set JWT_SECRET before starting");
const claims = { issuer: "mesh-local", audience: "mesh-dashboard" };

router.use(rateLimit({ windowMs: 60000, limit: 10 }));

function validEmail(email) {
    return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post("/register", async (req, res) => {
    const { name, email, upiId, password, pin } = req.body || {};
    if (typeof name !== "string" || !name.trim() || !validEmail(email) ||
        typeof upiId !== "string" || !/^[a-z0-9._-]+@mesh$/i.test(upiId) ||
        !valid(password, pin)) {
        return res.status(400).json({ message: "Check name, email, @mesh ID, password and demo PIN" });
    }
    const passwordHash = await hash(password);
    const pinHash = await hash(pin);
    // Insert only. Public registration cannot claim an existing account.
    const user = await User.create({ name, email, upiId, passwordHash, pinHash });
    res.status(201).json({ id: user.id, upiId: user.upiId });
});

router.post("/login", async (req, res) => {
    const { email, password } = req.body || {};
    if (!validEmail(email) || typeof password !== "string" || password.length > 128)
        return res.status(400).json({ message: "Invalid input" });
    const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordHash");
    if (!user || !await matches(password, user.passwordHash))
        return res.status(401).json({ message: "Invalid credentials" });

    // Only the database ID goes in the subject claim.
    const token = jwt.sign({}, secret, {
        ...claims, subject: user.id, expiresIn: "30m", algorithm: "HS256"
    });
    res.set("Cache-Control", "no-store").json({ token });
});

function authenticate(req, res, next) {
    try {
        const token = req.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
        req.userId = jwt.verify(token, secret, { ...claims, algorithms: ["HS256"] }).sub;
    } catch {
        return res.status(401).json({ message: "Log in again" });
    }
    next();
}

module.exports = { router, authenticate };
