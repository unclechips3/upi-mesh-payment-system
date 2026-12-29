const express = require("express");
const auth = require("./auth");
const app = express();
app.use(express.json({ limit: "8kb" }));
app.get("/", (req, res) => res.send("Welcome to UPI Mesh Network"));
app.get("/health", (req, res) => res.json({ success: true, message: "Server is running" }));
app.use("/api/auth", auth.router);
app.use("/api/users", auth.authenticate, require("./routes/user.routes"));
app.use("/api/accounts", auth.authenticate, require("./routes/account.routes"));
app.use("/api/payments", auth.authenticate, require("./routes/payment.routes"));
app.use("/api/offline", require("./offline/routes"));
app.use((error, req, res, next) => {
    if (error.code === 11000) return res.status(409).json({ message: "Duplicate record" });
    if (error.status === 400 || error.name === "ValidationError") return res.sendStatus(400);
    res.sendStatus(error.status === 413 ? 413 : 500);
});
module.exports = app;
