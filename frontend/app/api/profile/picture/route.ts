import { cookies } from "next/headers";

const apiBase = (process.env.AUTH_API_URL || "http://localhost:3000").replace(/\/+$/, "");

export async function GET() {
  const token = (await cookies()).get("trimmer_access_token")?.value;
  if (!token) return new Response(null, { status: 401 });

  const response = await fetch(`${apiBase}/profile/picture`, {
    headers: { authorization: `Bearer ${token}` },
    cache: "no-store"
  });
  if (!response.ok) return new Response(null, { status: response.status });

  return new Response(await response.arrayBuffer(), {
    headers: {
      "Content-Type": response.headers.get("content-type") || "application/octet-stream",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
