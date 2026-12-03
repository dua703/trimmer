import { passwordRequirements } from "@/lib/definitions";

function RequirementMark({ met }: { met: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-all duration-200 ${
        met
          ? "border-[#2D7A4F] bg-[#2D7A4F] text-white"
          : "border-[#D9B8AE] bg-white/80 text-transparent"
      }`}
    >
      <svg
        viewBox="0 0 12 12"
        className="h-2.5 w-2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2.5 6.2L5 8.7L9.5 3.5" />
      </svg>
    </span>
  );
}

export function PasswordRequirements({ password }: { password: string }) {
  return (
    <div
      id="password-requirements"
      aria-live="polite"
      className="mt-2 rounded-2xl border border-line/80 bg-white/65 px-3.5 py-2.5"
    >
      <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">
        Password requirements
      </p>
      <ul className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
        {passwordRequirements.map((requirement) => {
          const met = requirement.test(password);
          return (
            <li
              key={requirement.id}
              className={`flex items-center gap-2 text-xs transition-colors duration-200 ${
                met ? "font-medium text-[#21613D]" : "text-muted"
              }`}
            >
              <RequirementMark met={met} />
              <span>{requirement.label}</span>
              <span className="sr-only">
                {met ? " — satisfied" : " — not yet satisfied"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function PasswordMatchHint({
  password,
  confirmPassword,
}: {
  password: string;
  confirmPassword: string;
}) {
  if (!confirmPassword.length) {
    return null;
  }

  const matched = password === confirmPassword;

  return (
    <p
      className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium transition-colors ${
        matched ? "text-[#21613D]" : "text-muted"
      }`}
      aria-live="polite"
    >
      <RequirementMark met={matched} />
      <span>{matched ? "Passwords match" : "Passwords do not match"}</span>
    </p>
  );
}
