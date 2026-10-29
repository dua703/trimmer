import { AuthScreen } from "./auth-screen";

const apiBase = (process.env.AUTH_API_URL || "http://localhost:3000").replace(/\/+$/, "");

function googleErrorMessage(error?: string) {
  switch (error) {
    case "google-not-configured": return "Google sign-in is not configured yet.";
    case "google-cancelled": return "Google sign-in was cancelled.";
    case "google-state-invalid": return "That Google sign-in request expired. Please try again.";
    case "google-verification-failed": return "Google could not verify this sign-in. Please try again.";
    default: return undefined;
  }
}

export default async function Home({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  return (
    <AuthScreen
      googleEnabled={googleEnabled}
      googleUrl={`${apiBase}/auth/google/start`}
      initialError={googleErrorMessage(params.error)}
    />
  );
}
