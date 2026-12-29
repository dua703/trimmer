"use server";

import { getAuthApiUrl } from "@/lib/auth-api";

export type ExpertEnquiryPayload = {
  name: string;
  email: string;
  note: string;
  topics: string[];
  recommendation?: {
    id: string;
    title: string;
    kind: "hair" | "beard";
  };
};

export type ExpertEnquiryResult = {
  error?: string;
  message?: string;
  delivered?: boolean;
};

export async function submitExpertEnquiry(
  payload: ExpertEnquiryPayload,
): Promise<ExpertEnquiryResult> {
  try {
    const response = await fetch(`${getAuthApiUrl()}/expert/enquiries`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
      message?: string;
      delivered?: boolean;
      details?: Array<{ message: string }>;
    };
    if (!response.ok || !body.delivered) {
      const details = body.details?.map((detail) => detail.message).join(" ");
      return {
        error:
          details ||
          body.error ||
          "The enquiry email could not be sent. Try again later.",
      };
    }
    return {
      delivered: true,
      message: body.message || "Your enquiry was sent to the grooming expert.",
    };
  } catch {
    return {
      error: "The enquiry service is unavailable. Try again later.",
    };
  }
}
