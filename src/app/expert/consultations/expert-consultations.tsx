"use client";

import {
  useActionState,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import {
  loadExpertConsultations,
  respondToStyleConsultation,
  type ExpertActionState,
} from "@/app/actions/style-recommendations";
import type { StyleConsultation } from "@/lib/style-recommendations";

type ExpertConsultation = StyleConsultation & {
  customerName: string;
  customerEmail: string;
};

export function ExpertConsultations() {
  const [accessToken, setAccessToken] = useState("");
  const [loadState, loadAction, loading] = useActionState(
    loadExpertConsultations,
    undefined,
  );
  const consultations = loadState?.consultations;

  function rememberToken(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    setAccessToken(String(data.get("expertToken") || ""));
  }

  return (
    <div className="expert-portal-shell">
      <header className="expert-portal-header">
        <a href="/assessment" className="expert-portal-brand">Trimmer <span>STUDIO</span></a>
        <p>EXPERT DESK</p>
      </header>
      <div className="expert-portal-content">
        <p className="eyebrow">Private response workspace</p>
        <h1>Consultation inbox</h1>
        <p className="expert-portal-intro">
          Review a client’s chosen style and send considered, personal guidance.
          Access is restricted to the configured expert token.
        </p>
        <form className="expert-access-form" action={loadAction} onSubmit={rememberToken}>
          <label>
            <span>Expert portal access token</span>
            <input name="expertToken" type="password" autoComplete="off" required />
          </label>
          <button type="submit" disabled={loading}>{loading ? "Loading inbox…" : "Open inbox"}</button>
        </form>
        {loadState?.error && <p className="form-error" role="alert">{loadState.error}</p>}
        {consultations && (
          <section className="expert-inbox" aria-label="Consultation requests">
            <div className="expert-inbox-heading">
              <h2>Requests</h2>
              <span>{consultations.filter((item) => item.status === "pending").length} awaiting reply</span>
            </div>
            {consultations.length === 0 ? (
              <p className="expert-empty">No consultation requests have arrived yet.</p>
            ) : consultations.map((consultation) => (
              <ExpertConsultationCard
                key={consultation.id}
                consultation={consultation}
                accessToken={accessToken}
              />
            ))}
          </section>
        )}
      </div>
    </div>
  );
}

function ExpertConsultationCard({
  consultation,
  accessToken,
}: {
  consultation: ExpertConsultation;
  accessToken: string;
}) {
  const [state, setState] = useState<ExpertActionState>(undefined);
  const [currentConsultation, setCurrentConsultation] = useState(consultation);
  const [pending, startResponse] = useTransition();

  function submitResponse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startResponse(async () => {
      const result = await respondToStyleConsultation(state, formData);
      setState(result);
      if (result?.consultation) {
        setCurrentConsultation((current) => ({ ...current, ...result.consultation }));
      }
    });
  }

  return (
    <article className="expert-request-card">
      <header>
        <div>
          <span className={`expert-status ${currentConsultation.status}`}>
            {currentConsultation.status === "responded" ? "Replied" : "Awaiting reply"}
          </span>
          <h3>{currentConsultation.styleName}</h3>
        </div>
        <time dateTime={currentConsultation.createdAt}>
          {new Date(currentConsultation.createdAt).toLocaleString()}
        </time>
      </header>
      <p className="expert-request-customer">
        {currentConsultation.customerName} · <a href={`mailto:${currentConsultation.customerEmail}`}>{currentConsultation.customerEmail}</a>
      </p>
      <p className="expert-request-question">{currentConsultation.question}</p>
      <p className="expert-request-fee">
        Quoted fee: {currentConsultation.feeCurrency} {currentConsultation.feeAmount}
        {currentConsultation.paymentOptions.length > 0 && ` · ${currentConsultation.paymentOptions.join(" / ")}`}
      </p>
      <form className="expert-response-form" onSubmit={submitResponse}>
        <input type="hidden" name="expertToken" value={accessToken} />
        <input type="hidden" name="consultationId" value={currentConsultation.id} />
        <label>
          <span>{currentConsultation.status === "responded" ? "Update your feedback" : "Your feedback"}</span>
          <textarea
            name="expertResponse"
            minLength={10}
            maxLength={4000}
            rows={5}
            value={currentConsultation.expertResponse || ""}
            onChange={(event) => setCurrentConsultation((current) => ({
              ...current,
              expertResponse: event.target.value,
            }))}
            required
          />
        </label>
        {state?.error && <p className="form-error" role="alert">{state.error}</p>}
        {state?.message && <p className="form-message" role="status">{state.message}</p>}
        {state?.warning && <p className="ga-style-warning" role="status">{state.warning}</p>}
        <button type="submit" disabled={pending}>
          {pending ? "Sending feedback…" : currentConsultation.status === "responded" ? "Update response" : "Send feedback"}
        </button>
      </form>
    </article>
  );
}
