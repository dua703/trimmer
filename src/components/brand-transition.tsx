import type { ReactNode } from "react";
import { ScanningScene } from "@/components/auth/face-scenes";
import "./brand-transition.css";

export function BrandTransition({
  kicker = "Trimmer",
  title,
  message,
  busy = true,
  children,
}: {
  kicker?: string;
  title: string;
  message: string;
  busy?: boolean;
  children?: ReactNode;
}) {
  return (
    <main className="brand-transition">
      <div className="brand-transition-glow" aria-hidden="true">
        <span />
        <span />
      </div>
      <section className="brand-transition-panel">
        <p className="brand-transition-kicker">{kicker}</p>
        <div className="brand-transition-scan">
          <ScanningScene />
        </div>
        <h1>{title}</h1>
        <p className="brand-transition-copy" role="status">
          {message}
        </p>
        {busy ? (
          <div
            className="brand-transition-meter"
            role="progressbar"
            aria-label={title}
            aria-valuetext={message}
          >
            <span />
          </div>
        ) : null}
        {children}
      </section>
    </main>
  );
}
