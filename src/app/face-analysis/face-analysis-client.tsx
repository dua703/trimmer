"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useActionState, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { analyzeFaceShape } from "@/app/actions/face-analysis";
import type { FaceShape } from "@/lib/face-analysis";

const FaceAtelierStage = dynamic(
  () => import("./face-atelier-stage").then((mod) => mod.FaceAtelierStage),
  {
    ssr: false,
    loading: () => <div className="atelier-stage atelier-stage-boot">Loading…</div>,
  },
);

const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
const maxBytes = 5 * 1024 * 1024;
const faceShapes: Array<{ shape: FaceShape; note: string }> = [
  { shape: "Oval", note: "Balanced length and width" },
  { shape: "Round", note: "Soft, equal contours" },
  { shape: "Square", note: "Defined jaw and brow" },
  { shape: "Heart", note: "Wider brow, tapered chin" },
  { shape: "Diamond", note: "Cheekbones as the widest line" },
  { shape: "Oblong", note: "Elongated, refined length" },
];

export function FaceAnalysisClient({
  savedShape,
  analyzedAt,
}: {
  savedShape: FaceShape | null;
  analyzedAt: string | null;
}) {
  const [state, formAction, pending] = useActionState(analyzeFaceShape, undefined);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string>();
  const [clientError, setClientError] = useState<string>();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
    return () => stream?.getTracks().forEach((track) => track.stop());
  }, [stream]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (state?.faceAnalysis) {
      router.refresh();
    }
  }, [state?.faceAnalysis, router]);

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
    setSelectedFile(file);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
    setStream(null);
    if (fileInputRef.current) {
      const transfer = new DataTransfer();
      transfer.items.add(file);
      fileInputRef.current.files = transfer.files;
    }
  }

  async function startCamera() {
    setCameraError(undefined);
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

  function stopCamera() {
    setStream(null);
  }

  async function capturePhoto() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError("Wait for the camera preview before taking a photo.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError("The camera image could not be captured. Upload a photo instead.");
      return;
    }
    context.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) {
      setCameraError("The camera image could not be captured. Upload a photo instead.");
      return;
    }
    chooseFile(new File([blob], `face-photo-${Date.now()}.jpg`, { type: "image/jpeg" }));
  }

  function validateSubmit(event: FormEvent<HTMLFormElement>) {
    if (!selectedFile) {
      event.preventDefault();
      setClientError("Choose or capture a face photo before continuing.");
    } else {
      setClientError(undefined);
    }
  }

  const result = state?.faceAnalysis;
  const resultDate = result?.analyzedAt || analyzedAt;
  const displayedShape = result?.shape || savedShape;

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
          capture="user"
          disabled={pending}
          className="atelier-file-input"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) chooseFile(file);
          }}
        />

        <div className="atelier-chambers">
          <PortraitChamber
            kicker="Portrait Analysis"
            analyzing={pending}
            live={Boolean(previewUrl)}
          >
            <FaceAtelierStage portrait="female" analyzing={pending} />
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
                disabled={pending}
                onClick={() => fileInputRef.current?.click()}
              >
                {selectedFile ? "Replace photo" : "Upload a Photo"}
              </button>
            </div>
          </PortraitChamber>

          <PortraitChamber
            kicker="Live Analysis"
            analyzing={pending}
            live={Boolean(stream)}
          >
            <FaceAtelierStage portrait="male" analyzing={pending} />
            <video
              ref={videoRef}
              className={stream ? "atelier-feed-video" : "atelier-hidden-video"}
              autoPlay
              muted
              playsInline
              aria-label={stream ? "Live camera preview" : undefined}
              aria-hidden={stream ? undefined : true}
            />
            <div className="atelier-chamber-actions">
              {stream ? (
                <>
                  <button className="face-secondary-button" type="button" onClick={capturePhoto} disabled={pending}>
                    Take photo
                  </button>
                  <button className="face-text-button" type="button" onClick={stopCamera} disabled={pending}>
                    Close camera
                  </button>
                </>
              ) : (
                <button className="face-secondary-button" type="button" onClick={startCamera} disabled={pending}>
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
              <input type="checkbox" name="consent" value="true" required disabled={pending} />
              <span>
                I agree to let Trimmer temporarily process my photo to analyze my face shape. My
                photo will not be saved.
              </span>
            </label>
            {selectedFile ? <p className="face-selected-file">Selected: {selectedFile.name}</p> : null}
            {cameraError ? <p className="face-error" role="alert">{cameraError}</p> : null}
            {clientError ? <p className="face-error" role="alert">{clientError}</p> : null}
            {state?.error ? <p className="face-error" role="alert">{state.error}</p> : null}
            {state?.message ? <p className="face-success" role="status">{state.message}</p> : null}
            <button className="face-submit-button" type="submit" disabled={pending || !selectedFile}>
              {pending ? "Analyzing…" : "Analyze My Face"}
            </button>
          </section>

          <aside className="atelier-card atelier-result" aria-live="polite">
            <div className="atelier-card-title">
              <FaceShapeIcon />
              <h2>Your Saved Face Shape</h2>
            </div>
            {displayedShape ? (
              <div className="atelier-shape-reading">
                <FaceShapeSilhouette shape={displayedShape} />
                <div>
                  <p className="face-shape-name">{displayedShape}</p>
                  {resultDate ? (
                    <p className="face-analysis-date">
                      Last analyzed {new Date(resultDate).toLocaleDateString()}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="face-analysis-help">Your face shape will appear here after analysis.</p>
            )}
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
