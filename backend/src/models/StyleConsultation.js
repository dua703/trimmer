const mongoose = require("mongoose");

const styleConsultationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  recommendationId: { type: mongoose.Schema.Types.ObjectId, ref: "StyleRecommendation", required: true },
  styleId: { type: String, required: true, maxlength: 80 },
  styleName: { type: String, required: true, maxlength: 100 },
  category: { type: String, enum: ["hair", "beard"], required: true },
  customerName: { type: String, required: true, maxlength: 120 },
  customerEmail: { type: String, required: true, maxlength: 254 },
  question: { type: String, required: true, maxlength: 2000 },
  feeAmount: { type: Number, required: true, min: 0 },
  feeCurrency: { type: String, enum: ["USD", "PKR", "GBP", "EUR"], required: true },
  paymentOptions: [{ type: String, maxlength: 120 }],
  status: { type: String, enum: ["pending", "responded"], default: "pending" },
  expertResponse: { type: String, maxlength: 4000, default: "" },
  respondedAt: { type: Date, default: null },
  expertNotificationSent: { type: Boolean, default: false },
  customerNotificationSent: { type: Boolean, default: false }
}, { timestamps: true, strict: true });

styleConsultationSchema.index({ userId: 1, createdAt: -1 });
styleConsultationSchema.index({ status: 1, createdAt: 1 });

module.exports = mongoose.model("StyleConsultation", styleConsultationSchema);
