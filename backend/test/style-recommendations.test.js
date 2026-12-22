process.env.NODE_ENV = "test";
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/trimmer_auth_test";
process.env.JWT_SECRET ||= "test-jwt-secret-with-more-than-thirty-two-characters";
process.env.OAUTH_STATE_SECRET ||= "test-oauth-secret-with-more-than-thirty-two-characters";
process.env.RECOVERY_KEY_SECRET ||= "test-recovery-secret-with-more-than-thirty-two-characters";

const test = require("node:test");
const assert = require("node:assert/strict");
const StyleRecommendation = require("../src/models/StyleRecommendation");
const {
  createStyleRecommendations,
  normalizeHairType,
  scoreStyle,
  styles
} = require("../src/utils/styleRecommendations");

test("style compatibility uses known traits and returns ranked recommendations", () => {
  const result = createStyleRecommendations({
    faceShape: "Round",
    hair: {
      predictions: [
        { label: "wavy", score: 0.84, detected: true },
        { label: "straight", score: 0.16, detected: false }
      ]
    },
    beard: { predictions: [{ label: "beard", score: 0.91, detected: true }] },
    hairLength: "short",
    hairDensity: "medium",
    beardDensity: "medium",
    beardGrowthPattern: "even"
  });

  assert.equal(result.traits.hairType, "wavy");
  assert.equal(result.modelEstimates.hair.label, "wavy");
  assert.equal(result.modelEstimates.beard.label, "beard");
  assert.equal(result.recommendations.length, 10);
  for (const category of ["hair", "beard"]) {
    const matches = result.recommendations.filter((item) => item.category === category);
    assert.ok(matches.length > 0);
    assert.deepEqual(
      matches.map((item) => item.matchScore),
      [...matches.map((item) => item.matchScore)].sort((a, b) => b - a)
    );
    assert.ok(matches.every((item) => item.matchScore >= 0 && item.matchScore <= 100));
  }
  assert.match(result.recommendations[0].explanation, /round/i);
});

test("unknown model classes are not silently presented as a recognized hair type", () => {
  assert.equal(normalizeHairType("type 2"), null);
  assert.equal(normalizeHairType("Coily"), "coily");
  const report = createStyleRecommendations({
    faceShape: "Oval",
    hair: { predictions: [{ label: "type 2", score: 0.9, detected: true }] },
    beard: { predictions: [{ label: "beard", score: 0.8, detected: true }] },
    profileHairType: "curly",
    hairLength: "medium",
    hairDensity: "medium",
    beardDensity: "medium",
    beardGrowthPattern: "even"
  });
  assert.equal(report.traits.hairType, "curly");
  assert.equal(report.traits.hairTypeSource, "profile");
});

test("compatibility scores ignore traits that were not detected or supplied", () => {
  const crop = styles.find((item) => item.id === "textured-crop");
  assert.equal(scoreStyle(crop, { faceShape: "Oval" }), 100);
  assert.equal(scoreStyle(crop, {}), null);
  assert.equal(scoreStyle(crop, { faceShape: "Oblong" }), 0);
});

test("photo-only recommendations rank both categories without requiring self-reported traits", () => {
  const report = createStyleRecommendations({
    faceShape: "Oval",
    hair: { predictions: [{ label: "straight", score: 0.9, detected: true }] },
    beard: { predictions: [{ label: "No Beard", score: 0.9, detected: true }] },
    hairLength: null,
    hairDensity: null,
    beardDensity: null,
    beardGrowthPattern: null
  });

  assert.ok(report.recommendations.some((style) => style.category === "hair"));
  assert.ok(report.recommendations.some((style) => style.category === "beard"));
  assert.ok(report.recommendations.every((style) =>
    Number.isInteger(style.matchScore) && style.matchScore >= 0 && style.matchScore <= 100
  ));
});

test("saved style reports validate without an image field", () => {
  const report = createStyleRecommendations({
    faceShape: "Oval",
    hair: { predictions: [{ label: "straight", score: 0.9, detected: true }] },
    beard: { predictions: [{ label: "beard", score: 0.8, detected: true }] },
    hairLength: "short",
    hairDensity: "medium",
    beardDensity: "medium",
    beardGrowthPattern: "even"
  });
  const saved = new StyleRecommendation({
    userId: "65c000000000000000000001",
    faceShape: "Oval",
    traits: report.traits,
    modelEstimates: report.modelEstimates,
    predictions: [
      {
        category: "hair",
        modelId: "dima806/hair_type_image_detection",
        modelRevision: "c918d5859f6830e667edd0aa4260703ea11a8d10",
        predictions: [{ label: "straight", score: 0.9, detected: true }]
      },
      {
        category: "beard",
        modelId: "dima806/beard_face_image_detection",
        modelRevision: "f13217aeacd0a42fee035b903681cbf7fdf1e1e7",
        predictions: [{ label: "beard", score: 0.8, detected: true }]
      }
    ],
    recommendations: report.recommendations
  });
  assert.equal(saved.validateSync(), undefined);
  assert.equal("image" in saved.toObject(), false);
});
