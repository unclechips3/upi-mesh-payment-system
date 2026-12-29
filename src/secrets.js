const crypto = require("node:crypto");
const scrypt = require("node:util").promisify(crypto.scrypt);

function valid(password, pin) {
    return typeof password === "string" && password.length >= 12 &&
        password.length <= 128 && typeof pin === "string" && /^\d{6}$/.test(pin);
}

// Derive a key asynchronously so Express can handle other requests.
async function derive(value, salt) {
    return scrypt(value, salt, 64, {
        N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024
    });
}

async function hash(value) {
    const salt = crypto.randomBytes(16).toString("hex");
    const key = await derive(value, salt);
    return salt + ":" + key.toString("hex");
}

async function matches(value, saved) {
    if (!saved || typeof value !== "string") return false;
    const [salt, hex] = saved.split(":");
    const actual = await derive(value, salt);
    return crypto.timingSafeEqual(actual, Buffer.from(hex, "hex"));
}

module.exports = { valid, hash, matches };
