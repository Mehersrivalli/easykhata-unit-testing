const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_dummy_jwt_secret_key_12345";
process.env.LOG_DIR = "";

let mongoServer;

beforeAll(async () => {
  // Use in-memory MongoDB to avoid connecting to any real database
  // and to support realistic model validations, aggregations, and queries
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
}, 30000);

afterAll(async () => {
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close(true);
    }
    await mongoose.disconnect();
  } catch (err) {
    // Ignore teardown disconnect errors
  }
  if (mongoServer) {
    await mongoServer.stop({ doCleanup: true });
  }
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});
