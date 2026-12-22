import { getAuthApiUrl } from "@/lib/auth-api";
import { getAccessToken } from "@/lib/auth-session";

export type StyleRecommendation = {
  id: string;
  category: "hair" | "beard";
  name: string;
  image: string;
  description: string;
  matchScore: number;
  explanation: string;
};

export type StyleRecommendationRecord = {
  id: string;
  faceShape: "Oval" | "Round" | "Square" | "Heart" | "Diamond" | "Oblong";
  traits: {
    hairType: "straight" | "wavy" | "curly" | "coily" | null;
    hairTypeSource: "model" | "profile" | "unknown";
    hairLength: "short" | "medium" | "long" | null;
    hairDensity: "low" | "medium" | "high" | null;
    beardDensity: "low" | "medium" | "high" | null;
    beardGrowthPattern:
      | "even"
      | "patchy-cheeks"
      | "strong-moustache"
      | "chin-focused"
      | null;
  };
  modelEstimates: {
    hair: { label: string; score: number } | null;
    beard: { label: string; score: number } | null;
  };
  recommendations: StyleRecommendation[];
  createdAt: string;
};

export type StyleFavorite = {
  id: string;
  styleId: string;
  category: "hair" | "beard";
  name: string;
  image: string;
  description: string;
  createdAt: string;
};

export type StyleConsultation = {
  id: string;
  recommendationId: string;
  styleId: string;
  styleName: string;
  category: "hair" | "beard";
  question: string;
  feeAmount: number;
  feeCurrency: "USD" | "PKR" | "GBP" | "EUR";
  paymentOptions: string[];
  status: "pending" | "responded";
  expertResponse: string;
  createdAt: string;
  respondedAt: string | null;
  expertNotificationSent: boolean;
  customerNotificationSent: boolean;
};

export type ConsultationConfig = {
  enabled: boolean;
  feeAmount: number;
  feeCurrency: "USD" | "PKR" | "GBP" | "EUR";
  paymentOptions: string[];
};

async function authenticatedRequest(path: string) {
  const token = await getAccessToken();
  if (!token) return null;
  const response = await fetch(`${getAuthApiUrl()}${path}`, {
    headers: { authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error("Style recommendations are temporarily unavailable.");
  }
  return response;
}

export async function getStyleRecommendations() {
  const response = await authenticatedRequest("/style-recommendations");
  if (!response) return null;
  const body = (await response.json()) as {
    recommendations: StyleRecommendationRecord[];
  };
  return body.recommendations;
}

export async function getStyleFavorites() {
  const response = await authenticatedRequest("/style-recommendations/favorites");
  if (!response) return null;
  const body = (await response.json()) as { favorites: StyleFavorite[] };
  return body.favorites;
}

export async function getStyleConsultations() {
  const response = await authenticatedRequest("/style-recommendations/consultations");
  if (!response) return null;
  const body = (await response.json()) as {
    consultations: StyleConsultation[];
  };
  return body.consultations;
}

export async function getConsultationConfig() {
  const response = await authenticatedRequest(
    "/style-recommendations/consultation-config",
  );
  if (!response) return null;
  const body = (await response.json()) as {
    consultation: ConsultationConfig;
  };
  return body.consultation;
}
