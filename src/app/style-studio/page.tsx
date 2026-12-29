import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isRedirectError } from "@/lib/backend";
import { getProfile } from "@/lib/profile";
import { BrandTransition } from "@/components/brand-transition";
import { StyleStudioClient } from "./style-studio-client";
import "../dashboard/module-2.css";
import "./style-studio.css";

export default function StyleStudioPage() {
  return (
    <Suspense fallback={<StyleStudioFallback />}>
      <StyleStudio />
    </Suspense>
  );
}

async function StyleStudio() {
  await connection();

  let profileResponse;
  try {
    profileResponse = await getProfile();
  } catch (error) {
    if (isRedirectError(error)) {
      throw error;
    }
    return (
      <main className="dashboard-shell profile-page style-studio-page">
        <p className="form-intro">Signed in, but the profile service is unavailable.</p>
      </main>
    );
  }

  if (!profileResponse?.profile) {
    redirect("/");
  }

  const { groomingProfile } = profileResponse.profile;
  return (
    <main className="dashboard-shell profile-page style-studio-page">
      <StyleStudioClient
        faceShape={groomingProfile.faceShape}
        analyzedAt={groomingProfile.faceShapeAnalyzedAt}
        hairType={groomingProfile.hairType}
        beardStyle={groomingProfile.beardStyle}
      />
    </main>
  );
}

function StyleStudioFallback() {
  return (
    <BrandTransition
      title="Style Studio"
      message="Getting your Style Studio ready…"
    />
  );
}
