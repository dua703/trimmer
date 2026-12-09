import { getAuthApiUrl } from "@/lib/auth-api";
import { getAccessToken } from "@/lib/auth-session";

const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxImageBytes = 5 * 1024 * 1024;

function jsonResponse(payload: unknown, status: number) {
  return Response.json(payload, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: Request) {
  const token = await getAccessToken();
  if (!token) {
    return jsonResponse(
      { error: "Your session has expired. Sign in again." },
      401,
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse({ error: "Invalid camera frame upload." }, 400);
  }

  if (formData.get("consent") !== "true") {
    return jsonResponse(
      { error: "Confirm consent before starting live face analysis." },
      400,
    );
  }

  const image = formData.get("image");
  if (!(image instanceof File) || image.size === 0) {
    return jsonResponse({ error: "No camera frame was received." }, 400);
  }
  if (image.size > maxImageBytes) {
    return jsonResponse(
      { error: "The camera frame must be 5 MB or smaller." },
      413,
    );
  }
  if (!allowedImageTypes.has(image.type)) {
    return jsonResponse(
      { error: "Camera frames must be JPEG, PNG, or WebP images." },
      400,
    );
  }

  const upload = new FormData();
  upload.set("consent", "true");
  upload.set("image", image, image.name || "live-frame.jpg");

  let upstream: Response;
  try {
    upstream = await fetch(`${getAuthApiUrl()}/assessments/face-analysis/live`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: upload,
      cache: "no-store",
      signal: request.signal,
    });
  } catch {
    return jsonResponse(
      { error: "The face-analysis service is temporarily unavailable." },
      503,
    );
  }

  const body = await upstream.json().catch(() => ({}));
  return jsonResponse(body, upstream.status);
}
