const express = require('express')
const cors = require('cors')
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const app = express()
const port = 3000

app.use(cors())
app.use(express.json())

//Firebase
const admin = require("firebase-admin");

const serviceAccount = require("./firebase-adminsdk.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

//Dotenv
require("dotenv").config()


//MongoDB
const uri = `mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@sohansdb.zvnqwhl.mongodb.net/?appName=SohansDB`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

//Middleware
const verifyTokenMiddleware = async (req, res, next) => {
  const authorization = req.headers.authorization;
  
  if (!authorization) {
    return res.status(401).send({
      message: "Unauthorized Access, Token not Found."
    })
  }

  const token = authorization.split(' ')[1]
  // console.log(token);

  try{
    const decode = await admin.auth().verifyIdToken(token);
    console.log(decode);
    next();
  }
  catch (error){
    res.status(401).send({
      message: "Unauthorized Access."
    })
  }
  
}

async function run() {
  try {
    // await client.connect();

    const db = client.db('model-DB');
    const modelCollection = db.collection('models');
    const downloadsCollection = db.collection('downloads');


    app.get('/models', async (req, res) => {
      
      const result = await modelCollection.find().toArray();
      res.send(result);
    })

    app.get('/models/:id', async (req, res) => {
      const {id} = req.params
      const result = await modelCollection.findOne({_id: new ObjectId(id)})
      res.send({
        success: true,
        result
      })
    })

    app.get('/latest-models', async (req, res) => {
      const result = await modelCollection.find().sort({created_at: 'desc'}).limit(6).toArray();
      // console.log(result);
      res.send(result)
    })

    app.get('/my-models', verifyTokenMiddleware, async (req, res) => {
      const email = req.query.email;
      const result = await modelCollection.find({created_by: email}).toArray();
      console.log(result);
      res.send(result);
    })

    app.get('/my-downloads', verifyTokenMiddleware, async (req, res) => {
      const email = req.query.email;
      const result = await downloadsCollection.find({downloaded_by: email}).toArray();
      // console.log(result);
      res.send(result);
    })

    app.get('/search', async(req, res) => {
      const searchText = req.query.search;
      const result = await modelCollection.find({name: {$regex: searchText, $options: "i"}}).toArray();
      res.send(result);
    })

    app.put('/models/:id', verifyTokenMiddleware, async (req, res) => {
      const {id} = req.params
      const data = req.body
      // console.log({id, data});
      const update = {
        $set: data
      }
      const result = await modelCollection.updateOne({_id: new ObjectId(id)}, update)
      res.send({
        success: true,
        result 
      })
    })

    app.post('/models', verifyTokenMiddleware, async (req, res) => {
      const query = req.body
      // console.log(query);
      const result = await modelCollection.insertOne(query);
      res.send({
        success: true,
        result
      })
    })

    app.post('/downloads/:id', async (req, res) => {
      const data = req.body
      const id = req.params.id
      //downloads collection...
      const result = await downloadsCollection.insertOne(data)

      //downloads counted 
      const filter = {_id: new ObjectId(id)}
      const update = {
        $inc: {
          downloads: 1
        }
      }
      const downloadCounted = await modelCollection.updateOne(filter, update)
      res.send({result, downloadCounted})
    })

    app.delete('/models/:id', verifyTokenMiddleware, async (req, res) => {
      const id = req.params.id;
      const result = await modelCollection.deleteOne({_id: new ObjectId(id)})
      res.send(result)
    })


    // await client.db("admin").command({ ping: 1 });
    // console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);






app.get('/', (req, res) => {
   res.send("Server is running fine!");
})

app.listen(port, () => {
  console.log(`Server is listening on port ${port}`)
})