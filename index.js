const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
require("dotenv").config();
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const jwt = require("jsonwebtoken");

const app = express();
const port = process.env.PORT || 3000;

//middleware
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json());

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(process.env.MONGODB_URI, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// jwt middlewares
const verifyJWT = async (req, res, next) => {
  const token = req?.headers?.authorization?.split(" ")[1];

  if (!token) return res.status(401).send({ message: "Unauthorized Access!" });

  jwt.verify(token, process.env.JWT_SECRET_KEY, (err, decoded) => {
    if (err) {
      console.log(err);
      return res.status(401).send({ message: "Unauthorized Access!" });
    }
    req.tokenEmail = decoded.email;
    next();
  });
};

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect();

    // Add this inside run()
    const userCollection = client.db("nextScholars").collection("users");
    const scholarshipsCollection = client
      .db("nextScholars")
      .collection("scholarships");
    const appliedScholarshipsCollection = client
      .db("nextScholars")
      .collection("appliedScholarships");
    const reviewsCollection = client.db("nextScholars").collection("reviews");

    //
    const scholarshipsRouter = require("./routes/scholarships")(
      client.db("nextScholars")
    );
    app.use("/scholarships", scholarshipsRouter);

    // generate jwt
    app.post("/jwt", (req, res) => {
      // user hocche payload/data
      const user = { email: req.body.email };

      // token creation (payload/data encode)
      const token = jwt.sign(user, process.env.JWT_SECRET_KEY, {
        expiresIn: "1d",
      });

      // send token in response for localstorage method
      res.send({ token, message: "JWT Created Successfully!" });
    });

    // API to save user on registration/login
    app.post("/users", async (req, res) => {
      const user = req.body;

      const existing = await userCollection.findOne({ email: user.email });
      if (existing) {
        return res.status(200).send({ message: "User already exists" });
      }

      user.role = "user";
      user.createdAt = new Date();

      const result = await userCollection.insertOne(user);
      res.status(201).send(result);
    });

    // Get single user by email
    app.get("/users/:email", async (req, res) => {
      const email = req.params.email;

      try {
        const user = await userCollection.findOne({ email });

        if (!user) {
          return res.status(404).json({ message: "User not found" });
        }

        res.send(user);
      } catch (error) {
        console.error("Failed to fetch user", error);
        res.status(500).json({ message: "Internal Server Error" });
      }
    });

    //
    app.post("/scholarships", async (req, res) => {
      try {
        const newScholarship = req.body;
        const result = await scholarshipsCollection.insertOne(newScholarship);
        res.status(201).send(result);
      } catch (err) {
        console.error("Error adding scholarship:", err);
        res.status(500).send({ error: "Internal Server Error" });
      }
    });

    //
    app.get("/scholarships", async (req, res) => {
      const data = await scholarshipsCollection.find().toArray();

      res.send(data);
    });

    //
    app.get("/allScholarships", async (req, res) => {
      const { search = "", page = 1, limit = 6 } = req.query;
      const skip = (parseInt(page) - 1) * parseInt(limit);

      const searchRegex = new RegExp(search, "i");

      const query = {
        $or: [
          { scholarshipName: { $regex: searchRegex } },
          { universityName: { $regex: searchRegex } },
          { degree: { $regex: searchRegex } },
        ],
      };

      try {
        const scholarships = await scholarshipsCollection
          .find(query)
          .skip(skip)
          .limit(parseInt(limit))
          .toArray();

        const total = await scholarshipsCollection.countDocuments(query);

        res.send({
          scholarships,
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total / limit),
        });
      } catch (error) {
        res.status(500).json({ error: "Failed to fetch scholarships" });
      }
    });

    // GET single scholarship by ID
    app.get("/scholarships/details/:id", verifyJWT, async (req, res) => {
      const { id } = req.params;
      try {
        const scholarship = await scholarshipsCollection.findOne({
          _id: new ObjectId(id),
        });
        if (!scholarship)
          return res.status(404).json({ error: "Scholarship not found" });
        res.send(scholarship);
      } catch (error) {
        res.status(500).json({ error: "Failed to fetch scholarship details" });
      }
    });

    //
    app.post("/create-payment-intent", async (req, res) => {
      try {
        const { amount } = req.body;

        if (!amount || amount < 100) {
          return res.status(400).send({ error: "Invalid payment amount." });
        }

        const paymentIntent = await stripe.paymentIntents.create({
          amount,
          currency: "usd",
          payment_method_types: ["card"],
        });

        res.send({ clientSecret: paymentIntent.client_secret });
      } catch (err) {
        res.status(500).send({ error: err.message });
      }
    });

    //
    app.post("/appliedScholarships", async (req, res) => {
      try {
        const applicationData = req.body;

        // Basic validation
        if (
          !applicationData.userEmail ||
          !applicationData.scholarshipId ||
          !applicationData.photo
        ) {
          return res.status(400).json({ message: "Missing required fields" });
        }

        // ✅ Convert scholarshipId string to ObjectId
        applicationData.scholarshipId = new ObjectId(
          applicationData.scholarshipId
        );

        // Add applicationDate and status if not already added
        if (!applicationData.applyDate) {
          applicationData.applyDate = new Date();
        }
        if (!applicationData.status) {
          applicationData.status = "pending";
        }

        const result = await appliedScholarshipsCollection.insertOne(
          applicationData
        );

        res.status(201).json({
          message: "Application submitted successfully",
          insertedId: result.insertedId,
        });
      } catch (error) {
        console.error("Error saving application:", error);
        res.status(500).json({ message: "Server error" });
      }
    });

    //
    app.get("/appliedScholarships/user/:email", verifyJWT, async (req, res) => {
      try {
        const email = req.params.email;
        const decodedEmail = req.tokenEmail;

        if (decodedEmail !== email) {
          return res.status(403).send({ message: "Forbidden Access!" });
        }

        const result = await appliedScholarshipsCollection
          .aggregate([
            {
              $match: { userEmail: email },
            },
            {
              $lookup: {
                from: "scholarships",
                localField: "scholarshipId",
                foreignField: "_id",
                as: "scholarshipInfo",
              },
            },
            {
              $unwind: "$scholarshipInfo",
            },
            {
              $project: {
                userEmail: 1,
                userName: 1,
                degree: 1,
                subjectCategory: 1,
                universityName: 1,
                address: 1,
                feedback: 1,
                status: 1,
                scholarshipId: 1,
                phone: 1,
                studyGap: 1,
                ssc: 1,
                hsc: 1,
                gender: 1,
                applicationFees: "$scholarshipInfo.applicationFees",
                serviceCharge: "$scholarshipInfo.serviceCharge",
              },
            },
          ])
          .toArray();

        res.send(result);
      } catch (error) {
        console.error("Error fetching user applications:", error);
        res.status(500).send({ error: "Internal Server Error" });
      }
    });

    //
    app.delete("/appliedScholarships/cancel/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const result = await appliedScholarshipsCollection.deleteOne({
          _id: new ObjectId(id),
        });

        if (result.deletedCount === 1) {
          res.send({
            success: true,
            message: "Application deleted successfully",
          });
        } else {
          res
            .status(404)
            .send({ success: false, message: "Application not found" });
        }
      } catch (err) {
        res
          .status(500)
          .send({ success: false, message: "Failed to delete application" });
      }
    });

    //
    app.patch("/appliedScholarships/:id", async (req, res) => {
      const id = req.params.id;
      const updated = req.body;

      try {
        const result = await appliedScholarshipsCollection.updateOne(
          { _id: new ObjectId(id), status: "pending" },
          { $set: updated }
        );

        if (result.modifiedCount > 0) {
          res.send({ message: "Application updated" });
        } else {
          res.status(400).send({ message: "Update failed or not allowed" });
        }
      } catch (err) {
        console.error("Update error:", err);
        res.status(500).send({ error: "Internal Server Error" });
      }
    });

    // POST a new review
    app.post("/reviews", async (req, res) => {
      try {
        const review = req.body;
        // console.log(review);

        // Basic validation
        if (
          !review.universityName ||
          !review.userName ||
          !review.userEmail ||
          !review.userImage ||
          !review.rating ||
          !review.comment
        ) {
          return res.status(400).json({ message: "Missing required fields" });
        }

        review.applicationId = new ObjectId(review.applicationId);
        review.scholarshipId = new ObjectId(review.scholarshipId);

        const result = await reviewsCollection.insertOne(review);

        res.status(201).json({
          message: "Review submitted successfully",
          insertedId: result.insertedId,
        });
      } catch (error) {
        console.error("Error submitting review:", error);
        res.status(500).json({ message: "Server error" });
      }
    });

    //
    app.get("/reviews/user/:email", verifyJWT, async (req, res) => {
      try {
        const email = req.params.email;
        const decodedEmail = req.tokenEmail;

        if (decodedEmail !== email) {
          return res.status(403).send({ message: "Forbidden Access!" });
        }

        const result = await reviewsCollection
          .find({ userEmail: email })
          .toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ error: "Internal Server Error" });
      }
    });

    //
    app.patch("/reviews/:id", async (req, res) => {
      const id = req.params.id;
      const updateData = req.body;
      const result = await reviewsCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: updateData }
      );
      res.send(result);
    });

    //
    app.delete("/reviews/:id", async (req, res) => {
      const id = req.params.id;
      const result = await reviewsCollection.deleteOne({
        _id: new ObjectId(id),
      });
      res.send(result);
    });

    //
    // GET all reviews
    app.get("/reviews", verifyJWT, async (req, res) => {
      try {
        const result = await reviewsCollection
          .aggregate([
            {
              $addFields: {
                scholarshipId: { $toObjectId: "$scholarshipId" },
              },
            },
            {
              $lookup: {
                from: "scholarships",
                localField: "scholarshipId",
                foreignField: "_id",
                as: "scholarshipInfo",
              },
            },
            {
              $unwind: "$scholarshipInfo",
            },
            {
              $project: {
                universityName: 1,
                reviewDate: 1,
                rating: 1,
                comment: 1,
                userImage: 1,
                userName: 1,
                scholarshipId: 1,
                subjectCategory: "$scholarshipInfo.subjectCategory",
              },
            },
          ])
          .toArray();
        res.send(result);
      } catch (error) {
        console.error("Error fetching all reviews", error);
        res.status(500).json({ error: "Internal Server Error" });
      }
    });

    //
    app.get("/reviews/:id", async (req, res) => {
      const { id } = req.params;
      // console.log(id);

      try {
        const reviews = await reviewsCollection
          .find({ scholarshipId: new ObjectId(id) }) // Match reviews with this scholarshipId
          .toArray();

        if (!reviews) return null;

        const totalRating = reviews.reduce(
          (sum, review) => sum + (review.rating || 0),
          0
        );
        const avgRating =
          reviews.length > 0 ? (totalRating / reviews.length).toFixed(1) : null;

        res.send(avgRating); // always an array
      } catch (error) {
        console.error("Error fetching reviews:", error);
        res.status(500).json({ error: "Failed to fetch reviews" });
      }
    });

    //
    app.get("/allAppliedScholarships", verifyJWT, async (req, res) => {
      try {
        const applications = await appliedScholarshipsCollection
          .find()
          .toArray();
        res.status(200).json(applications);
      } catch (error) {
        console.error("Failed to fetch applications:", error);
        res.status(500).json({ message: "Failed to fetch applications" });
      }
    });

    //
    app.patch("/applications/status/:id", async (req, res) => {
      const { id } = req.params;
      const { status } = req.body; // Expecting: "Rejected", "Processing", etc.

      try {
        const result = await appliedScholarshipsCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: { status: status } }
        );

        if (result.modifiedCount > 0) {
          res.status(200).json({ message: "Status updated successfully" });
        } else {
          res
            .status(404)
            .json({ message: "Application not found or already updated" });
        }
      } catch (error) {
        console.error("Failed to update status:", error);
        res.status(500).json({ message: "Failed to update status" });
      }
    });

    //
    app.get("/users", verifyJWT, async (req, res) => {
      try {
        const role = req.query.role;
        let query = {};
        if (role) {
          query = { role };
        }
        const users = await userCollection.find(query).toArray();
        res.status(200).json(users);
      } catch (error) {
        console.error("Error fetching users:", error);
        res.status(500).json({ message: "Server error" });
      }
    });

    //
    app.patch("/users/role/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const { role } = req.body;

        if (!["user", "moderator", "admin"].includes(role)) {
          return res.status(400).json({ message: "Invalid role" });
        }

        const result = await userCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: { role: role } }
        );

        if (result.modifiedCount === 0) {
          return res
            .status(404)
            .json({ message: "User not found or already in this role" });
        }

        res.status(200).json({ message: "User role updated successfully" });
      } catch (error) {
        console.error("Error updating role:", error);
        res.status(500).json({ message: "Server error" });
      }
    });

    //
    app.delete("/users/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const result = await userCollection.deleteOne({
          _id: new ObjectId(id),
        });

        if (result.deletedCount === 0) {
          return res.status(404).json({ message: "User not found" });
        }

        res.status(200).json({ message: "User deleted successfully" });
      } catch (error) {
        console.error("Error deleting user:", error);
        res.status(500).json({ message: "Server error" });
      }
    });

    app.get("/scholarship-reviews/:id", async (req, res) => {
      const { id } = req.params;
      console.log(id);
      try {
        const reviews = await reviewsCollection
          .find({ scholarshipId: new ObjectId(id) }) // use ObjectId if needed
          .toArray();

        if (!reviews) return null;

        res.send(reviews);
      } catch (error) {
        console.error("Failed to fetch reviews:", error);
        res.status(500).json({ error: "Internal Server Error" });
      }
    });

    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Simple Next Scholars Server crud server running");
});

app.listen(port, () => {
  console.log(`Simple crud server running at: ${port}`);
});
