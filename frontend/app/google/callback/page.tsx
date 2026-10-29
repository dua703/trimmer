import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { GoogleRecoveryKeys } from "./recovery-keys";

const apiBase = (process.env.AUTH_API_URL || "http://localhost:3000").replace(/\/+$/, "");

export default async function GoogleCallbackPage({ searchParams }: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;
  if (!code || !/^[A-Za-z0-9_-]{43}$/.test(code)) {
    return <CallbackError message="Google sign-in link is invalid. Please try again." />;
  }

  let response: Response;
  try {
    response = await fetch(`${apiBase}/auth/google/exchange`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
      cache: "no-store"
    });
  } catch {
    return <CallbackError message="Authentication service is unavailable. Please try again." />;
  }

  const result = await response.json().catch(() => ({})) as {
    accessToken?: string;
    expiresIn?: number;
    recoveryKeys?: string[];
  };
  if (!response.ok || !result.accessToken) {
    return <CallbackError message="Google sign-in could not be completed. Please try again." />;
  }

  const cookieStore = await cookies();
  cookieStore.set("trimmer_access_token", result.accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: result.expiresIn || 900
  });

  if (result.recoveryKeys?.length) {
    return <GoogleRecoveryKeys keys={result.recoveryKeys} />;
  }
  redirect("/dashboard");
}

function CallbackError({ message }: { message: string }) {
  return (
    <main className="auth-side">
      <section className="center-panel">
        <div className="auth-card">
          <p className="eyebrow">Google sign-in</p>
          <h1 className="form-title">Could not sign you in</h1>
          <p className="form-error" role="alert">{message}</p>
          <a className="submit-button" href="/">Return to sign in</a>
        </div>
      </section>
    </main>
  );
}
