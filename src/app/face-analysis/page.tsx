import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isRedirectError } from "@/lib/backend";
import { getProfile } from "@/lib/profile";
import { FaceAnalysisClient } from "./face-analysis-client";
import "./face-analysis.css";

export default function FaceAnalysisPage() {
  return (
    <Suspense fallback={<FaceAnalysisFallback />}>
      <FaceAnalysis />
    </Suspense>
  );
}

async function FaceAnalysis() {
  await connection();

  let profileResponse;
  try {
    profileResponse = await getProfile();
  } catch (error) {
    if (isRedirectError(error)) {
      throw error;
    }
    return (
      <main className="face-analysis-page">
        <p className="face-analysis-error" role="alert">
          Signed in, but the profile service is unavailable.
        </p>
      </main>
    );
  }

  if (!profileResponse?.profile) {
    redirect("/");
  }

  const groomingProfile = profileResponse.profile.groomingProfile;
  return (
    <main className="face-analysis-page">
      <header className="face-analysis-topbar">
        <a className="face-analysis-brand" href="/dashboard">Trimmer</a>
        <nav aria-label="Module navigation">
          <a href="/dashboard">Your Profile</a>
          <a href="/assessment">Grooming Assessment</a>
        </nav>
      </header>
      <FaceAnalysisClient
        savedShape={groomingProfile.faceShape}
        analyzedAt={groomingProfile.faceShapeAnalyzedAt}
      />
    </main>
  );
}

function FaceAnalysisFallback() {
  return (
    <main className="face-analysis-page">
      <p className="face-analysis-loading">Preparing your face analysis…</p>
    </main>
  );
}
