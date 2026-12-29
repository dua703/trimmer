import { BrandTransition } from "@/components/brand-transition";

export function GoogleCallbackStatus({
  title,
  message,
  actionHref,
  actionLabel,
}: {
  title: string;
  message: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <BrandTransition
      kicker="Google sign-in"
      title={title}
      message={message}
      busy={!actionHref}
    >
      {actionHref && actionLabel ? (
        <a className="brand-transition-action" href={actionHref}>
          {actionLabel}
        </a>
      ) : null}
    </BrandTransition>
  );
}
