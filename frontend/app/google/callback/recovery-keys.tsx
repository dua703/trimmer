"use client";

import { useState } from "react";

export function GoogleRecoveryKeys({ keys }: { keys: string[] }) {
  const [copied, setCopied] = useState(false);
  return (
    <main className="auth-side">
      <section className="center-panel">
        <div className="auth-card">
          <p className="eyebrow">Account created</p>
          <h1 className="form-title">Save your recovery keys</h1>
          <p className="form-intro">These keys can reset your password. Save them now; this is the only time they will be shown.</p>
          <ol className="key-list">{keys.map((key) => <li key={key}>{key}</li>)}</ol>
          <p className="notice">Keep these keys private. Each one can be reused to reset your password.</p>
          <button className="secondary-button" type="button" onClick={async () => {
            try {
              await navigator.clipboard.writeText(keys.join("\n"));
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}>{copied ? "Copied" : "Copy all keys"}</button>
          <a className="submit-button" href="/dashboard">Continue to your account</a>
        </div>
      </section>
    </main>
  );
}
