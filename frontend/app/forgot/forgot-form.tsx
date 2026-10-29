"use client";

import { useActionState } from "react";
import Link from "next/link";
import { resetPassword } from "../actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState(resetPassword, undefined);
  return (
    <form action={action}>
      <div className="form-grid">
        <div className="field full"><label htmlFor="identifier">Email or username</label><input id="identifier" name="identifier" required maxLength={254} autoComplete="username" /></div>
        <div className="field full"><label htmlFor="recoveryKey">Recovery key</label><input id="recoveryKey" name="recoveryKey" required maxLength={64} autoComplete="off" /></div>
        <div className="field"><label htmlFor="password">New password</label><input id="password" name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" pattern="(?=.*[A-Za-z])(?=.*[0-9])(?=.*[^A-Za-z0-9 ]).{8,128}" title="Use at least 8 characters, including a letter, number, and special character." /></div>
        <div className="field"><label htmlFor="confirmPassword">Re-enter password</label><input id="confirmPassword" name="confirmPassword" type="password" required maxLength={128} autoComplete="new-password" /></div>
      </div>
      {state?.error ? <p className="form-error" role="alert">{state.error}</p> : null}
      {state?.message ? <p className="form-message" role="status">{state.message}</p> : null}
      <button className="submit-button" type="submit" disabled={pending}>{pending ? "Updating…" : "Change password"}</button>
      {state?.message ? <p className="form-footer"><Link href="/">Return to sign in</Link></p> : null}
    </form>
  );
}
