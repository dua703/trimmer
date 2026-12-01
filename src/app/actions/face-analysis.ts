"use server";

import { revalidatePath } from "next/cache";
import { expressRequest, formString } from "@/lib/express-request";
import type { FaceAnalysisResult } from "@/lib/face-analysis";

export type FaceAnalysisActionState = {
  error?: string;
  message?: string;
  faceAnalysis?: FaceAnalysisResult;
} | undefined;

export async function analyzeFaceShape(
  _state: FaceAnalysisActionState,
  formData: FormData,
): Promise<FaceAnalysisActionState> {
  try {
    const image = formData.get("image");
    if (!(image instanceof File) || image.size === 0) {
      return { error: "Choose a face photo to analyze." };
    }
    if (image.size > 5 * 1024 * 1024) {
      return { error: "The face photo must be 5 MB or smaller." };
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(image.type)) {
      return { error: "Choose a JPEG, PNG, or WebP image." };
    }
    if (formString(formData, "consent") !== "true") {
      return { error: "Confirm consent before analyzing your photo." };
    }

    const upload = new FormData();
    upload.set("consent", "true");
    upload.set("image", image, image.name);
    const response = await expressRequest("/assessments/face-analysis", {
      method: "POST",
      body: upload,
    });
    if (!response.faceAnalysis) {
      throw new Error("The face-analysis service returned an incomplete result.");
    }

    revalidatePath("/face-analysis");
    revalidatePath("/dashboard");
    return {
      message: "Your face-shape result was saved to your grooming profile. The photo was not stored.",
      faceAnalysis: response.faceAnalysis,
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unable to analyze your face photo.",
    };
  }
}
