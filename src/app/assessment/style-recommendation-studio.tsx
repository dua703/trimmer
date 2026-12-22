"use client";

import Image from "next/image";
import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  createStyleConsultation,
  createStyleRecommendation,
  removeStyleFavorite,
  saveStyleFavorite,
  type StyleActionState,
} from "@/app/actions/style-recommendations";
import type {
  ConsultationConfig,
  StyleConsultation,
  StyleFavorite,
  StyleRecommendation,
  StyleRecommendationRecord,
} from "@/lib/style-recommendations";

const imageTypes = ["image/jpeg", "image/png", "image/webp"];
const maxImageBytes = 5 * 1024 * 1024;
const patternLabels: Record<string, string> = {
  even: "Even coverage",
  "patchy-cheeks": "Patchier cheeks",
  "strong-moustache": "Stronger moustache",
  "chin-focused": "More growth at the chin",
};

export function StyleRecommendationStudio({
  initialRecommendations,
  initialFavorites,
  consultations,
  consultationConfig,
  faceShape,
  profileHairType,
}: {
  initialRecommendations: StyleRecommendationRecord[];
  initialFavorites: StyleFavorite[];
  consultations: StyleConsultation[];
  consultationConfig: ConsultationConfig;
  faceShape: string | null;
  profileHairType: string;
}) {
  const [activeId, setActiveId] = useState(initialRecommendations[0]?.id || "");
  const [favorites, setFavorites] = useState(initialFavorites);
  const [consultationRows, setConsultationRows] = useState(consultations);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [clientError, setClientError] = useState("");
  const [imagePreview, setImagePreview] = useState("");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState("");
  const [consultStyleId, setConsultStyleId] = useState("");
  const recommendationForm = useRef<HTMLFormElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const consultationRef = useRef<HTMLElement>(null);
  const [recommendationState, setRecommendationState] =
    useState<StyleActionState>(undefined);
  const [consultationState, setConsultationState] =
    useState<StyleActionState>(undefined);
  const [analyzing, startAnalyzing] = useTransition();
  const [submittingConsultation, startConsultation] = useTransition();
  const router = useRouter();

  useEffect(() => {
    if (!imagePreview) return;
    return () => URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
    return () => stream?.getTracks().forEach((track) => track.stop());
  }, [stream]);

  const recordMap = new Map(initialRecommendations.map((record) => [record.id, record]));
  if (recommendationState?.recommendation) {
    recordMap.set(recommendationState.recommendation.id, recommendationState.recommendation);
  }
  const records = [...recordMap.values()].sort(
    (left, right) => +new Date(right.createdAt) - +new Date(left.createdAt),
  );
  const activeRecord = records.find((record) => record.id === activeId) || records[0];
  const comparedCategory = activeRecord?.recommendations.find(
    (style) => compareIds.includes(style.id),
  )?.category;
  const selectedConsultStyleId = activeRecord?.recommendations.some(
    (style) => style.id === consultStyleId,
  )
    ? consultStyleId
    : activeRecord?.recommendations[0]?.id || "";
  const comparedStyles = (activeRecord?.recommendations || []).filter((style) =>
    compareIds.includes(style.id),
  );

  function generateRecommendations(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = form.elements.namedItem("image");
    const file = input instanceof HTMLInputElement ? input.files?.[0] : undefined;
    if (!file) {
      setClientError("Choose a face photo to continue.");
      return;
    } else if (!imageTypes.includes(file.type)) {
      setClientError("Choose a JPEG, PNG, or WebP image.");
      return;
    } else if (file.size > maxImageBytes) {
      setClientError("The style photo must be 5 MB or smaller.");
      return;
    }
    setClientError("");
    const data = new FormData(form);
    startAnalyzing(async () => {
      const result = await createStyleRecommendation(recommendationState, data);
      setRecommendationState(result);
      if (result?.recommendation) {
        setActiveId(result.recommendation.id);
        setCompareIds([]);
        setShowCompare(false);
        setImagePreview("");
        recommendationForm.current?.reset();
        router.refresh();
      }
    });
  }

  function submitConsultation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startConsultation(async () => {
      const result = await createStyleConsultation(consultationState, data);
      setConsultationState(result);
      if (result?.consultation) {
        setConsultationRows((current) => [
          result.consultation!,
          ...current.filter((item) => item.id !== result.consultation!.id),
        ]);
        router.refresh();
      }
    });
  }

  function choosePhoto(file: File) {
    const input = recommendationForm.current?.elements.namedItem("image");
    if (!imageTypes.includes(file.type)) {
      setClientError("Choose a JPEG, PNG, or WebP image.");
      setImagePreview("");
      if (input instanceof HTMLInputElement) input.value = "";
      return;
    }
    if (file.size === 0 || file.size > maxImageBytes) {
      setClientError("Choose a non-empty image no larger than 5 MB.");
      setImagePreview("");
      if (input instanceof HTMLInputElement) input.value = "";
      return;
    }
    setClientError("");
    setCameraError("");
    setImagePreview(URL.createObjectURL(file));
    setStream(null);
    if (recommendationForm.current) {
      if (input instanceof HTMLInputElement) {
        const transfer = new DataTransfer();
        transfer.items.add(file);
        input.files = transfer.files;
      }
    }
  }

  async function startCamera() {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera capture is not available in this browser. Upload a photo instead.");
      return;
    }
    try {
      setStream(await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user" },
      }));
    } catch {
      setCameraError("Camera access was unavailable. Check your browser permission or upload a photo.");
    }
  }

  async function capturePhoto() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError("Wait for the camera preview before taking a photo.");
      return;
    }
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError("The camera image could not be captured. Upload a photo instead.");
      return;
    }
    context.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob) {
      setCameraError("The camera image could not be captured. Upload a photo instead.");
      return;
    }
    choosePhoto(new File([blob], `style-photo-${Date.now()}.jpg`, { type: "image/jpeg" }));
  }

  function chooseConsultationStyle(styleId: string) {
    setConsultStyleId(styleId);
    consultationRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const updateFavorites = useCallback((styleId: string, favorite: StyleFavorite | null) => {
    setFavorites((current) => favorite
      ? [favorite, ...current.filter((item) => item.styleId !== styleId)]
      : current.filter((item) => item.styleId !== styleId));
  }, []);

  function toggleCompare(styleId: string) {
    setCompareIds((current) => current.includes(styleId)
      ? current.filter((id) => id !== styleId)
      : current.length < 3 ? [...current, styleId] : current);
  }

  function compareIsDisabled(style: StyleRecommendation) {
    return !compareIds.includes(style.id) && (
      compareIds.length >= 3 ||
      Boolean(comparedCategory && comparedCategory !== style.category)
    );
  }

  return (
    <div className="ga-style-studio">
      <header className="ga-style-heading">
        <div>
          <p className="eyebrow">The style atelier</p>
          <h2>Find your next signature look</h2>
          <p className="form-intro">
            Get face-shape-aware cut and beard ideas, grounded in your photo and
            the traits you confirm.
          </p>
        </div>
        <a className="ga-style-expert-link" href="/expert/consultations">
          Expert response portal
        </a>
      </header>

      <div className="ga-style-layout">
        <form
          ref={recommendationForm}
          className="ga-style-form"
          onSubmit={generateRecommendations}
        >
          <div className="ga-style-form-heading">
            <span className="ga-style-step">01</span>
            <div>
              <h3>Your style profile</h3>
              <p>One photo powers the hair, beard, and face-shape checks.</p>
            </div>
          </div>
          <label className="ga-style-upload">
            <span className="ga-style-upload-mark" aria-hidden="true">+</span>
            <strong>{imagePreview ? "Photo ready" : "Choose a clear, front-facing photo"}</strong>
            <span>JPEG, PNG, or WebP · up to 5 MB · processed temporarily</span>
            <input
              type="file"
              name="image"
              accept="image/jpeg,image/png,image/webp"
              capture="user"
              required
              disabled={analyzing}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (file) choosePhoto(file);
              }}
            />
            {stream && <video ref={videoRef} className="ga-style-upload-preview" autoPlay muted playsInline aria-label="Live camera preview" />}
            {imagePreview && (
              <Image
                className="ga-style-upload-preview"
                src={imagePreview}
                alt="Selected face photo preview"
                width={160}
                height={190}
                unoptimized
              />
            )}
          </label>
          <div className="ga-style-camera-controls">
            {stream ? (
              <>
                <button className="ga-style-secondary" type="button" onClick={capturePhoto}>Capture photo</button>
                <button className="ga-style-camera-text" type="button" onClick={() => setStream(null)}>Stop camera</button>
              </>
            ) : (
              <button className="ga-style-camera-text" type="button" onClick={startCamera}>Use camera</button>
            )}
          </div>
          {cameraError && <p className="form-error" role="alert">{cameraError}</p>}

          <div className="ga-style-profile-readout">
            <span>Face shape</span>
            <strong>{faceShape || "Detected from this photo and saved to your profile"}</strong>
            {faceShape && <small>Using your saved face-analysis result — no repeat scan.</small>}
            {!faceShape && <small>Your face shape will be saved after the first scan.</small>}
          </div>
          <div className="ga-style-field-grid">
            <label className="field">
              <span>Current hair length · optional</span>
              <select name="hairLength" defaultValue="" disabled={analyzing}>
                <option value="">Skip for now</option>
                <option value="short">Short</option>
                <option value="medium">Medium</option>
                <option value="long">Long</option>
              </select>
            </label>
            <label className="field">
              <span>Hair density · optional estimate</span>
              <select name="hairDensity" defaultValue="" disabled={analyzing}>
                <option value="">Skip for now</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <label className="field">
              <span>Beard density · optional estimate</span>
              <select name="beardDensity" defaultValue="" disabled={analyzing}>
                <option value="">Skip for now</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <label className="field">
              <span>Beard growth · optional estimate</span>
              <select name="beardGrowthPattern" defaultValue="" disabled={analyzing}>
                <option value="">Skip for now</option>
                {Object.entries(patternLabels).map(([value, label]) => (
                  <option value={value} key={value}>{label}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="ga-style-profile-note">
            Upload a photo and generate recommendations now. These optional
            estimates can refine your match scores, but are not required.
          </p>
          {profileHairType !== "unsure" && (
            <p className="ga-style-profile-note">
              Profile hair type: {profileHairType}. The photo scan will provide a fresh model estimate.
            </p>
          )}
          <label className="ga-style-consent">
            <input type="checkbox" name="consent" value="true" required disabled={analyzing} />
            <span>
              I consent to temporary photo analysis. My image is not saved; only
              the model estimates and recommendations are stored.
            </span>
          </label>
          {clientError && <p className="form-error" role="alert">{clientError}</p>}
          {recommendationState?.error && (
            <p className="form-error" role="alert">{recommendationState.error}</p>
          )}
          {recommendationState?.message && (
            <p className="form-message" role="status">{recommendationState.message}</p>
          )}
          <button className="ga-style-primary" type="submit" disabled={analyzing}>
            {analyzing ? "Reading your style profile…" : records.length ? "Regenerate recommendations" : "Generate my style edit"}
          </button>
          <p className="ga-style-disclaimer">
            Hair texture and beard presence are model estimates. Length, density,
            and growth pattern are your selections. Match scores are transparent
            compatibility rankings—not AI confidence or guaranteed results.
          </p>
        </form>

        <section className="ga-style-results">
          <div className="ga-style-results-top">
            <div>
              <p className="eyebrow">Your edit</p>
              <h3>{activeRecord ? "Curated for your features" : "Your recommendations await"}</h3>
            </div>
            {records.length > 1 && (
              <label className="ga-style-history-select">
                <span>Past sessions</span>
                <select value={activeId} onChange={(event) => {
                  setActiveId(event.target.value);
                  setCompareIds([]);
                }}>
                  {records.map((record, index) => (
                    <option key={record.id} value={record.id}>
                      {index === 0 ? "Latest edit" : `Style edit · ${new Date(record.createdAt).toLocaleDateString()}`}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {!activeRecord ? (
            <div className="ga-style-empty">
              <span aria-hidden="true">✦</span>
              <strong>Good style starts with a good read.</strong>
              <p>Upload one photo to see ranked haircut and beard ideas tailored to your profile.</p>
            </div>
          ) : (
            <>
              <div className="ga-style-detected">
                <div>
                  <span>Face shape</span>
                  <strong>{activeRecord.faceShape}</strong>
                </div>
                <div>
                  <span>Hair texture · AI estimate</span>
                  <strong>
                    {activeRecord.modelEstimates.hair
                      ? `${activeRecord.modelEstimates.hair.label} · ${Math.round(activeRecord.modelEstimates.hair.score * 100)}% model confidence`
                      : activeRecord.traits.hairType && activeRecord.traits.hairTypeSource === "profile"
                        ? `${activeRecord.traits.hairType} · saved profile`
                        : "Not recognized"}
                  </strong>
                </div>
                <div>
                  <span>Beard · AI estimate</span>
                  <strong>{activeRecord.modelEstimates.beard
                    ? `${activeRecord.modelEstimates.beard.label} · ${Math.round(activeRecord.modelEstimates.beard.score * 100)}% model confidence`
                    : "Not recognized"}</strong>
                </div>
              </div>
              <div className="ga-style-section-heading">
                <div>
                  <p className="eyebrow">01 · Hair</p>
                  <h4>Haircut shortlist</h4>
                </div>
              </div>
              <div className="ga-style-cards">
                {activeRecord.recommendations.filter((style) => style.category === "hair").map((style, index) => (
                  <StyleCard
                    key={style.id}
                    style={style}
                    rank={index + 1}
                    favorite={favorites.some((item) => item.styleId === style.id)}
                    onFavoriteChange={updateFavorites}
                    comparing={compareIds.includes(style.id)}
                    onCompare={toggleCompare}
                    compareDisabled={compareIsDisabled(style)}
                    onConsult={() => chooseConsultationStyle(style.id)}
                  />
                ))}
              </div>
              <div className="ga-style-section-heading ga-style-beard-heading">
                <div>
                  <p className="eyebrow">02 · Beard</p>
                  <h4>Beard style shortlist</h4>
                </div>
              </div>
              <div className="ga-style-cards">
                {activeRecord.recommendations.filter((style) => style.category === "beard").map((style, index) => (
                  <StyleCard
                    key={style.id}
                    style={style}
                    rank={index + 1}
                    favorite={favorites.some((item) => item.styleId === style.id)}
                    onFavoriteChange={updateFavorites}
                    comparing={compareIds.includes(style.id)}
                    onCompare={toggleCompare}
                    compareDisabled={compareIsDisabled(style)}
                    onConsult={() => chooseConsultationStyle(style.id)}
                  />
                ))}
              </div>
              <div className="ga-style-compare-bar">
                <span>{compareIds.length} of 3 styles selected · compare within one category</span>
                <button
                  className="ga-style-secondary"
                  type="button"
                  disabled={compareIds.length < 2}
                  onClick={() => setShowCompare((value) => !value)}
                >
                  {showCompare ? "Close comparison" : "Compare styles"}
                </button>
              </div>
              {showCompare && comparedStyles.length > 1 && (
                <div className="ga-style-comparison">
                  {comparedStyles.map((style) => (
                    <article key={style.id}>
                      <Image src={style.image} alt="" width={300} height={180} />
                      <strong>{style.name}</strong>
                      <span>{style.matchScore}% fit</span>
                      <p>{style.explanation}</p>
                    </article>
                  ))}
                </div>
              )}
              <p className="ga-style-method">
                Fit is ranked from the available face shape and selected traits.
                Unavailable traits are left out of the calculation. Talk with
                your barber before making a change.
              </p>
            </>
          )}
        </section>
      </div>

      <div className="ga-style-lower-grid">
        <section className="ga-style-saved">
          <div className="ga-style-section-heading">
            <div>
              <p className="eyebrow">Your library</p>
              <h4>Saved favorites</h4>
            </div>
            <span>{favorites.length} saved</span>
          </div>
          {favorites.length === 0 ? (
            <p className="ga-style-muted">Tap the heart on a look to keep it here.</p>
          ) : (
            <div className="ga-style-favorites">
              {favorites.map((favorite) => (
                <FavoriteCard
                  key={favorite.styleId}
                  favorite={favorite}
                  onRemoved={updateFavorites}
                />
              ))}
            </div>
          )}
        </section>

        <section className="ga-style-consult" ref={consultationRef}>
          <div className="ga-style-section-heading">
            <div>
              <p className="eyebrow">A second opinion</p>
              <h4>Ask a grooming expert</h4>
            </div>
          </div>
          <p className="ga-style-muted">
            Send a recommendation and your question to a professional. You’ll
            receive their feedback by email and here.
          </p>
          <p className="ga-style-fee">
            {consultationConfig.feeAmount === 0
              ? "No consultation charge configured"
              : `Consultation · ${consultationConfig.feeCurrency} ${consultationConfig.feeAmount}`}
          </p>
          <ul className="ga-style-payment-options">
            {consultationConfig.paymentOptions.map((option) => <li key={option}>{option}</li>)}
          </ul>
          {consultationConfig.enabled ? (
            activeRecord ? (
              <form className="ga-style-consult-form" onSubmit={submitConsultation}>
                <input type="hidden" name="recommendationId" value={activeRecord.id} />
                <label className="field">
                  <span>Which look?</span>
                  <select
                    id="ga-style-consult-style"
                    name="styleId"
                    required
                    value={selectedConsultStyleId}
                    onChange={(event) => setConsultStyleId(event.target.value)}
                  >
                    <option value="" disabled>Choose a recommendation</option>
                    {activeRecord.recommendations.map((style) => (
                      <option key={style.id} value={style.id}>{style.name}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Your question</span>
                  <textarea name="question" minLength={10} maxLength={2000} required rows={3} placeholder="What would you like the expert to consider?" />
                </label>
                {consultationState?.error && <p className="form-error" role="alert">{consultationState.error}</p>}
                {consultationState?.message && <p className="form-message" role="status">{consultationState.message}</p>}
                {consultationState?.warning && <p className="ga-style-warning" role="status">{consultationState.warning}</p>}
                <button className="ga-style-primary" type="submit" disabled={submittingConsultation}>
                  {submittingConsultation ? "Sending request…" : "Request expert advice"}
                </button>
              </form>
            ) : (
              <p className="ga-style-muted">Generate a style edit first to request advice about a specific look.</p>
            )
          ) : (
            <p className="ga-style-warning">
              Expert requests are not configured yet. The studio needs an expert
              email, SMTP delivery, and portal access token.
            </p>
          )}
          <div className="ga-style-consult-history">
            <h5>Your consultation requests</h5>
            {consultationRows.length === 0
              ? <p className="ga-style-muted">No requests yet.</p>
              : consultationRows.map((consultation) => (
                <article key={consultation.id}>
                  <div>
                    <strong>{consultation.styleName}</strong>
                    <span>{consultation.status === "responded" ? "Expert replied" : "Awaiting response"}</span>
                  </div>
                  {consultation.expertResponse && <p>{consultation.expertResponse}</p>}
                </article>
              ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function StyleCard({
  style,
  rank,
  favorite,
  onFavoriteChange,
  comparing,
  onCompare,
  compareDisabled,
  onConsult,
}: {
  style: StyleRecommendation;
  rank: number;
  favorite: boolean;
  onFavoriteChange: (styleId: string, favorite: StyleFavorite | null) => void;
  comparing: boolean;
  onCompare: (styleId: string) => void;
  compareDisabled: boolean;
  onConsult: () => void;
}) {
  return (
    <article className="ga-style-card">
      <div className="ga-style-image-wrap">
        <Image
          className="ga-style-image"
          src={style.image}
          alt={`${style.name} reference`}
          width={800}
          height={920}
          sizes="(max-width: 700px) 100vw, (max-width: 1200px) 50vw, 35vw"
        />
        <span className="ga-style-rank">#{rank}</span>
        <span className="ga-style-score">{style.matchScore}% fit</span>
      </div>
      <div className="ga-style-card-copy">
        <p className="eyebrow">{style.category === "hair" ? "Haircut" : "Beard style"}</p>
        <h5>{style.name}</h5>
        <p>{style.description}</p>
        <p className="ga-style-reason">{style.explanation}</p>
        <details className="ga-style-details">
          <summary>View details</summary>
          <p>{style.description} Ask your barber to adapt the shape to your hairline, routine, and preferred finish.</p>
        </details>
        <div className="ga-style-card-actions">
          <FavoriteButton
            styleId={style.id}
            favorite={favorite}
            onFavoriteChange={onFavoriteChange}
          />
          <button className="ga-style-text-button" type="button" onClick={onConsult}>
            Ask an expert
          </button>
          <label className="ga-style-compare-check">
            <input type="checkbox" checked={comparing} onChange={() => onCompare(style.id)} disabled={compareDisabled} />
            <span>Compare</span>
          </label>
        </div>
      </div>
    </article>
  );
}

function FavoriteButton({
  styleId,
  favorite,
  onFavoriteChange,
}: {
  styleId: string;
  favorite: boolean;
  onFavoriteChange: (styleId: string, favorite: StyleFavorite | null) => void;
}) {
  const [state, action, pending] = useActionState(
    favorite ? removeStyleFavorite : saveStyleFavorite,
    undefined,
  );
  const handledState = useRef<StyleActionState>(undefined);

  useEffect(() => {
    if (!state?.message || handledState.current === state) return;
    handledState.current = state;
    onFavoriteChange(styleId, state.favorite || null);
  }, [favorite, onFavoriteChange, state, styleId]);

  return (
    <form action={action}>
      <input type="hidden" name="styleId" value={styleId} />
      <button className="ga-style-heart" type="submit" aria-label={favorite ? "Remove favorite" : "Save to favorites"} disabled={pending}>
        {favorite ? "♥ Saved" : "♡ Save"}
      </button>
      {state?.error && <span className="ga-style-inline-error" role="alert">{state.error}</span>}
    </form>
  );
}

function FavoriteCard({
  favorite,
  onRemoved,
}: {
  favorite: StyleFavorite;
  onRemoved: (styleId: string, favorite: StyleFavorite | null) => void;
}) {
  const [state, action, pending] = useActionState(removeStyleFavorite, undefined);
  const handledState = useRef<StyleActionState>(undefined);
  useEffect(() => {
    if (!state?.message || handledState.current === state) return;
    handledState.current = state;
    onRemoved(favorite.styleId, null);
  }, [favorite.styleId, onRemoved, state]);
  return (
    <article>
      <Image src={favorite.image} alt="" width={120} height={140} />
      <div>
        <span>{favorite.category === "hair" ? "Haircut" : "Beard"}</span>
        <strong>{favorite.name}</strong>
        {state?.error && <p className="ga-style-inline-error" role="alert">{state.error}</p>}
      </div>
      <form action={action}>
        <input type="hidden" name="styleId" value={favorite.styleId} />
        <button className="ga-style-icon-button" type="submit" aria-label={`Remove ${favorite.name}`} disabled={pending}>×</button>
      </form>
    </article>
  );
}
