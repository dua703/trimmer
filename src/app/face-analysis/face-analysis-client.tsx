"use client";

import Image from "next/image";
import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { analyzeFaceShape } from "@/app/actions/face-analysis";
import type { FaceAnalysisResult, FaceShape } from "@/lib/face-analysis";

const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
const maxBytes = 5 * 1024 * 1024;
const measurements: Array<{ key: keyof FaceAnalysisResult["measurements"]; label: string }> = [
  { key: "faceLengthToCheekboneWidth", label: "Face length / cheekbone width" },
  { key: "foreheadToCheekboneWidth", label: "Forehead / cheekbone width" },
  { key: "jawToCheekboneWidth", label: "Jaw / cheekbone width" },
  { key: "eyeSpanToCheekboneWidth", label: "Eye span / cheekbone width" },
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
    setPreviewUrl(undefined);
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
    setPreviewUrl(URL.createObjectURL(file));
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
      return;
    }
    setClientError(undefined);
  }

  const result = state?.faceAnalysis;
  const resultDate = result?.analyzedAt || analyzedAt;

  return (
    <div className="face-analysis-content">
      <section className="face-analysis-intro">
        <p className="face-analysis-eyebrow">Module 4 · AI face analysis</p>
        <h1>Discover your face shape</h1>
        <p>
          Upload a clear, front-facing photo or capture one with your camera. We detect facial
          landmarks and estimate your face shape to personalize future style recommendations.
        </p>
      </section>

      <div className="face-analysis-grid">
        <form className="face-analysis-card" action={formAction} onSubmit={validateSubmit}>
          <h2>Choose a face photo</h2>
          <p className="face-analysis-help">
            Use even lighting, look straight at the camera, and keep your forehead, cheeks, jaw,
            and chin visible.
          </p>

          <div className="face-photo-stage">
            {stream ? (
              <video ref={videoRef} autoPlay muted playsInline aria-label="Live camera preview" />
            ) : previewUrl ? (
              <Image
                src={previewUrl}
                alt="Selected face photo preview"
                fill
                sizes="(max-width: 780px) 100vw, 55vw"
                unoptimized
              />
            ) : (
              <div className="face-photo-placeholder" aria-hidden="true">
                <FaceOutline />
                <span>Your photo preview will appear here</span>
              </div>
            )}
          </div>

          <div className="face-photo-controls">
            <label className="face-upload-control">
              <span>{selectedFile ? "Choose another photo" : "Upload a photo"}</span>
              <input
                ref={fileInputRef}
                name="image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="user"
                disabled={pending}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) chooseFile(file);
                }}
              />
            </label>
            {stream ? (
              <>
                <button className="face-secondary-button" type="button" onClick={capturePhoto} disabled={pending}>
                  Capture photo
                </button>
                <button className="face-text-button" type="button" onClick={stopCamera} disabled={pending}>
                  Stop camera
                </button>
              </>
            ) : (
              <button className="face-secondary-button" type="button" onClick={startCamera} disabled={pending}>
                Use camera
              </button>
            )}
          </div>
          {selectedFile && <p className="face-selected-file">Selected: {selectedFile.name}</p>}
          {cameraError && <p className="face-error" role="alert">{cameraError}</p>}
          {clientError && <p className="face-error" role="alert">{clientError}</p>}

          <label className="face-consent">
            <input type="checkbox" name="consent" value="true" required disabled={pending} />
            <span>
              I consent to temporarily processing this photo for face analysis. The photo will not
              be saved.
            </span>
          </label>

          <button className="face-submit-button" type="submit" disabled={pending || !selectedFile}>
            {pending ? "Analyzing your photo…" : "Analyze and save my face shape"}
          </button>
          {state?.error && <p className="face-error" role="alert">{state.error}</p>}
          {state?.message && <p className="face-success" role="status">{state.message}</p>}
          <p className="face-privacy-note">
            JPEG, PNG, or WebP · 5 MB maximum · one face per photo. Landmark proportions are
            estimates, not an identity check or a medical assessment.
          </p>
        </form>

        <aside className="face-analysis-card face-result-card" aria-live="polite">
          <p className="face-analysis-eyebrow">Your profile result</p>
          <h2>{result ? "Analysis complete" : "Your saved face shape"}</h2>
          {(result?.shape || savedShape) ? (
            <>
              <p className="face-shape-name">{result?.shape || savedShape}</p>
              <p className="face-analysis-help">
                {result
                  ? `Detected ${result.landmarksDetected} facial landmarks and compared your facial proportions.`
                  : "This result is saved in your grooming profile for future recommendations."}
              </p>
              {result && (
                <dl className="face-measurements">
                  {measurements.map(({ key, label }) => (
                    <div key={key}>
                      <dt>{label}</dt>
                      <dd>{result.measurements[key].toFixed(2)}×</dd>
                    </div>
                  ))}
                </dl>
              )}
              {resultDate && (
                <p className="face-analysis-date">
                  Last analyzed {new Date(resultDate).toLocaleDateString()}
                </p>
              )}
            </>
          ) : (
            <p className="face-analysis-help">
              Your result will appear here and be saved to your profile after analysis.
            </p>
          )}
          <div className="face-shapes-list">
            <span>Oval</span><span>Round</span><span>Square</span>
            <span>Heart</span><span>Diamond</span><span>Oblong</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

function FaceOutline() {
  return (
    <svg viewBox="0 0 120 140" aria-hidden="true">
      <path d="M60 12c-24 0-40 19-40 46 0 34 17 64 40 72 23-8 40-38 40-72 0-27-16-46-40-46Z" />
      <path d="M43 61h2m30 0h2M48 91c7 5 17 5 24 0" />
      <path d="M19 54h20m42 0h20M60 20v16m0 42v4" />
    </svg>
  );
}
