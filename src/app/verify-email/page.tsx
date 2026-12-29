import { Suspense } from "react";
import { VerifyEmailClient } from "@/app/verify-email/verify-email-client";
import { BrandTransition } from "@/components/brand-transition";

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <BrandTransition
          kicker="Email verification"
          title="Verifying your email"
          message="Confirming your verification link…"
        />
      }
    >
      <VerifyEmailClient />
    </Suspense>
  );
}
