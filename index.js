const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
require("dotenv").config();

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

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect();

    // Add this inside run()
    const userCollection = client.db("nextScholars").collection("users");
    const scholarshipsCollection = client
      .db("nextScholars")
      .collection("scholarships");

    //
    const scholarshipsRouter = require("./routes/scholarships")(
      client.db("nextScholars")
    );
    app.use("/scholarships", scholarshipsRouter);

    // API to save user on registration/login
    app.post("/users", async (req, res) => {
      const user = req.body;

      const existing = await userCollection.findOne({ _id: user._id });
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
    app.get("/scholarships/:email", async (req, res) => {
      const email = req.params.email;

      if (!email) {
        return res.status(403).send({ error: "No user email" });
      }

      const data = await scholarshipsCollection
        .find({ postedBy: email })
        .toArray();

      res.send(data);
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
