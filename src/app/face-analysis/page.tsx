import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isRedirectError } from "@/lib/backend";
import { getProfile } from "@/lib/profile";
import { FaceAnalysisClient } from "./face-analysis-client";
import { FaceAnalysisShell } from "./face-analysis-shell";
import "../dashboard/module-2.css";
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
<<<<<<< HEAD
      <main className="dashboard-shell profile-page face-analysis-page">
        <FaceAnalysisShell>
          <p className="face-analysis-error" role="alert">
            Signed in, but the profile service is unavailable.
          </p>
        </FaceAnalysisShell>
=======
      <main className="face-analysis-page">
        <p className="face-analysis-error" role="alert">
          Signed in, but the profile request failed:{" "}
          {error instanceof Error ? error.message : "Unknown service error."}
        </p>
>>>>>>> 4c713c2 (Build grooming recommendation studio)
      </main>
    );
  }

  if (!profileResponse?.profile) {
    redirect("/");
  }

  const groomingProfile = profileResponse.profile.groomingProfile;
  return (
    <main className="dashboard-shell profile-page face-analysis-page">
      <FaceAnalysisShell>
        <FaceAnalysisClient
          savedShape={groomingProfile.faceShape}
          analyzedAt={groomingProfile.faceShapeAnalyzedAt}
        />
      </FaceAnalysisShell>
    </main>
  );
}

function FaceAnalysisFallback() {
  return (
    <main className="dashboard-shell profile-page face-analysis-page">
      <FaceAnalysisShell>
        <p className="face-analysis-loading">Loading face analysis…</p>
      </FaceAnalysisShell>
    </main>
  );
}
