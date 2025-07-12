const admin = require("firebase-admin");

const verifyModerator = (req, res, next) => {
  if (req.user.role !== "moderator") {
    return res
      .status(403)
      .json({ error: "Access denied: Moderator role required" });
  }
  next();
};
