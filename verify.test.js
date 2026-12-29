// In-memory doubles for the database and the pre-existing controllers.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
process.env.JWT_SECRET = require("node:crypto").randomBytes(32).toString("hex");
function stub(file, exports) {
    const id = path.resolve(__dirname, file + ".js");
    require.cache[id] = { id, filename:id, loaded:true, exports };
}
const User = require("./src/models/user.model");
let user;
User.create = async fields => (user = new User(fields));
User.findOne = () => ({select: () => user});
const number = "8484170976";
let owner;
stub("src/models/account.model", {findOne: async filter =>
    filter.userId === owner && filter.accountNumber === number ?
    {balance:500000,accountNumber:number} : null});
const noop = (req,res) => res.sendStatus(501);
stub("src/controllers/user.controller", {getUserById:noop,searchUserByUpiId:noop});
stub("src/controllers/account.controller", {createAccount:noop,getAccountsByUserId:noop});
test("local auth and owner isolation", async t => {
    const server = require("./src/app").listen(0,"127.0.0.1");
    t.after(() => server.close());
    await require("node:events").once(server,"listening");
    const url = "http://127.0.0.1:"+server.address().port+"/api/";
    const data = {name:"Test",email:"test@example.com",upiId:"test@mesh",password:"Example12345678",pin:"123456"};
    const post = (route, body) => fetch(url+"auth/"+route, {method:"POST",
        headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const get = token => fetch(url+"accounts/balance/"+number,{headers:{Authorization:"Bearer "+token}});
    assert.equal((await post("register", data)).status,201);
    assert.ok(await require("./src/secrets").matches(data.pin,user.pinHash));
    assert.equal((await post("login",{...data,password:"wrong"})).status,401);
    owner = user.id;
    const {token} = await (await post("login",data)).json();
    assert.equal((await get("invalid")).status,401);
    assert.equal((await (await get(token)).json()).balanceInRupees,"5000.00");
    await post("register",{...data,email:"other@example.com",upiId:"other@mesh"});
    const other = await (await post("login",{...data,email:"other@example.com"})).json();
    assert.equal((await get(other.token)).status,404);
});
