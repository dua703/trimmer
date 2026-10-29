"use client";

import { useActionState, useState } from "react";
import { startLogin, startRegistration, type ActionState } from "./actions";
import { getSixteenYearsAgoDate, sanitizeNameInput } from "./lib/validation";

function Feedback({ state }: { state: ActionState }) {
  if (state?.error) return <p className="form-error" role="alert">{state.error}</p>;
  if (state?.message) return <p className="form-message" role="status">{state.message}</p>;
  return null;
}

function GoogleLink({ enabled, href }: { enabled: boolean; href: string }) {
  return (
    <>
      <div className="divider">or</div>
      {enabled ? (
        <a className="google-button" href={href}>
          <span aria-hidden="true">G</span> Continue with Google
        </a>
      ) : (
        <>
          <button className="google-button" type="button" disabled aria-describedby="google-help">
            <span aria-hidden="true">G</span> Continue with Google
          </button>
          <p className="form-intro" id="google-help">Google sign-in needs OAuth credentials in the backend .env.</p>
        </>
      )}
    </>
  );
}

export function AuthScreen({ googleEnabled, googleUrl, initialError }: {
  googleEnabled: boolean;
  googleUrl: string;
  initialError?: string;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loginState, loginAction, loginPending] = useActionState(startLogin, undefined);
  const [registerState, registerAction, registerPending] = useActionState(startRegistration, undefined);

  return (
    <main className="auth-shell">
      <aside className="brand-panel">
        <div className="brand-top">
          <p className="brand-name">Trimmer</p>
          <p className="brand-kicker">Personal grooming &amp; self-care</p>
        </div>
        <div className="brand-copy">
          <h1>Your ritual,<br />reimagined.</h1>
          <p>A thoughtful space for your personal grooming and self-care journey.</p>
        </div>
        <p className="brand-note">A little care, every day.</p>
      </aside>

      <section className="auth-side">
        <div className="auth-card">
          <p className="eyebrow">Trimmer beauty tech</p>
          <div className="mode-switch" aria-label="Account access">
            <button type="button" aria-pressed={mode === "login"} onClick={() => setMode("login")}>Sign in</button>
            <button type="button" aria-pressed={mode === "register"} onClick={() => setMode("register")}>Create account</button>
          </div>

          {mode === "login" ? (
            <>
              <h2 className="form-title">Welcome back</h2>
              <p className="form-intro">Sign in with your email or username and password.</p>
              <form action={loginAction}>
                <div className="form-grid">
                  <div className="field full">
                    <label htmlFor="login-identifier">Email or username</label>
                    <input id="login-identifier" name="identifier" autoComplete="username" required maxLength={254} />
                  </div>
                  <div className="field full">
                    <label htmlFor="login-password">Password</label>
                    <input id="login-password" name="password" type="password" autoComplete="current-password" required maxLength={128} />
                  </div>
                </div>
                <Feedback state={loginState} />
                {initialError ? <p className="form-error" role="alert">{initialError}</p> : null}
                <button className="submit-button" type="submit" disabled={loginPending}>{loginPending ? "Signing in…" : "Continue"}</button>
              </form>
              <div className="link-row"><span>Forgot your password?</span><a href="/forgot">Use a recovery key</a></div>
              <GoogleLink enabled={googleEnabled} href={googleUrl} />
            </>
          ) : (
            <>
              <h2 className="form-title">Create your account</h2>
              <p className="form-intro">Create your account and save your five recovery keys.</p>
              <form action={registerAction}>
                {registerState?.recoveryKeys?.length ? (
                  <RecoveryKeys keys={registerState.recoveryKeys} message={registerState.message} />
                ) : (
                <>
                <div className="form-grid">
                  <div className="field"><label htmlFor="firstName">First name</label><input id="firstName" name="firstName" autoComplete="given-name" required maxLength={60} pattern={String.raw`[\p{L}]+(?: [\p{L}]+)*`} title="Use letters and spaces only." onChange={(event) => { event.currentTarget.value = sanitizeNameInput(event.currentTarget.value); }} /></div>
                  <div className="field"><label htmlFor="middleName">Middle name <span>(optional)</span></label><input id="middleName" name="middleName" autoComplete="additional-name" maxLength={60} pattern={String.raw`[\p{L}]+(?: [\p{L}]+)*`} title="Use letters and spaces only." onChange={(event) => { event.currentTarget.value = sanitizeNameInput(event.currentTarget.value); }} /></div>
                  <div className="field"><label htmlFor="lastName">Last name</label><input id="lastName" name="lastName" autoComplete="family-name" required maxLength={60} pattern={String.raw`[\p{L}]+(?: [\p{L}]+)*`} title="Use letters and spaces only." onChange={(event) => { event.currentTarget.value = sanitizeNameInput(event.currentTarget.value); }} /></div>
                  <div className="field"><label htmlFor="username">Username</label><input id="username" name="username" autoComplete="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_.]+" title="Use letters, numbers, underscores, and periods." /></div>
                  <div className="field full"><label htmlFor="register-email">Email</label><input id="register-email" name="email" type="email" autoComplete="email" required maxLength={254} /></div>
                  <div className="field"><label htmlFor="dob">Date of birth</label><input id="dob" name="dateOfBirth" type="date" required max={getSixteenYearsAgoDate()} /></div>
                  <div className="field"><label htmlFor="register-password">Password</label><input id="register-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} pattern="(?=.*[A-Za-z])(?=.*[0-9])(?=.*[^A-Za-z0-9 ]).{8,128}" title="Use at least 8 characters, including a letter, number, and special character." /></div>
                  <div className="field full"><label htmlFor="confirmPassword">Re-enter password</label><input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required maxLength={128} /></div>
                </div>
                <Feedback state={registerState} />
                <button className="submit-button" type="submit" disabled={registerPending}>{registerPending ? "Creating account…" : "Create account"}</button>
                </>
                )}
              </form>
              <GoogleLink enabled={googleEnabled} href={googleUrl} />
            </>
          )}
          <p className="form-footer">By continuing, you agree to keep your account credentials private.</p>
        </div>
      </section>
    </main>
  );
}

function RecoveryKeys({ keys, message }: { keys: string[]; message?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <section aria-live="polite">
      <p className="form-message">{message}</p>
      <ol className="key-list">{keys.map((key) => <li key={key}>{key}</li>)}</ol>
      <p className="notice">Save these keys privately. Any one key can be reused to reset your password. They cannot be displayed again.</p>
      <button className="secondary-button" type="button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(keys.join("\n"));
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }}>{copied ? "Copied" : "Copy recovery keys"}</button>
      <a className="submit-button" href="/dashboard">Continue to your account</a>
    </section>
  );
}
