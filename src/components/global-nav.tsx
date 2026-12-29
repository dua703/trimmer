"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutExpressSession } from "@/app/actions/google-auth";
import "./global-nav.css";

const modules = [
  {
    href: "/",
    label: "Authentication",
    match: (path: string) =>
      path === "/" || path.startsWith("/verify-email") || path.startsWith("/google"),
    icon: AuthIcon,
  },
  {
    href: "/dashboard",
    label: "Profile",
    match: (path: string) => path.startsWith("/dashboard"),
    icon: UserRoundIcon,
  },
  {
    href: "/assessment",
    label: "Personal Grooming Assessment",
    match: (path: string) => path.startsWith("/assessment"),
    icon: AssessmentIcon,
  },
  {
    href: "/face-analysis",
    label: "AI Face Analysis",
    match: (path: string) => path.startsWith("/face-analysis"),
    icon: FaceIcon,
  },
  {
    href: "/style-studio",
    label: "Style Studio",
    match: (path: string) => path.startsWith("/style-studio"),
    icon: StyleStudioIcon,
  },
] as const;

export function GlobalNav({ variant = "dock" }: { variant?: "dock" | "rail" }) {
  const pathname = usePathname() || "/";
  const onFaceAnalysis = pathname.startsWith("/face-analysis");
  const authenticated =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/assessment") ||
    pathname.startsWith("/style-studio") ||
    onFaceAnalysis;

  if (variant === "dock" && onFaceAnalysis) {
    return null;
  }

  return (
    <nav
      className={`global-nav global-nav--${variant}`}
      aria-label="Module navigation"
    >
      {modules.map((item) => {
        const active = item.match(pathname);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`global-nav-item${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
            aria-label={item.label}
          >
            <Icon />
            <span className="global-nav-tooltip">{item.label}</span>
          </Link>
        );
      })}
      {authenticated ? (
        <form action={logoutExpressSession}>
          <button className="global-nav-item" type="submit" aria-label="Sign Out">
            <SignOutIcon />
            <span className="global-nav-tooltip">Sign Out</span>
          </button>
        </form>
      ) : null}
    </nav>
  );
}

function AuthIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 11V8a5 5 0 0 1 10 0v3" />
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <circle cx="12" cy="16" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

function UserRoundIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="10" r="3" />
      <path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662" />
    </svg>
  );
}

function AssessmentIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="3.5" width="14" height="17" rx="2" />
      <path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4.5" />
    </svg>
  );
}

function FaceIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.2" />
      <circle cx="9" cy="10.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="15" cy="10.5" r="0.9" fill="currentColor" stroke="none" />
      <path d="M9.2 15c.8 1.1 1.8 1.6 2.8 1.6s2-.5 2.8-1.6" />
    </svg>
  );
}

function StyleStudioIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.5 13.2 8H18l-4 2.9 1.5 4.6L12 13.2 8.5 15.5 10 10.9 6 8h4.8z" />
      <path d="M5.5 18.5h13" />
    </svg>
  );
}

function SignOutIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10 7V5.8A1.8 1.8 0 0 1 11.8 4h6.4A1.8 1.8 0 0 1 20 5.8v12.4a1.8 1.8 0 0 1-1.8 1.8h-6.4A1.8 1.8 0 0 1 10 18.2V17" />
      <path d="M4 12h10M11 8.5 14.5 12 11 15.5" />
    </svg>
  );
}
