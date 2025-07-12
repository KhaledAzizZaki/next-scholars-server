const express = require("express");
const router = express.Router();
const { ObjectId } = require("mongodb");
// const verifyJWT = require("../middlewares/verifyJWT");
// const verifyModerator = require("../middlewares/verifyModerator");

module.exports = (db) => {
  const scholarshipsCollection = db.collection("scholarships");

  // DELETE /scholarships/:id (since it's already mounted at /scholarships)
  router.delete("/:id", async (req, res) => {
    const id = req.params.id;
    console.log("Delete ID:", id);

    try {
      const result = await scholarshipsCollection.deleteOne({
        _id: new ObjectId(id),
      });

      if (result.deletedCount > 0) {
        res.send({ success: true });
      } else {
        res.status(404).send({ error: "Scholarship not found" });
      }
    } catch (err) {
      console.error("Delete error:", err);
      res.status(500).send({ error: "Failed to delete scholarship" });
    }
  });

  // Update a scholarship
  router.patch("/:id", async (req, res) => {
    const id = req.params.id;
    const updateDoc = {
      $set: req.body,
    };
    const result = await scholarshipsCollection.updateOne(
      { _id: new ObjectId(id) },
      updateDoc
    );
    res.send(result);
  });

  return router;
};
