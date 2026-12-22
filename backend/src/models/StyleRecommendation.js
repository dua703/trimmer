const mongoose = require("mongoose");

const recommendationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  faceShape: {
    type: String,
    enum: ["Oval", "Round", "Square", "Heart", "Diamond", "Oblong"],
    required: true
  },
  traits: {
    hairType: { type: String, enum: ["straight", "wavy", "curly", "coily", null], default: null },
    hairTypeSource: { type: String, enum: ["model", "profile", "unknown"], required: true },
    hairLength: { type: String, enum: ["short", "medium", "long"] },
    hairDensity: { type: String, enum: ["low", "medium", "high"] },
    beardDensity: { type: String, enum: ["low", "medium", "high"] },
    beardGrowthPattern: {
      type: String,
      enum: ["even", "patchy-cheeks", "strong-moustache", "chin-focused"]
    }
  },
  modelEstimates: {
    hair: {
      label: { type: String, maxlength: 80 },
      score: { type: Number, min: 0, max: 1 }
    },
    beard: {
      label: { type: String, maxlength: 80 },
      score: { type: Number, min: 0, max: 1 }
    }
  },
  predictions: [{
    category: { type: String, enum: ["hair", "beard"], required: true },
    modelId: { type: String, required: true, maxlength: 120 },
    modelRevision: { type: String, required: true, match: /^[a-f\d]{40}$/i },
    predictions: [{
      label: { type: String, required: true, maxlength: 80 },
      score: { type: Number, required: true, min: 0, max: 1 },
      detected: { type: Boolean, required: true }
    }]
  }],
  recommendations: [{
    id: { type: String, required: true, maxlength: 80 },
    category: { type: String, enum: ["hair", "beard"], required: true },
    name: { type: String, required: true, maxlength: 100 },
    image: { type: String, required: true, maxlength: 160 },
    description: { type: String, required: true, maxlength: 240 },
    matchScore: { type: Number, required: true, min: 0, max: 100 },
    explanation: { type: String, required: true, maxlength: 400 }
  }]
}, { timestamps: true, strict: true });

recommendationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("StyleRecommendation", recommendationSchema);
