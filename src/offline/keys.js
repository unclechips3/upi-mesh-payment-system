const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const dir = path.resolve(".mesh-local");
const file = path.join(dir,"server.pem");
if (require.main === module) {
    fs.mkdirSync(dir,{recursive:true,mode:0o700});
    if (!fs.existsSync(file)) {
        const {privateKey} = crypto.generateKeyPairSync("rsa",{modulusLength:3072});
        fs.writeFileSync(file,privateKey.export({type:"pkcs8",format:"pem"}),{flag:"wx",mode:0o600});
    }
    crypto.createPrivateKey(fs.readFileSync(file));
    console.log("Local server key ready. No transfer made.");
}
module.exports = {dir,file};
