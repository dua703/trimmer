"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { analyzeFaceShape, type FaceAnalysisActionState } from "@/app/actions/face-analysis";
import type { FaceAnalysisResult, FaceShape } from "@/lib/face-analysis";

const FaceAtelierStage = dynamic(
  () => import("./face-atelier-stage").then((mod) => mod.FaceAtelierStage),
  {
    ssr: false,
    loading: () => <div className="atelier-stage atelier-stage-boot">Loading…</div>,
  },
);

const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
const maxBytes = 5 * 1024 * 1024;
const liveScanIntervalMs = 2000;
type FacingMode = "user" | "environment";

function stopTracks(media: MediaStream | null | undefined) {
  media?.getTracks().forEach((track) => track.stop());
}
const faceShapes: Array<{ shape: FaceShape; note: string }> = [
  { shape: "Oval", note: "Balanced length and width" },
  { shape: "Round", note: "Soft, equal contours" },
  { shape: "Square", note: "Defined jaw and brow" },
  { shape: "Heart", note: "Wider brow, tapered chin" },
  { shape: "Diamond", note: "Cheekbones as the widest line" },
  { shape: "Oblong", note: "Elongated, refined length" },
];

async function captureVideoFrame(
  video: HTMLVideoElement,
  maxWidth: number,
  quality: number,
): Promise<File | null> {
  if (video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
  const width = Math.max(1, Math.round(video.videoWidth * scale));
  const height = Math.max(1, Math.round(video.videoHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }

  context.drawImage(video, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
  if (!blob) {
    return null;
  }
  return new File([blob], `live-face-${Date.now()}.jpg`, { type: "image/jpeg" });
}

export function FaceAnalysisClient({
  savedShape,
  analyzedAt,
}: {
  savedShape: FaceShape | null;
  analyzedAt: string | null;
}) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [consented, setConsented] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<FacingMode>("user");
  const [cameraError, setCameraError] = useState<string>();
  const [clientError, setClientError] = useState<string>();

  const [liveResult, setLiveResult] = useState<FaceAnalysisResult | null>(null);
  const [liveScanning, setLiveScanning] = useState(false);
  const [livePaused, setLivePaused] = useState(false);
  const [liveHint, setLiveHint] = useState<string>();
  const [liveSaveState, setLiveSaveState] = useState<FaceAnalysisActionState>(undefined);
  const [savingLive, startSaveLive] = useTransition();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastLiveFrameRef = useRef<File | null>(null);
  const router = useRouter();

  const submitPortrait = useCallback(
    async (
      prevState: FaceAnalysisActionState,
    ): Promise<FaceAnalysisActionState> => {
      if (!selectedFile) {
        return { error: "Choose a face photo to analyze." };
      }
      if (!consented) {
        return { error: "Confirm consent before analyzing your photo." };
      }
      const payload = new FormData();
      payload.set("consent", "true");
      payload.set("image", selectedFile, selectedFile.name);
      const outcome = await analyzeFaceShape(prevState, payload);
      if (outcome?.faceAnalysis) {
        setLiveSaveState(undefined);
        setLiveResult(null);
      }
      return outcome;
    },
    [selectedFile, consented],
  );

  const [portraitState, formAction, pendingPortrait] = useActionState(
    submitPortrait,
    undefined,
  );

  const latestSaved = liveSaveState?.faceAnalysis ?? portraitState?.faceAnalysis;
  const activeFeedback = liveSaveState ?? portraitState;
  const busy = pendingPortrait || savingLive;
  const canLiveScan = Boolean(stream && consented && !livePaused && !savingLive);
  const activeLiveScanning = canLiveScan && liveScanning;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    if (stream) {
      void video.play().catch(() => {
        setCameraError("Camera preview could not start. Try again or upload a photo.");
      });
    }
  }, [stream]);

  useEffect(() => () => {
    stopTracks(streamRef.current);
    streamRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (latestSaved) {
      router.refresh();
    }
  }, [latestSaved, router]);

  useEffect(() => {
    if (!canLiveScan) {
      return;
    }

    let cancelled = false;
    let timerId: number | undefined;
    let controller: AbortController | null = null;

    const runScanLoop = async () => {
      if (cancelled) return;
      const video = videoRef.current;
      if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
        timerId = window.setTimeout(runScanLoop, 450);
        return;
      }

      setLiveScanning(true);
      try {
        const frame = await captureVideoFrame(video, 640, 0.8);
        if (cancelled) return;
        if (!frame) {
          timerId = window.setTimeout(runScanLoop, 600);
          return;
        }

        const payload = new FormData();
        payload.set("consent", "true");
        payload.set("image", frame, frame.name);

        controller = new AbortController();
        const response = await fetch("/api/face-analysis/live", {
          method: "POST",
          body: payload,
          signal: controller.signal,
        });
        const body = (await response.json().catch(() => ({}))) as {
          faceAnalysis?: FaceAnalysisResult;
          error?: string;
        };
        if (cancelled) return;

        if (response.ok && body.faceAnalysis) {
          lastLiveFrameRef.current = frame;
          setLiveResult(body.faceAnalysis);
          setLiveHint(undefined);
          setCameraError(undefined);
        } else if (response.status === 400) {
          setLiveHint(body.error || "Center one face clearly in view.");
        } else {
          setCameraError(body.error || "Live AI scanning paused because the service could not respond.");
          setLivePaused(true);
          return;
        }
      } catch (error) {
        if (cancelled || (error instanceof DOMException && error.name === "AbortError")) {
          return;
        }
        setCameraError("Unable to reach the AI service for live analysis.");
        setLivePaused(true);
        return;
      } finally {
        if (!cancelled) {
          setLiveScanning(false);
        }
      }

      if (!cancelled) {
        timerId = window.setTimeout(runScanLoop, liveScanIntervalMs);
      }
    };

    timerId = window.setTimeout(runScanLoop, 500);

    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
      controller?.abort();
    };
  }, [canLiveScan]);

  function rejectFile(message: string) {
    setClientError(message);
    setSelectedFile(null);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return undefined;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function chooseFile(file: File) {
    if (!allowedTypes.includes(file.type)) {
      rejectFile("Choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size === 0 || file.size > maxBytes) {
      rejectFile("Choose a non-empty image no larger than 5 MB.");
      return;
    }
    setClientError(undefined);
    setLiveSaveState(undefined);
    stopCamera();
    setSelectedFile(file);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
  }

  function stopCamera() {
    stopTracks(streamRef.current);
    streamRef.current = null;
    setStream(null);
    setLiveScanning(false);
    setLivePaused(false);
    setLiveHint(undefined);
    setLiveResult(null);
    lastLiveFrameRef.current = null;
  }

  function removePhoto() {
    stopCamera();
    setClientError(undefined);
    setCameraError(undefined);
    setLiveSaveState(undefined);
    setSelectedFile(null);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return undefined;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function startCamera(mode: FacingMode = facingMode) {
    setCameraError(undefined);
    setLiveHint(undefined);
    setLivePaused(false);
    setLiveSaveState(undefined);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera capture is not available in this browser. Upload a photo instead.");
      return;
    }
    stopTracks(streamRef.current);
    streamRef.current = null;
    setStream(null);
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 960 },
          height: { ideal: 720 },
        },
      });
      streamRef.current = nextStream;
      setFacingMode(mode);
      setStream(nextStream);
    } catch {
      streamRef.current = null;
      setStream(null);
      setCameraError("Camera access was unavailable. Check your browser permission or upload a photo.");
    }
  }

  async function capturePhoto() {
    const video = videoRef.current;
    const live = streamRef.current;
    if (!video || !live) {
      setCameraError("Open the camera before taking a photo.");
      return;
    }
    if (video.srcObject !== live) {
      video.srcObject = live;
    }
    const frame = await captureVideoFrame(video, 1280, 0.92);
    if (!frame) {
      setCameraError("Wait for the camera preview before taking a photo.");
      return;
    }
    chooseFile(frame);
  }

  function saveLiveResult() {
    setCameraError(undefined);
    if (!consented) {
      setCameraError("Check Consent below before saving a live face analysis.");
      return;
    }

    startSaveLive(async () => {
      const video = videoRef.current;
      const frame =
        (video ? await captureVideoFrame(video, 1280, 0.92) : null) ||
        lastLiveFrameRef.current;

      if (!frame) {
        setCameraError("Wait for the camera preview before saving your live face shape.");
        return;
      }

      const payload = new FormData();
      payload.set("consent", "true");
      payload.set("image", frame, frame.name);
      const outcome = await analyzeFaceShape(undefined, payload);
      setLiveSaveState(outcome);
      if (outcome?.faceAnalysis) {
        setLiveResult(outcome.faceAnalysis);
        setLiveHint(undefined);
      }
    });
  }

  function validateSubmit(event: FormEvent<HTMLFormElement>) {
    if (!selectedFile) {
      event.preventDefault();
      setClientError("Choose a face photo before continuing.");
      return;
    }
    if (!consented) {
      event.preventDefault();
      setClientError("Confirm consent before analyzing your photo.");
      return;
    }
    setClientError(undefined);
  }

  const showingLiveReading = Boolean(stream && liveResult && (!latestSaved || liveResult.analyzedAt >= latestSaved.analyzedAt));
  const activeAnalysis = showingLiveReading ? liveResult : latestSaved;
  const displayedShape = activeAnalysis?.shape || savedShape;
  const resultDate = showingLiveReading
    ? null
    : latestSaved?.analyzedAt || analyzedAt;

  const liveBadgeText = !stream
    ? null
    : !consented
      ? "Check consent below to start live AI scan"
      : savingLive
        ? "Saving to profile…"
        : livePaused
          ? liveResult
            ? `Paused · ${liveResult.shape}`
            : "Live scan paused"
          : liveResult
            ? `Live AI · ${liveResult.shape} (${liveResult.landmarksDetected} pts)`
            : liveHint
              ? liveHint
              : activeLiveScanning
                ? "Scanning face landmarks…"
                : "Starting live AI scan…";

  return (
    <div className="face-analysis-content">
      <section className="atelier-hero">
        <h1>Discover your face shape.</h1>
        <p>A little insight into your facial features. A more personal approach to grooming.</p>
      </section>

      <form className="atelier-studio" action={formAction} onSubmit={validateSubmit}>
        <input
          ref={fileInputRef}
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          className="atelier-file-input"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) chooseFile(file);
          }}
        />

        <div className="atelier-chambers">
          <PortraitChamber
            kicker="Portrait Analysis"
            analyzing={pendingPortrait}
            live={Boolean(previewUrl)}
          >
            <FaceAtelierStage portrait="female" analyzing={pendingPortrait} />
            {previewUrl ? (
              <div className="atelier-feed">
                <Image
                  src={previewUrl}
                  alt="Selected face photo preview"
                  fill
                  sizes="(max-width: 900px) 100vw, 42vw"
                  unoptimized
                />
              </div>
            ) : null}
            <div className="atelier-chamber-actions">
              <button
                className="face-upload-control"
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                {selectedFile ? "Replace photo" : "Upload a Photo"}
              </button>
              {previewUrl ? (
                <button className="face-text-button" type="button" onClick={removePhoto} disabled={busy}>
                  Remove photo
                </button>
              ) : null}
            </div>
          </PortraitChamber>

          <PortraitChamber
            kicker="Live Analysis"
            analyzing={activeLiveScanning || savingLive}
            live={Boolean(stream)}
          >
            <FaceAtelierStage portrait="male" analyzing={activeLiveScanning || savingLive} />
            <video
              ref={videoRef}
              className={stream ? "atelier-feed-video" : "atelier-hidden-video"}
              autoPlay
              muted
              playsInline
              aria-label={stream ? "Live camera preview" : undefined}
              aria-hidden={stream ? undefined : true}
            />
            {liveBadgeText ? (
              <div
                className={`atelier-live-status${liveResult && !livePaused ? " is-detected" : ""}`}
                role="status"
                aria-live="polite"
              >
                <span
                  className={`atelier-live-dot${activeLiveScanning ? " is-active" : ""}`}
                  aria-hidden="true"
                />
                <span>{liveBadgeText}</span>
              </div>
            ) : null}
            <div className="atelier-chamber-actions">
              {stream ? (
                <>
                  <button
                    className="face-secondary-button"
                    type="button"
                    onClick={saveLiveResult}
                    disabled={busy || !consented}
                  >
                    {savingLive ? "Saving…" : "Save live result"}
                  </button>
                  <button
                    className="face-secondary-button"
                    type="button"
                    onClick={() => {
                      setCameraError(undefined);
                      setLivePaused((paused) => !paused);
                    }}
                    disabled={busy || !consented}
                  >
                    {livePaused ? "Resume scan" : "Pause scan"}
                  </button>
                  <button
                    className="face-secondary-button"
                    type="button"
                    onClick={() => void capturePhoto()}
                    disabled={busy}
                  >
                    Take photo
                  </button>
                  <button
                    className="face-secondary-button"
                    type="button"
                    disabled={busy}
                    onClick={() => void startCamera(facingMode === "user" ? "environment" : "user")}
                  >
                    {facingMode === "user" ? "Rear camera" : "Front camera"}
                  </button>
                  <button
                    className="face-text-button"
                    type="button"
                    onClick={stopCamera}
                    disabled={busy}
                  >
                    Close camera
                  </button>
                </>
              ) : (
                <button
                  className="face-secondary-button"
                  type="button"
                  onClick={() => void startCamera()}
                  disabled={busy}
                >
                  Use Camera
                </button>
              )}
            </div>
          </PortraitChamber>
        </div>

        <div className="atelier-cards">
          <section className="atelier-card">
            <div className="atelier-card-title">
              <ShieldIcon />
              <h2>Consent</h2>
            </div>
            <label className="face-consent">
              <input
                type="checkbox"
                name="consent"
                value="true"
                checked={consented}
                onChange={(event) => {
                  setConsented(event.target.checked);
                  if (event.target.checked) {
                    setClientError(undefined);
                    setCameraError(undefined);
                  }
                }}
                disabled={busy}
              />
              <span>
                I agree to let Trimmer temporarily process my photo or live camera frames to analyze
                my face shape. No images are saved.
              </span>
            </label>
            {selectedFile ? <p className="face-selected-file">Selected portrait: {selectedFile.name}</p> : null}
            {stream && !consented ? (
              <p className="face-selected-file">
                Camera is ready — check Consent above to start live AI face-shape scanning.
              </p>
            ) : null}
            {cameraError ? <p className="face-error" role="alert">{cameraError}</p> : null}
            {clientError ? <p className="face-error" role="alert">{clientError}</p> : null}
            {activeFeedback?.error ? <p className="face-error" role="alert">{activeFeedback.error}</p> : null}
            {activeFeedback?.message ? <p className="face-success" role="status">{activeFeedback.message}</p> : null}
            <button
              className="face-submit-button"
              type="submit"
              disabled={busy || !selectedFile || !consented}
            >
              {pendingPortrait ? "Analyzing…" : "Analyze Portrait"}
            </button>
          </section>

          <aside className="atelier-card atelier-result" aria-live="polite">
            <div className="atelier-card-title">
              <FaceShapeIcon />
              <h2>{showingLiveReading ? "Live AI Face Shape" : "Your Saved Face Shape"}</h2>
            </div>
            {displayedShape ? (
              <div className="atelier-shape-reading">
                <FaceShapeSilhouette shape={displayedShape} />
                <div>
                  <p className="face-shape-name">{displayedShape}</p>
                  {showingLiveReading ? (
                    <p className="face-analysis-date">
                      Live reading from camera ({liveResult?.landmarksDetected ?? 468} landmarks) — click
                      {" "}<strong>Save live result</strong> to update your profile.
                    </p>
                  ) : resultDate ? (
                    <p className="face-analysis-date">
                      Last analyzed {new Date(resultDate).toLocaleDateString()}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="face-analysis-help">
                Upload a portrait or turn on your camera with Consent checked to see your AI face
                shape.
              </p>
            )}
            {activeAnalysis?.measurements ? (
              <dl className="face-measurements" aria-label="Facial proportion measurements">
                <div>
                  <dt>Length / Cheekbone</dt>
                  <dd>{activeAnalysis.measurements.faceLengthToCheekboneWidth.toFixed(2)}×</dd>
                </div>
                <div>
                  <dt>Forehead / Cheekbone</dt>
                  <dd>{activeAnalysis.measurements.foreheadToCheekboneWidth.toFixed(2)}×</dd>
                </div>
                <div>
                  <dt>Jaw / Cheekbone</dt>
                  <dd>{activeAnalysis.measurements.jawToCheekboneWidth.toFixed(2)}×</dd>
                </div>
                <div>
                  <dt>Eye Span / Cheekbone</dt>
                  <dd>{activeAnalysis.measurements.eyeSpanToCheekboneWidth.toFixed(2)}×</dd>
                </div>
              </dl>
            ) : null}
            <div className="face-shapes-list" role="list">
              {faceShapes.map((item) => {
                const selected = displayedShape === item.shape;
                return (
                  <article
                    key={item.shape}
                    role="listitem"
                    className={`face-shape-card${selected ? " is-detected" : ""}`}
                    aria-current={selected ? "true" : undefined}
                  >
                    <FaceShapeSilhouette shape={item.shape} />
                    <div>
                      <strong>{item.shape}</strong>
                      <span>{item.note}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          </aside>
        </div>
      </form>
    </div>
  );
}

function PortraitChamber({
  kicker,
  analyzing,
  live,
  children,
}: {
  kicker: string;
  analyzing: boolean;
  live: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`atelier-chamber${analyzing ? " is-analyzing" : ""}${live ? " is-live" : ""}`}>
      <p className="atelier-chamber-kicker">{kicker}</p>
      {children}
      {live ? null : <LandmarkOverlay />}
      <span className="atelier-scan-beam" aria-hidden="true" />
    </section>
  );
}

function LandmarkOverlay() {
  return (
    <svg className="atelier-landmarks" viewBox="0 0 120 160" aria-hidden="true">
      <g fill="none" stroke="#d4a07a" strokeWidth="0.7" opacity="0.55">
        <path d="M38 58 L82 58" />
        <path d="M44 70 L76 70" />
        <path d="M60 48 L60 92" />
        <path d="M42 92 L78 92" />
        <path d="M48 108 L72 108" />
        <path d="M38 58 L28 86 L48 108 L60 124 L72 108 L92 86 L82 58" />
      </g>
      {[
        [38, 58], [82, 58], [44, 70], [76, 70], [60, 48], [60, 78], [60, 92],
        [42, 92], [78, 92], [48, 108], [72, 108], [60, 124], [28, 86], [92, 86],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill="#f0d5a8" />
      ))}
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" className="atelier-card-icon" aria-hidden="true">
      <path d="M12 3 5 6.2v5.3c0 4.2 2.9 7.9 7 8.9 4.1-1 7-4.7 7-8.9V6.2L12 3Z" />
      <path d="M9 12.1 11 14l4-4.2" />
    </svg>
  );
}

function FaceShapeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="atelier-card-icon" aria-hidden="true">
      <path d="M12 3.5c-3.6 0-6.2 3.2-6.2 7.2 0 4.4 2.4 8.2 6.2 9.3 3.8-1.1 6.2-4.9 6.2-9.3 0-4-2.6-7.2-6.2-7.2Z" />
    </svg>
  );
}

function FaceShapeSilhouette({ shape }: { shape: FaceShape }) {
  const paths: Record<FaceShape, string> = {
    Oval: "M18 8 C10 8 6 18 6 28 C6 42 11 52 18 56 C25 52 30 42 30 28 C30 18 26 8 18 8Z",
    Round: "M18 10 C11 10 7 16 7 26 C7 40 11 52 18 54 C25 52 29 40 29 26 C29 16 25 10 18 10Z",
    Square: "M9 12 C9 9 12 8 18 8 C24 8 27 9 27 12 L27 46 C27 51 24 54 18 54 C12 54 9 51 9 46Z",
    Heart: "M18 8 C11 8 7 14 8 22 C10 30 14 42 18 56 C22 42 26 30 28 22 C29 14 25 8 18 8Z",
    Diamond: "M18 7 L28 26 L18 56 L8 26Z",
    Oblong: "M18 6 C12 6 9 14 9 28 C9 46 12 56 18 58 C24 56 27 46 27 28 C27 14 24 6 18 6Z",
  };

  return (
    <svg viewBox="0 0 36 64" className="face-shape-silhouette" aria-hidden="true">
      <path d={paths[shape]} />
    </svg>
  );
}
