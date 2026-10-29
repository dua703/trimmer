import Link from "next/link";
import { ForgotForm } from "./forgot-form";

export default function ForgotPage() {
  return (
    <main className="auth-side">
      <section className="center-panel">
        <div className="auth-card">
          <Link className="top-link" href="/">← Back to sign in</Link>
          <p className="eyebrow">Account recovery</p>
          <h1 className="form-title">Reset your password</h1>
          <p className="form-intro">Enter your email or username and one of your five recovery keys. A successful reset signs out your existing sessions.</p>
          <ForgotForm />
        </div>
      </section>
    </main>
  );
}
