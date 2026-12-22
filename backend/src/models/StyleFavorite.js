const mongoose = require("mongoose");

const styleFavoriteSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  styleId: { type: String, required: true, maxlength: 80 },
  createdAt: { type: Date, default: Date.now }
}, { strict: true });

styleFavoriteSchema.index({ userId: 1, styleId: 1 }, { unique: true });
styleFavoriteSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("StyleFavorite", styleFavoriteSchema);
