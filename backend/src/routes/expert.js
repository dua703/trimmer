const express = require("express");
const { z } = require("zod");
const { sendExpertEnquiry } = require("../services/mailer");

const router = express.Router();

const enquirySchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(254),
  note: z.string().trim().min(12).max(2000),
  topics: z.array(z.enum(["Hairstyle consultation", "Beard styling", "Face-shape-based grooming"])).min(1),
  recommendation: z.object({
    id: z.string().trim().min(1).max(80),
    title: z.string().trim().min(1).max(120),
    kind: z.enum(["hair", "beard"])
  }).optional()
});

router.post("/enquiries", async (req, res, next) => {
  try {
    const parsed = enquirySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Check the enquiry details and try again.",
        details: parsed.error.issues.map(({ path, message }) => ({
          field: path.join("."),
          message
        }))
      });
    }

    const result = await sendExpertEnquiry(parsed.data);
    if (!result.delivered) {
      return res.status(503).json({ error: "The enquiry email was not accepted." });
    }
    return res.status(202).json({
      delivered: true,
      message: "Your enquiry was sent to the grooming expert."
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
