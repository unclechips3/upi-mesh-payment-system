const assert = require("node:assert/strict");
const test = require("node:test");
const db = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const User = require("./src/models/user.model");
const Account = require("./src/models/account.model");
const Payment = require("./src/models/payment.model");
const settle = require("./src/settle");

test("isolated payments on a temporary replica set", async (t) => {
  const rs = await MongoMemoryReplSet.create({
    binary: {
      version: "7.0.14",
    },
    replSet: {
      count: 1,
    },
  });
  t.after(async () => {
    await db.disconnect();
    await rs.stop();
  });
  await db.connect(rs.getUri("lab"));
  process.env.JWT_SECRET = require("node:crypto")
    .randomBytes(32)
    .toString("hex");
  const server = require("./src/app").listen(0, "127.0.0.1");
  t.after(() => server.close());
  await require("node:events").once(server, "listening");
  const api = "http://127.0.0.1:" + server.address().port + "/api/";
  const credentials = {
    name: "Sender",
    email: "sender@example.com",
    upiId: "sender@mesh",
    password: "password-for-test",
    pin: "654321",
  };
  const call = (route, body, token, key = "demo_payment_01") =>
    fetch(api + route, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
        "Idempotency-Key": key,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  const sender = (await (await call("auth/register", credentials)).json()).id;
  const token = (await (await call("auth/login", credentials)).json()).token;
  const from = "8484170976",
    to = "7000000001",
    upiId = "rahul-demo@mesh";
  const receiver = await User.create({
    name: "Rahul",
    upiId,
    email: "rahul-demo@example.com",
  });
  await Account.create([
    { accountNumber: from, userId: sender, balance: 500000, bankName: "SBI" },
    {
      accountNumber: to,
      userId: receiver.id,
      balance: 100000,
      bankName: "HDFC",
    },
  ]);
  const amounts = async () =>
    (await Account.find().sort({ accountNumber: -1 })).map((a) => a.balance);
  const input = { from, to, upiId, amountPaise: 50000, pin: credentials.pin };
  assert.equal((await call("payments", input)).status, 401);
  assert.equal(
    (await call("payments", { ...input, pin: "000000" }, token)).status,
    403,
  );
  assert.equal(
    (await call("payments", { ...input, amountPaise: -1 }, token)).status,
    400,
  );
  const responses = await Promise.all(
    [1, 2, 3].map(() => call("payments", input, token)),
  );
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 200, 201]);
  assert.deepEqual(await amounts(), [450000, 150000]);
  const tx = {
    from,
    to,
    upiId,
    amountPaise: 50000,
    sender,
    key: "demo_payment_01",
  };
  await assert.rejects(
    settle({ ...tx, amountPaise: 1 }),
    /different instructions/,
  );
  await assert.rejects(
    settle({ ...tx, key: "fail", to: "9999999999" }),
    /Destination/,
  );
  await assert.rejects(
    settle({ ...tx, key: "broke", amountPaise: 500000 }),
    /insufficient/,
  );
  await assert.rejects(
    settle({ ...tx, key: "wrong", sender: receiver.id, upiId: "sender@mesh" }),
    /Source/,
  );
  assert.deepEqual(await amounts(), [450000, 150000]);
  assert.equal(await Payment.countDocuments(), 1);
  assert.equal(
    (await (await call("payments", null, token)).json()).payments.length,
    1,
  );
  const race = await Promise.allSettled(
    ["a", "b"].map((key) => settle({ ...tx, key, amountPaise: 400000 })),
  );
  assert.equal(race.filter((x) => x.status === "fulfilled").length, 1);
  assert.deepEqual(await amounts(), [50000, 550000]);
});
