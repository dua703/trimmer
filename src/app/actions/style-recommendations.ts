"use server";

import { revalidatePath } from "next/cache";
import { getAuthApiUrl } from "@/lib/auth-api";
import { expressRequest, formString } from "@/lib/express-request";
import type {
  StyleConsultation,
  StyleFavorite,
  StyleRecommendationRecord,
} from "@/lib/style-recommendations";

export type StyleActionState = {
  error?: string;
  message?: string;
  warning?: string;
  recommendation?: StyleRecommendationRecord;
  favorite?: StyleFavorite;
  consultation?: StyleConsultation;
} | undefined;

export async function createStyleRecommendation(
  _state: StyleActionState,
  formData: FormData,
): Promise<StyleActionState> {
  try {
    const image = formData.get("image");
    if (!(image instanceof File) || image.size === 0) {
      return { error: "Choose a face photo to analyze." };
    }
    if (image.size > 5 * 1024 * 1024) {
      return { error: "The style photo must be 5 MB or smaller." };
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(image.type)) {
      return { error: "Choose a JPEG, PNG, or WebP image." };
    }
    const upload = new FormData();
    upload.set("image", image, image.name);
    for (const name of [
      "consent",
      "hairLength",
      "hairDensity",
      "beardDensity",
      "beardGrowthPattern",
    ]) {
      upload.set(name, formString(formData, name));
    }

    const result = await expressRequest("/style-recommendations", {
      method: "POST",
      body: upload,
    });
    if (!result.recommendation) {
      throw new Error("The style service returned an incomplete result.");
    }
    revalidatePath("/assessment");
    return {
      message:
        "Your style recommendations are saved. The photo was processed temporarily and was not stored.",
      recommendation: result.recommendation,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Unable to generate style recommendations.",
    };
  }
}

export async function saveStyleFavorite(
  _state: StyleActionState,
  formData: FormData,
): Promise<StyleActionState> {
  try {
    const result = await expressRequest("/style-recommendations/favorites", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ styleId: formString(formData, "styleId") }),
    });
    if (!result.favorite) {
      throw new Error("The favorites service returned an incomplete result.");
    }
    revalidatePath("/assessment");
    return { message: "Style saved to your favorites.", favorite: result.favorite };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unable to save this style.",
    };
  }
}

export async function removeStyleFavorite(
  _state: StyleActionState,
  formData: FormData,
): Promise<StyleActionState> {
  try {
    const styleId = formString(formData, "styleId");
    await expressRequest(
      `/style-recommendations/favorites/${encodeURIComponent(styleId)}`,
      { method: "DELETE" },
    );
    revalidatePath("/assessment");
    return { message: "Style removed from your favorites." };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Unable to remove this favorite.",
    };
  }
}

export async function createStyleConsultation(
  _state: StyleActionState,
  formData: FormData,
): Promise<StyleActionState> {
  try {
    const result = await expressRequest("/style-recommendations/consultations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        recommendationId: formString(formData, "recommendationId"),
        styleId: formString(formData, "styleId"),
        question: formString(formData, "question"),
      }),
    });
    if (!result.consultation) {
      throw new Error("The consultation service returned an incomplete result.");
    }
    revalidatePath("/assessment");
    return {
      message: "Your consultation request has been submitted.",
      warning: result.warning,
      consultation: result.consultation,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Unable to submit your consultation request.",
    };
  }
}

type ExpertConsultation = StyleConsultation & {
  customerName: string;
  customerEmail: string;
};

export type ExpertActionState = {
  error?: string;
  message?: string;
  warning?: string;
  consultations?: ExpertConsultation[];
  consultation?: StyleConsultation;
} | undefined;

async function expertRequest(
  path: string,
  token: string,
  init: RequestInit = {},
) {
  const headers = new Headers(init.headers);
  headers.set("x-expert-portal-token", token);
  const response = await fetch(`${getAuthApiUrl()}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as {
    error?: string;
    consultations?: ExpertConsultation[];
    consultation?: StyleConsultation;
    warning?: string;
  };
  if (!response.ok) {
    throw new Error(body.error || "The expert request could not be completed.");
  }
  return body;
}

export async function loadExpertConsultations(
  _state: ExpertActionState,
  formData: FormData,
): Promise<ExpertActionState> {
  try {
    const token = formString(formData, "expertToken");
    if (!token) return { error: "Enter the expert portal access token." };
    const result = await expertRequest(
      "/style-recommendations/expert/consultations",
      token,
    );
    return { consultations: result.consultations || [] };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Unable to load consultations.",
    };
  }
}

export async function respondToStyleConsultation(
  _state: ExpertActionState,
  formData: FormData,
): Promise<ExpertActionState> {
  try {
    const token = formString(formData, "expertToken");
    const consultationId = formString(formData, "consultationId");
    const expertResponse = formString(formData, "expertResponse");
    if (!token) return { error: "Enter the expert portal access token." };
    const result = await expertRequest(
      `/style-recommendations/expert/consultations/${encodeURIComponent(consultationId)}/respond`,
      token,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ expertResponse }),
      },
    );
    revalidatePath("/expert/consultations");
    return {
      message: "Expert feedback has been saved.",
      warning: result.warning,
      consultation: result.consultation,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Unable to send expert feedback.",
    };
  }
}
