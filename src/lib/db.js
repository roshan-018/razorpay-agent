import { MongoClient } from "mongodb";
export async function db() {
  const uri =
    process.env.MONGODB_URI ||
    (!process.env.VERCEL && "mongodb://127.0.0.1:27017/razorpay_agent");
  if (!uri) throw Error("Missing Mongo URI");
  const name = process.env.MONGODB_DB || "razorpay_agent";
  // Next dev keeps globals across hot reloads, including changes to .env.
  const cached = globalThis.storeConnection;
  if (cached?.uri === uri && cached.name === name) return cached.ready;
  if (cached?.client) void cached.client.close().catch(() => {});
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 4000,
  });
  const ready = client
    .connect()
    .then(async (client) => {
      const database = client.db(name);
      const orders = database.collection("orders");
      await orders.createIndex({ active: 1 }, { unique: true, sparse: true });
      await orders.createIndex({ owner: 1, created: -1 });
      // Release abandoned reservations if a serverless function stopped before saving an order.
      await orders.createIndex(
        { created: 1 },
        {
          expireAfterSeconds: 600,
          partialFilterExpression: { status: "creating" },
        },
      );
      return database;
    })
    .catch((e) => {
      if (globalThis.storeConnection?.client === client)
        delete globalThis.storeConnection;
      void client.close().catch(() => {});
      throw e;
    });
  globalThis.storeConnection = { uri, name, client, ready };
  return ready;
}
