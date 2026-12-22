import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isRedirectError } from "@/lib/backend";
import {
  getGroomingAssessmentStatistics,
  getGroomingAssessments,
} from "@/lib/grooming-assessment";
import { getProfile } from "@/lib/profile";
import {
  getConsultationConfig,
  getStyleConsultations,
  getStyleFavorites,
  getStyleRecommendations,
} from "@/lib/style-recommendations";
import { GroomingAssessmentDashboard } from "./grooming-assessment-dashboard";
import "./module-3.css";

export default function AssessmentPage() {
  return (
    <Suspense fallback={<AssessmentFallback />}>
      <Assessment />
    </Suspense>
  );
}

async function Assessment() {
  await connection();

  let assessments;
  let statistics;
  let profileResult;
  let styleRecommendations;
  let styleFavorites;
  let styleConsultations;
  let consultationConfig;

  try {
    [
      assessments,
      statistics,
      profileResult,
      styleRecommendations,
      styleFavorites,
      styleConsultations,
      consultationConfig,
    ] = await Promise.all([
      getGroomingAssessments(),
      getGroomingAssessmentStatistics(),
      getProfile(),
      getStyleRecommendations(),
      getStyleFavorites(),
      getStyleConsultations(),
      getConsultationConfig(),
    ]);
  } catch (error) {
    if (isRedirectError(error)) {
      throw error;
    }
    return (
      <main className="min-h-full bg-cream px-6 py-16 text-muted">
        Signed in, but the assessment service is unavailable.
      </main>
    );
  }

  if (
    !assessments ||
    !statistics ||
    !profileResult ||
    !styleRecommendations ||
    !styleFavorites ||
    !styleConsultations ||
    !consultationConfig
  ) {
    redirect("/");
  }

  return (
    <main className="dashboard-shell assessment-page">
      <GroomingAssessmentDashboard
        assessments={assessments}
        statistics={statistics}
        styleRecommendations={styleRecommendations}
        styleFavorites={styleFavorites}
        styleConsultations={styleConsultations}
        consultationConfig={consultationConfig}
        faceShape={profileResult.profile.groomingProfile.faceShape}
        profileHairType={profileResult.profile.groomingProfile.hairType}
      />
    </main>
  );
}

function AssessmentFallback() {
  return (
    <main className="min-h-full bg-cream px-6 py-16 text-muted">
      Loading the grooming studio…
    </main>
  );
}
