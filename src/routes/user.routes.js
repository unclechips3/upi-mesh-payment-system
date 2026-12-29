const router = require("express").Router();
const User = require("../models/user.model");
const { searchUserByUpiId, getUserById, updateUser } = require("../controllers/user.controller");

router.get("/search", searchUserByUpiId);
router.get("/", async (req, res) => {
    const users = await User.find({ _id: req.userId });
    res.json({ success: true, count: users.length, users });
});
function self(req, res, next) {
    if (req.params.id !== req.userId) return res.sendStatus(403);
    next();
}
router.get("/:id", self, getUserById);
router.patch("/:id", self, (req, res) => {
    // Email changes require a separate verification flow.
    if (req.body?.email !== undefined) return res.sendStatus(403);
    return updateUser(req, res);
});
router.delete("/:id", (req, res) => res.sendStatus(405));
module.exports = router;
