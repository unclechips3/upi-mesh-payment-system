const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const {seal,open} = require("./src/offline/packet");
test("encrypt, round trip and reject altered packets",()=>{
    const {publicKey,privateKey}=crypto.generateKeyPairSync("rsa",{modulusLength:3072});
    const packet=seal(publicKey,"demo-authorization",10000);
    assert.deepEqual(open(privateKey,packet),{permit:"demo-authorization",amountPaise:10000});
    for(const field of ["wrapped","data","iv","tag"]){
        const bytes=Buffer.from(packet[field],"base64url");
        bytes[0]^=1;
        assert.throws(()=>open(privateKey,{...packet,[field]:bytes.toString("base64url")}));
    }
});
