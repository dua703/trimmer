const { z } = require("zod");
const { env } = require("../config/env");

const faceAnalysisSchema = z.object({
  shape: z.enum(["Oval", "Round", "Square", "Heart", "Diamond", "Oblong"]),
  measurements: z.object({
    faceLengthToCheekboneWidth: z.number().finite().positive().max(5),
    foreheadToCheekboneWidth: z.number().finite().positive().max(5),
    jawToCheekboneWidth: z.number().finite().positive().max(5),
    eyeSpanToCheekboneWidth: z.number().finite().positive().max(5)
  }).strict(),
  landmarksDetected: z.number().int().min(468).max(500)
}).strict();

function serviceError(message, status = 503) {
  const error = new Error(message);
  error.status = status;
  error.expose = status >= 500;
  return error;
}

async function analyzeFaceImage(file, mimeType) {
  const form = new FormData();
  form.set("consent", "true");
  form.set("image", new Blob([file.buffer], { type: mimeType }), file.originalname);
  const headers = {};
  if (env.AI_SERVICE_API_KEY) {
    headers.authorization = `Bearer ${env.AI_SERVICE_API_KEY}`;
  }

  let response;
  try {
    response = await fetch(`${env.AI_SERVICE_URL.replace(/\/+$/, "")}/face-shape`, {
      method: "POST",
      headers,
      body: form,
      signal: AbortSignal.timeout(10 * 60 * 1000)
    });
  } catch (error) {
    throw serviceError("The face-analysis service is unavailable. Start the Python AI service and try again.");
  }

  let body;
  try {
    body = await response.json();
  } catch (error) {
    throw serviceError("The face-analysis service returned an invalid response.");
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw serviceError(
        "The configured AI service does not provide face-shape analysis. Rebuild or restart it using the updated trimmer-ai service."
      );
    }
    if (response.status === 400 || response.status === 413) {
      const error = new Error(typeof body.detail === "string" ? body.detail : "The image was rejected.");
      error.status = response.status;
      error.expose = true;
      throw error;
    }
    throw serviceError("The face-analysis service could not analyze this image. Try again later.");
  }

  const result = faceAnalysisSchema.safeParse(body);
  if (!result.success) {
    throw serviceError("The face-analysis service returned an invalid result.");
  }
  return result.data;
}

module.exports = { analyzeFaceImage, faceAnalysisSchema };
