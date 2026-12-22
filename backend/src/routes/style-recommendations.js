const { timingSafeEqual } = require("node:crypto");
const express = require("express");
const multer = require("multer");
const { z } = require("zod");
const fileType = import("file-type");
const { env } = require("../config/env");
const { authenticate } = require("../middleware/authenticate");
const StyleConsultation = require("../models/StyleConsultation");
const StyleFavorite = require("../models/StyleFavorite");
const StyleRecommendation = require("../models/StyleRecommendation");
const User = require("../models/User");
const { analyzeFaceImage } = require("../services/faceAnalysisAi");
const { analyzeImage } = require("../services/groomingAi");
const {
  sendStyleConsultationNotification,
  sendStyleConsultationResponse,
  smtpConfigured
} = require("../services/mailer");
const { createStyleRecommendations, getStyle } = require("../utils/styleRecommendations");

const router = express.Router();
const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5, parts: 6 },
  fileFilter: (_req, file, callback) => {
    if (!allowedImageTypes.has(file.mimetype)) {
      const error = new Error("Upload a JPEG, PNG, or WebP image.");
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  }
}).single("image");

function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    const error = new Error("Invalid style request.");
    error.status = 400;
    error.details = result.error.issues.map(({ path, message }) => ({
      field: path.join("."),
      message
    }));
    throw error;
  }
  return result.data;
}

function optionalEnum(values) {
  return z.preprocess(
    (value) => value === "" ? null : value,
    z.enum(values).nullable().default(null)
  );
}

function recommendationView(record) {
  return {
    id: record.id,
    faceShape: record.faceShape,
    traits: record.traits,
    modelEstimates: record.modelEstimates,
    predictions: record.predictions,
    recommendations: record.recommendations,
    createdAt: record.createdAt
  };
}

function favoriteView(favorite) {
  const style = getStyle(favorite.styleId);
  return style ? {
    id: favorite.id,
    styleId: style.id,
    category: style.category,
    name: style.name,
    image: style.image,
    description: style.description,
    createdAt: favorite.createdAt
  } : null;
}

function consultationView(consultation) {
  return {
    id: consultation.id,
    recommendationId: consultation.recommendationId.toString(),
    styleId: consultation.styleId,
    styleName: consultation.styleName,
    category: consultation.category,
    question: consultation.question,
    feeAmount: consultation.feeAmount,
    feeCurrency: consultation.feeCurrency,
    paymentOptions: consultation.paymentOptions,
    status: consultation.status,
    expertResponse: consultation.expertResponse,
    createdAt: consultation.createdAt,
    respondedAt: consultation.respondedAt,
    expertNotificationSent: consultation.expertNotificationSent,
    customerNotificationSent: consultation.customerNotificationSent
  };
}

function consultationConfig() {
  const paymentOptions = env.CONSULTATION_PAYMENT_OPTIONS
    .split("|")
    .map((option) => option.trim())
    .filter(Boolean);
  return {
    enabled: Boolean(env.EXPERT_EMAIL && env.EXPERT_PORTAL_TOKEN && smtpConfigured()),
    feeAmount: env.CONSULTATION_FEE_AMOUNT,
    feeCurrency: env.CONSULTATION_FEE_CURRENCY,
    paymentOptions
  };
}

function authenticateExpert(req, res, next) {
  if (!env.EXPERT_PORTAL_TOKEN) {
    return res.status(503).json({ error: "The expert portal is not configured." });
  }
  const supplied = Buffer.from(req.get("x-expert-portal-token") || "");
  const expected = Buffer.from(env.EXPERT_PORTAL_TOKEN);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return res.status(401).json({ error: "Expert portal authorization required." });
  }
  return next();
}

router.post("/", authenticate, (req, res, next) => {
  imageUpload(req, res, (error) => {
    if (error?.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "The style photo must be 5 MB or smaller." });
    }
    if (error) return next(error);
    return next();
  });
}, async (req, res, next) => {
  try {
    const input = parse(z.object({
      consent: z.literal("true"),
      hairLength: optionalEnum(["short", "medium", "long"]),
      hairDensity: optionalEnum(["low", "medium", "high"]),
      beardDensity: optionalEnum(["low", "medium", "high"]),
      beardGrowthPattern: optionalEnum(["even", "patchy-cheeks", "strong-moustache", "chin-focused"])
    }).strict(), req.body);
    if (!req.file) {
      return res.status(400).json({ error: "Choose a face photo to analyze." });
    }

    const user = await User.findById(req.auth.userId);
    if (!user) return res.status(404).json({ error: "Profile not found." });

    const { fileTypeFromBuffer } = await fileType;
    const detectedType = await fileTypeFromBuffer(req.file.buffer);
    if (!detectedType || !allowedImageTypes.has(detectedType.mime)) {
      return res.status(400).json({ error: "The uploaded file is not a valid JPEG, PNG, or WebP image." });
    }

    const faceShape = user.groomingProfile?.faceShape
      || (await analyzeFaceImage(req.file, detectedType.mime)).shape;
    if (!user.groomingProfile?.faceShape) {
      user.groomingProfile.faceShape = faceShape;
      user.groomingProfile.faceShapeAnalyzedAt = new Date();
      await user.save();
    }

    const [hairPrediction, beardPrediction] = await Promise.all([
      analyzeImage("hair", req.file, detectedType.mime),
      analyzeImage("beard", req.file, detectedType.mime)
    ]);
    const report = createStyleRecommendations({
      faceShape,
      hair: hairPrediction,
      beard: beardPrediction,
      profileHairType: user.groomingProfile?.hairType,
      hairLength: input.hairLength,
      hairDensity: input.hairDensity,
      beardDensity: input.beardDensity,
      beardGrowthPattern: input.beardGrowthPattern
    });
    const record = await StyleRecommendation.create({
      userId: req.auth.userId,
      faceShape,
      traits: report.traits,
      modelEstimates: report.modelEstimates,
      predictions: [hairPrediction, beardPrediction],
      recommendations: report.recommendations
    });
    return res.status(201).json({ recommendation: recommendationView(record) });
  } catch (error) {
    return next(error);
  }
});

router.get("/consultation-config", authenticate, (_req, res) => {
  return res.json({ consultation: consultationConfig() });
});

router.get("/consultations", authenticate, async (req, res, next) => {
  try {
    const consultations = await StyleConsultation.find({ userId: req.auth.userId })
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ consultations: consultations.map(consultationView) });
  } catch (error) {
    return next(error);
  }
});

router.post("/consultations", authenticate, async (req, res, next) => {
  try {
    const config = consultationConfig();
    if (!config.enabled) {
      return res.status(503).json({
        error: "Expert consultations are not available yet. Contact the studio administrator."
      });
    }
    const input = parse(z.object({
      recommendationId: z.string().regex(/^[a-f\d]{24}$/i),
      styleId: z.string().trim().min(1).max(80),
      question: z.string().trim().min(10).max(2000)
    }).strict(), req.body);
    const [recommendation, user] = await Promise.all([
      StyleRecommendation.findOne({
        _id: input.recommendationId,
        userId: req.auth.userId
      }),
      User.findById(req.auth.userId)
    ]);
    if (!recommendation || !user) {
      return res.status(404).json({ error: "Recommendation not found." });
    }
    const style = recommendation.recommendations.find((item) => item.id === input.styleId);
    if (!style) return res.status(400).json({ error: "Choose a style from your saved recommendations." });

    const consultation = await StyleConsultation.create({
      userId: req.auth.userId,
      recommendationId: recommendation._id,
      styleId: style.id,
      styleName: style.name,
      category: style.category,
      customerName: [user.firstName, user.lastName].filter(Boolean).join(" "),
      customerEmail: user.email,
      question: input.question,
      feeAmount: config.feeAmount,
      feeCurrency: config.feeCurrency,
      paymentOptions: config.paymentOptions
    });
    let warning;
    try {
      await sendStyleConsultationNotification(consultation);
    } catch (error) {
      console.error("Could not send expert consultation notification:", error);
      warning = "Your request was saved, but the expert email notification could not be delivered.";
    }
    if (!warning) {
      consultation.expertNotificationSent = true;
      try {
        await consultation.save();
      } catch (error) {
        consultation.expertNotificationSent = false;
        console.error("Could not record expert consultation email delivery:", error);
        warning = "Your request was saved and the email was sent, but its delivery status could not be recorded.";
      }
    }
    return res.status(201).json({
      consultation: consultationView(consultation),
      ...(warning ? { warning } : {})
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/favorites", authenticate, async (req, res, next) => {
  try {
    const { styleId } = parse(z.object({ styleId: z.string().trim().min(1).max(80) }).strict(), req.body);
    if (!getStyle(styleId)) return res.status(404).json({ error: "Style not found." });
    const favorite = await StyleFavorite.findOneAndUpdate(
      { userId: req.auth.userId, styleId },
      { $setOnInsert: { userId: req.auth.userId, styleId } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    return res.status(201).json({ favorite: favoriteView(favorite) });
  } catch (error) {
    return next(error);
  }
});

router.delete("/favorites/:styleId", authenticate, async (req, res, next) => {
  try {
    const styleId = parse(z.string().trim().min(1).max(80), req.params.styleId);
    await StyleFavorite.findOneAndDelete({ userId: req.auth.userId, styleId });
    return res.json({ message: "Favorite removed." });
  } catch (error) {
    return next(error);
  }
});

router.get("/favorites", authenticate, async (req, res, next) => {
  try {
    const favorites = await StyleFavorite.find({ userId: req.auth.userId }).sort({ createdAt: -1 });
    return res.json({ favorites: favorites.map(favoriteView).filter(Boolean) });
  } catch (error) {
    return next(error);
  }
});

router.get("/expert/consultations", authenticateExpert, async (_req, res, next) => {
  try {
    const consultations = await StyleConsultation.find()
      .sort({ createdAt: 1 })
      .limit(100);
    return res.json({
      consultations: consultations.map((consultation) => ({
        ...consultationView(consultation),
        customerName: consultation.customerName,
        customerEmail: consultation.customerEmail
      }))
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/expert/consultations/:consultationId/respond", authenticateExpert, async (req, res, next) => {
  try {
    const input = parse(z.object({
      expertResponse: z.string().trim().min(10).max(4000)
    }).strict(), req.body);
    const consultationId = parse(z.string().regex(/^[a-f\d]{24}$/i), req.params.consultationId);
    const consultation = await StyleConsultation.findById(consultationId);
    if (!consultation) return res.status(404).json({ error: "Consultation not found." });
    consultation.expertResponse = input.expertResponse;
    consultation.status = "responded";
    consultation.respondedAt = new Date();
    consultation.customerNotificationSent = false;
    await consultation.save();
    let warning;
    try {
      await sendStyleConsultationResponse(consultation);
    } catch (error) {
      console.error("Could not send consultation response notification:", error);
      warning = "The expert response was saved, but the customer email notification could not be delivered.";
    }
    if (!warning) {
      consultation.customerNotificationSent = true;
      try {
        await consultation.save();
      } catch (error) {
        consultation.customerNotificationSent = false;
        console.error("Could not record consultation response email delivery:", error);
        warning = "The expert response was saved and the email was sent, but its delivery status could not be recorded.";
      }
    }
    return res.json({
      consultation: consultationView(consultation),
      ...(warning ? { warning } : {})
    });
  } catch (error) {
    return next(error);
  }
});

router.use(authenticate);

router.get("/", async (req, res, next) => {
  try {
    const limit = parse(z.coerce.number().int().min(1).max(50).default(20), req.query.limit);
    const recommendations = await StyleRecommendation.find({ userId: req.auth.userId })
      .sort({ createdAt: -1 })
      .limit(limit);
    return res.json({ recommendations: recommendations.map(recommendationView) });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
