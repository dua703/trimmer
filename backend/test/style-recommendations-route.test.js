process.env.NODE_ENV = "test";
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/trimmer_auth_test";
process.env.JWT_SECRET ||= "test-jwt-secret-with-more-than-thirty-two-characters";
process.env.OAUTH_STATE_SECRET ||= "test-oauth-secret-with-more-than-thirty-two-characters";
process.env.RECOVERY_KEY_SECRET ||= "test-recovery-secret-with-more-than-thirty-two-characters";
process.env.AI_SERVICE_URL = "http://127.0.0.1:8000";

const test = require("node:test");
const assert = require("node:assert/strict");
const { deflateSync } = require("node:zlib");
const app = require("../src/app");
const Session = require("../src/models/Session");
const StyleFavorite = require("../src/models/StyleFavorite");
const StyleConsultation = require("../src/models/StyleConsultation");
const StyleRecommendation = require("../src/models/StyleRecommendation");
const User = require("../src/models/User");
const { env } = require("../src/config/env");
const { createAccessToken } = require("../src/utils/auth");

const userId = "65c000000000000000000011";
const sessionId = "65c000000000000000000012";

function crc32(data) {
  let checksum = 0xffffffff;
  for (const byte of data) {
    checksum ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      checksum = checksum & 1 ? (checksum >>> 1) ^ 0xedb88320 : checksum >>> 1;
    }
  }
  return (checksum ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function tinyPng() {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(1, 0);
  header.writeUInt32BE(1, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(Buffer.from([0, 100, 120, 140]))),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

test("style recommendations reuse saved face shape and persist no source photo", async () => {
  const originals = {
    findOne: Session.findOne,
    findById: User.findById,
    create: StyleRecommendation.create,
    fetch: global.fetch
  };
  const calls = [];
  let savedRecommendation;
  let profileSaves = 0;
  const user = {
    groomingProfile: { faceShape: "Round", hairType: "curly" },
    async save() { profileSaves += 1; }
  };
  Session.findOne = async (query) => ({ _id: query._id, userId: query.userId });
  User.findById = async () => user;
  StyleRecommendation.create = async (input) => {
    savedRecommendation = input;
    return {
      ...input,
      id: "65c000000000000000000013",
      createdAt: new Date("2026-12-01T10:00:00.000Z")
    };
  };
  global.fetch = async (input, options) => {
    const url = String(input);
    if (!url.endsWith("/predict")) return originals.fetch(input, options);
    const category = options.body.get("category");
    calls.push(category);
    return new Response(JSON.stringify({
      category,
      modelId: category === "hair" ? "dima806/hair_type_image_detection" : "dima806/beard_face_image_detection",
      modelRevision: category === "hair"
        ? "c918d5859f6830e667edd0aa4260703ea11a8d10"
        : "f13217aeacd0a42fee035b903681cbf7fdf1e1e7",
      predictions: [{ label: category === "hair" ? "wavy" : "beard", score: 0.88, detected: true }]
    }), { status: 200 });
  };

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    const form = new FormData();
    form.set("consent", "true");
    form.set("image", new Blob([tinyPng()], { type: "image/png" }), "style.png");
    const response = await originals.fetch(
      `http://127.0.0.1:${server.address().port}/style-recommendations`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${createAccessToken(userId, sessionId)}`
        },
        body: form
      }
    );
    const body = await response.json();

    assert.equal(response.status, 201, JSON.stringify(body));
    assert.deepEqual(calls.sort(), ["beard", "hair"]);
    assert.equal(profileSaves, 0);
    assert.equal(body.recommendation.faceShape, "Round");
    assert.equal(body.recommendation.traits.hairTypeSource, "model");
    assert.equal(body.recommendation.traits.hairLength, null);
    assert.equal(body.recommendation.traits.hairDensity, null);
    assert.equal(body.recommendation.traits.beardDensity, null);
    assert.equal(body.recommendation.traits.beardGrowthPattern, null);
    assert.equal(body.recommendation.recommendations.length, 10);
    assert.deepEqual(
      body.recommendation.recommendations.filter((item) => item.category === "hair")
        .map((item) => item.matchScore),
      [...body.recommendation.recommendations.filter((item) => item.category === "hair")]
        .map((item) => item.matchScore).sort((a, b) => b - a)
    );
    assert.equal(savedRecommendation.userId, userId);
    assert.equal("image" in savedRecommendation, false);
  } finally {
    Session.findOne = originals.findOne;
    User.findById = originals.findById;
    StyleRecommendation.create = originals.create;
    global.fetch = originals.fetch;
    await new Promise((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
  }
});

test("style favorites require authentication and are scoped to the signed-in user", async () => {
  const originalFindOne = Session.findOne;
  const originalUpsert = StyleFavorite.findOneAndUpdate;
  let favoriteQuery;
  Session.findOne = async (query) => ({ _id: query._id, userId: query.userId });
  StyleFavorite.findOneAndUpdate = async (query) => {
    favoriteQuery = query;
    return {
      id: "65c000000000000000000014",
      styleId: query.styleId,
      createdAt: new Date("2026-12-01T10:00:00.000Z")
    };
  };

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/style-recommendations/favorites`;
    const unauthorized = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ styleId: "textured-crop" })
    });
    assert.equal(unauthorized.status, 401);

    const response = await fetch(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${createAccessToken(userId, sessionId)}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({ styleId: "textured-crop" })
    });
    const body = await response.json();
    assert.equal(response.status, 201);
    assert.equal(body.favorite.styleId, "textured-crop");
    assert.equal(favoriteQuery.userId, userId);
  } finally {
    Session.findOne = originalFindOne;
    StyleFavorite.findOneAndUpdate = originalUpsert;
    await new Promise((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
  }
});

test("the expert consultation inbox requires the configured portal token", async () => {
  const originalToken = env.EXPERT_PORTAL_TOKEN;
  const originalFind = StyleConsultation.find;
  const expertToken = "test-expert-portal-token-with-more-than-32-characters";
  env.EXPERT_PORTAL_TOKEN = expertToken;
  StyleConsultation.find = () => ({
    sort() {
      return this;
    },
    async limit() {
      return [];
    }
  });

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/style-recommendations/expert/consultations`;
    const missing = await fetch(url);
    assert.equal(missing.status, 401);

    const invalid = await fetch(url, {
      headers: { "x-expert-portal-token": "wrong-token-with-a-different-length" }
    });
    assert.equal(invalid.status, 401);

    const authorized = await fetch(url, {
      headers: { "x-expert-portal-token": expertToken }
    });
    const body = await authorized.json();
    assert.equal(authorized.status, 200);
    assert.deepEqual(body.consultations, []);
  } finally {
    env.EXPERT_PORTAL_TOKEN = originalToken;
    StyleConsultation.find = originalFind;
    await new Promise((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
  }
});
