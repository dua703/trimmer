"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export type ActionState = {
  error?: string;
  message?: string;
  recoveryKeys?: string[];
  assessment?: {
    assessmentType?: "manual" | "ai";
    summary: string;
    results: Array<{ category: string; question: string; answer: string }>;
    predictions?: Array<{
      category: "skin" | "hair" | "beard";
      modelId: string;
      modelRevision: string;
      predictions: Array<{ label: string; score: number; detected: boolean }>;
    }>;
    recommendations: string[];
  };
} | undefined;

type ApiError = { error?: string; details?: Array<{ field: string; message: string }> };
type ApiSuccess = {
  accessToken?: string;
  expiresIn?: number;
  message?: string;
  recoveryKeys?: string[];
  user?: Record<string, unknown>;
  assessment?: {
    assessmentType?: "manual" | "ai";
    summary: string;
    results: Array<{ category: string; question: string; answer: string }>;
    predictions?: Array<{
      category: "skin" | "hair" | "beard";
      modelId: string;
      modelRevision: string;
      predictions: Array<{ label: string; score: number; detected: boolean }>;
    }>;
    recommendations: string[];
  };
};

const apiBase = (process.env.AUTH_API_URL || "http://localhost:3000").replace(/\/+$/, "");

async function postApi(path: string, data: Record<string, string>) {
  const response = await fetch(`${apiBase}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
    cache: "no-store"
  });
  const body = await response.json().catch(() => ({})) as ApiSuccess & ApiError;
  if (!response.ok) {
    const validation = body.details?.map((detail) => detail.message).join(" ");
    throw new Error(validation || body.error || "The request could not be completed.");
  }
  return body;
}

function formString(formData: FormData, key: string, trim = true) {
  const value = formData.get(key);
  if (typeof value !== "string") return "";
  return trim ? value.trim() : value;
}

export async function startLogin(_state: ActionState, formData: FormData): Promise<ActionState> {
  let accessToken: string;
  let expiresIn: number;
  try {
    const result = await postApi("/auth/login", {
      identifier: formString(formData, "identifier"),
      password: formString(formData, "password", false)
    });
    if (!result.accessToken) throw new Error("The server did not return an access token.");
    accessToken = result.accessToken;
    expiresIn = result.expiresIn || 900;
    const cookieStore = await cookies();
    cookieStore.set("trimmer_access_token", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: expiresIn
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to sign in." };
  }
  redirect("/dashboard");
}

export async function startRegistration(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const result = await postApi("/auth/register", {
      firstName: formString(formData, "firstName"),
      middleName: formString(formData, "middleName"),
      lastName: formString(formData, "lastName"),
      username: formString(formData, "username"),
      email: formString(formData, "email"),
      password: formString(formData, "password", false),
      confirmPassword: formString(formData, "confirmPassword", false),
      dateOfBirth: formString(formData, "dateOfBirth")
    });
    if (!result.accessToken) throw new Error("The server did not return an access token.");
    const cookieStore = await cookies();
    cookieStore.set("trimmer_access_token", result.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: result.expiresIn || 900
    });
    return {
      message: "Account created. Save your recovery keys now; they are shown only once.",
      recoveryKeys: result.recoveryKeys || []
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to register." };
  }
}

export async function resetPassword(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const result = await postApi("/auth/forgot-password", {
      identifier: formString(formData, "identifier"),
      recoveryKey: formString(formData, "recoveryKey"),
      password: formString(formData, "password", false),
      confirmPassword: formString(formData, "confirmPassword", false)
    });
    return { message: result.message || "Your password was changed. You can sign in now." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to reset password." };
  }
}

export async function logout() {
  const cookieStore = await cookies();
  const token = cookieStore.get("trimmer_access_token")?.value;
  if (token) {
    const response = await fetch(`${apiBase}/auth/logout`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store"
    });
    if (!response.ok && response.status !== 401) {
      throw new Error("Could not revoke the session. Please try signing out again.");
    }
  }
  cookieStore.delete("trimmer_access_token");
  redirect("/");
}

async function profileRequest(path: string, init: RequestInit = {}) {
  const token = (await cookies()).get("trimmer_access_token")?.value;
  if (!token) throw new Error("Your session has expired. Sign in again.");
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${token}`);
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    headers,
    cache: "no-store"
  });
  const body = await response.json().catch(() => ({})) as ApiSuccess & ApiError;
  if (!response.ok) {
    const details = body.details?.map((detail) => detail.message).join(" ");
    throw new Error(details || body.error || "The request could not be completed.");
  }
  return body;
}

export async function updateProfile(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await profileRequest("/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        firstName: formString(formData, "firstName"),
        middleName: formString(formData, "middleName"),
        lastName: formString(formData, "lastName"),
        email: formString(formData, "email"),
        dateOfBirth: formString(formData, "dateOfBirth") || null,
        gender: formString(formData, "gender"),
        groomingProfile: {
          skinType: formString(formData, "skinType"),
          hairType: formString(formData, "hairType"),
          hairConcerns: formString(formData, "hairConcerns"),
          beardStyle: formString(formData, "beardStyle"),
          groomingPreferences: formString(formData, "groomingPreferences"),
          skinCareGoals: formString(formData, "skinCareGoals"),
          hairCareGoals: formString(formData, "hairCareGoals"),
          sensitivities: formString(formData, "sensitivities")
        },
        preferences: {
          routineFrequency: formString(formData, "routineFrequency"),
          budgetAmount: formString(formData, "budgetAmount") || "0",
          budgetCurrency: formString(formData, "budgetCurrency"),
          language: formString(formData, "language"),
          notifications: {
            email: formData.get("notifyEmail") === "on",
            assessmentReminders: formData.get("assessmentReminders") === "on"
          }
        }
      })
    });
    revalidatePath("/dashboard");
    return { message: "Profile saved." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to update your profile." };
  }
}

export async function uploadProfilePicture(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const picture = formData.get("picture");
    if (!(picture instanceof File) || picture.size === 0) {
      return { error: "Choose a JPEG, PNG, or WebP image." };
    }
    if (picture.size > 5 * 1024 * 1024) {
      return { error: "Profile picture must be 5 MB or smaller." };
    }
    const upload = new FormData();
    upload.set("picture", picture);
    await profileRequest("/profile/picture", { method: "POST", body: upload });
    revalidatePath("/dashboard");
    return { message: "Profile picture updated." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to upload profile picture." };
  }
}

export async function removeProfilePicture(_state: ActionState, _formData: FormData): Promise<ActionState> {
  try {
    await profileRequest("/profile/picture", { method: "DELETE" });
    revalidatePath("/dashboard");
    return { message: "Profile picture removed." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to remove profile picture." };
  }
}

export async function saveAssessment(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const rawResults = formString(formData, "results");
    let results: unknown[] = [];
    if (rawResults) {
      const parsed: unknown = JSON.parse(rawResults);
      if (!Array.isArray(parsed)) throw new Error("Assessment results must be a JSON array.");
      results = parsed;
    }
    const localDate = formString(formData, "assessedAt");
    const assessedAt = localDate ? new Date(localDate).toISOString() : undefined;
    await profileRequest("/profile/assessments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        type: formString(formData, "type"),
        title: formString(formData, "title"),
        summary: formString(formData, "summary"),
        score: formString(formData, "score") || null,
        results,
        recommendedRoutine: formString(formData, "recommendedRoutine"),
        assessedAt
      })
    });
    revalidatePath("/dashboard");
    return { message: "Assessment saved to your history." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to save assessment." };
  }
}

export async function deleteAssessment(formData: FormData) {
  const assessmentId = formString(formData, "assessmentId");
  try {
    await profileRequest(`/profile/assessments/${encodeURIComponent(assessmentId)}`, { method: "DELETE" });
    revalidatePath("/dashboard");
  } catch (error) {
    console.error("Failed to delete assessment:", error);
    throw error;
  }
}

const groomingQuestionKeys = {
  skin: ["routineFrequency", "moisturizer", "cleansing", "sunscreen", "mainConcern"],
  hair: ["washFrequency", "stylingProducts", "trimFrequency", "preferredStyle", "mainConcern"],
  beard: ["trimFrequency", "groomingProducts", "shapingFrequency", "preferredStyle", "mainConcern"]
} as const;

export async function createGroomingAssessment(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const categories = formData.getAll("categories").filter((value): value is string => typeof value === "string");
    const answers: Record<string, Record<string, string>> = {};
    for (const category of categories) {
      if (!(category in groomingQuestionKeys)) continue;
      const keys = groomingQuestionKeys[category as keyof typeof groomingQuestionKeys];
      const categoryAnswers: Record<string, string> = {};
      for (const key of keys) {
        const value = formString(formData, `${category}.${key}`);
        if (value) categoryAnswers[key] = value;
      }
      answers[category] = categoryAnswers;
    }

    const result = await profileRequest("/assessments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ assessmentType: "manual", categories, answers })
    });
    if (!result.assessment) throw new Error("The assessment service returned an incomplete result.");
    revalidatePath("/assessment");
    revalidatePath("/dashboard");
    return {
      message: "Your manual assessment has been saved.",
      assessment: result.assessment
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to save your assessment." };
  }
}

export async function analyzeGroomingAssessment(_state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const upload = new FormData();
    upload.set("consent", formString(formData, "consent"));
    let imageCount = 0;
    for (const category of ["skin", "hair", "beard"] as const) {
      const image = formData.get(category);
      if (!(image instanceof File) || image.size === 0) continue;
      if (image.size > 5 * 1024 * 1024) {
        return { error: "Each assessment image must be 5 MB or smaller." };
      }
      upload.set(category, image, image.name);
      imageCount += 1;
    }
    if (imageCount === 0) return { error: "Choose at least one image to analyze." };

    const result = await profileRequest("/assessments/analyze", {
      method: "POST",
      body: upload
    });
    if (!result.assessment) throw new Error("The AI service returned an incomplete assessment.");
    revalidatePath("/assessment");
    revalidatePath("/dashboard");
    return {
      message: "Your AI-assisted assessment has been saved. The uploaded images were not stored.",
      assessment: result.assessment
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to analyze your images." };
  }
}

export async function deleteGroomingAssessment(_state: ActionState, formData: FormData): Promise<ActionState> {
  const assessmentId = formString(formData, "assessmentId");
  try {
    await profileRequest(`/assessments/${encodeURIComponent(assessmentId)}`, { method: "DELETE" });
    revalidatePath("/assessment");
    return { message: "Assessment deleted." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to delete assessment." };
  }
}
