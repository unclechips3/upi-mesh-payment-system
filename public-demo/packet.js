const crypto = require("node:crypto");
const encode = buffer => buffer.toString("base64url");
function decode(value, size) {
    if (typeof value !== "string" || !value) throw Error("Invalid packet");
    const bytes = Buffer.from(value, "base64url");
    if (encode(bytes) !== value || (size && bytes.length !== size)) throw Error("Invalid field");
    return bytes;
}
function rsa(key) {
    return {key, padding:crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash:"sha256"};
}

// Simulated sender. A fresh AES key and IV are generated for each envelope.
function seal(publicKey, permit, amountPaise) {
    const key = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const plaintext = JSON.stringify({permit,amountPaise});
    const encrypted = Buffer.concat([cipher.update(plaintext,"utf8"),cipher.final()]);
    return {
        wrapped: encode(crypto.publicEncrypt(rsa(publicKey),key)),
        iv: encode(iv), data: encode(encrypted), tag: encode(cipher.getAuthTag())
    };
}

// Settlement server only. Authenticate the complete message before parsing.
function open(privateKey, packet) {
    const key = crypto.privateDecrypt(rsa(privateKey),decode(packet.wrapped,384));
    const cipher = crypto.createDecipheriv("aes-256-gcm",key,decode(packet.iv,12));
    cipher.setAuthTag(decode(packet.tag,16));
    const bytes = Buffer.concat([cipher.update(decode(packet.data)),cipher.final()]);
    return JSON.parse(bytes.toString("utf8"));
}
module.exports = {seal,open};
