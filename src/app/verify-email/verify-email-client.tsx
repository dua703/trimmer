"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { resendVerification, verifyEmail } from "@/lib/auth-contract";
import { BrandTransition } from "@/components/brand-transition";

type Status = "pending" | "success" | "error";

export function VerifyEmailClient() {
  const searchParams = useSearchParams();
  const started = useRef(false);
  const [status, setStatus] = useState<Status>("pending");
  const [message, setMessage] = useState("");
  const [resendState, resendAction, resending] = useActionState(
    resendVerification,
    undefined,
  );

  useEffect(() => {
    // Tokens are single-use; guard against StrictMode double invocation.
    if (started.current) return;
    started.current = true;

    const token = searchParams.get("token") ?? "";
    void verifyEmail(token).then((result) => {
      if (!result?.ok) {
        setMessage(result?.message ?? "This link is invalid or has expired.");
        setStatus("error");
      } else {
        setMessage(result.message || "Your email is verified.");
        setStatus("success");
      }
    });
  }, [searchParams]);

  const title =
    status === "pending"
      ? "Verifying your email"
      : status === "success"
        ? "Email verified"
        : "Could not verify your email";

  return (
    <BrandTransition
      kicker="Email verification"
      title={title}
      message={status === "pending" ? "Confirming your verification link…" : message}
      busy={status === "pending"}
    >
      {status === "success" ? (
        <Link className="brand-transition-action" href="/">
          Sign in
        </Link>
      ) : null}

      {status === "error" ? (
        <form action={resendAction} className="brand-transition-form">
          <label htmlFor="resend-email">Request a new link</label>
          <input
            id="resend-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
          />
          <button className="brand-transition-action" type="submit" disabled={resending}>
            {resending ? "Sending…" : "Resend verification email"}
          </button>
          {resendState?.message ? (
            <p className="brand-transition-note" role="status">
              {resendState.message}
            </p>
          ) : null}
          {resendState?.error ? (
            <p className="brand-transition-alert" role="alert">
              {resendState.error}
            </p>
          ) : null}
        </form>
      ) : null}
    </BrandTransition>
  );
}
