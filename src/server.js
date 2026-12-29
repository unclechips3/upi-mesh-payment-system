require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");
async function start() {
    await connectDB();
    const port = Number(process.env.PORT || 3000);
    app.listen(port, "127.0.0.1", () => console.log("Running at http://127.0.0.1:" + port));
}
start().catch(error => { console.error(error.name); process.exitCode = 1; });
