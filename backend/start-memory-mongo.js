const { MongoMemoryServer } = require("mongodb-memory-server");

(async () => {
  const mongod = await MongoMemoryServer.create({
    instance: { port: 27017, dbName: "trimmer_auth" },
  });
  console.log(`MongoDB memory server ready at ${mongod.getUri()}`);
  await new Promise(() => {});
})().catch((error) => {
  console.error("Failed to start MongoDB memory server:", error);
  process.exit(1);
});
