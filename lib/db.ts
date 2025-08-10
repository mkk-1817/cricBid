import { MongoClient, ServerApiVersion } from "mongodb"

let client: MongoClient | null = null

async function connect() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    throw new Error(
      "Missing MONGODB_URI. Please add your MongoDB connection string as the MONGODB_URI environment variable in your project settings.",
    )
  }
  if (client) return client
  client = new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
  })
  await client.connect()

  // Ensure indexes once
  const db = client.db("cricket_auction")
  await db.collection("games").createIndex({ code: 1 }, { unique: true })
  return client
}

export async function getDb() {
  const c = await connect()
  return c.db("cricket_auction")
}

export async function getGamesCollection() {
  const db = await getDb()
  return db.collection("games")
}
