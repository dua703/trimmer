"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { submitExpertEnquiry } from "@/app/actions/expert";
import type { FaceShape } from "@/lib/face-analysis";

type StudioSection = "studio" | "favorites" | "expert";
type FacingMode = "user" | "environment";
type LookKind = "hair" | "beard";

type StyleLook = {
  id: string;
  kind: LookKind;
  title: string;
  note: string;
  tags: string[];
  image: string;
};

type FavoriteLook = StyleLook & { savedAt: string };

type VisualOption = { id: string; label: string; image: string };

const sectionItems: Array<{ id: StudioSection; label: string }> = [
  { id: "studio", label: "Style Studio" },
  { id: "favorites", label: "My Favorites" },
  { id: "expert", label: "Grooming Expert" },
];

const faceShapeNotes: Record<FaceShape, string> = {
  Oval: "Balanced length and width",
  Round: "Soft, equal contours",
  Square: "Defined jaw and brow",
  Heart: "Wider brow, tapered chin",
  Diamond: "Cheekbones as the widest line",
  Oblong: "Elongated, refined length",
};

const faceShapeImages: Record<FaceShape, string> = {
  Oval: "/style-studio/face-oval.jpg",
  Round: "/style-studio/face-round.jpg",
  Square: "/style-studio/face-square.jpg",
  Heart: "/style-studio/face-heart.jpg",
  Diamond: "/style-studio/face-diamond.jpg",
  Oblong: "/style-studio/face-oblong.jpg",
};

const hairTypeOptions: VisualOption[] = [
  { id: "straight", label: "Straight", image: "/style-studio/type-straight.jpg" },
  { id: "wavy", label: "Wavy", image: "/style-studio/type-wavy.jpg" },
  { id: "curly", label: "Curly", image: "/style-studio/type-curly.jpg" },
  { id: "coily", label: "Coily", image: "/style-studio/type-coily.jpg" },
  { id: "unsure", label: "Unsure", image: "/style-studio/atelier-stage.jpg" },
];

const hairLengthOptions: VisualOption[] = [
  { id: "short", label: "Short", image: "/style-studio/length-short.jpg" },
  { id: "medium", label: "Medium", image: "/style-studio/length-medium.jpg" },
  { id: "long", label: "Long", image: "/style-studio/length-long.jpg" },
];

const densityOptions: VisualOption[] = [
  { id: "fine", label: "Fine", image: "/style-studio/density-fine.jpg" },
  { id: "medium", label: "Medium", image: "/style-studio/density-medium.jpg" },
  { id: "thick", label: "Thick", image: "/style-studio/density-thick.jpg" },
];

const hairStyleOptions: VisualOption[] = [
  { id: "textured crop", label: "Textured crop", image: "/style-studio/hair-crop.jpg" },
  { id: "side part", label: "Side part", image: "/style-studio/hair-part.jpg" },
  { id: "soft waves", label: "Soft waves", image: "/style-studio/hair-waves.jpg" },
  { id: "defined curls", label: "Defined curls", image: "/style-studio/hair-curls.jpg" },
  { id: "undercut", label: "Undercut", image: "/style-studio/hair-under.jpg" },
];

const beardStyleOptions: VisualOption[] = [
  { id: "clean", label: "Clean", image: "/style-studio/beard-clean.jpg" },
  { id: "stubble", label: "Stubble", image: "/style-studio/beard-stub.jpg" },
  { id: "short boxed", label: "Short boxed", image: "/style-studio/beard-box.jpg" },
  { id: "full", label: "Full", image: "/style-studio/beard-full.jpg" },
];

const beardGrowthOptions: VisualOption[] = [
  { id: "slow", label: "Slow", image: "/style-studio/growth-slow.jpg" },
  { id: "moderate", label: "Moderate", image: "/style-studio/growth-moderate.jpg" },
  { id: "fast", label: "Fast", image: "/style-studio/growth-fast.jpg" },
];

const styleCatalog: StyleLook[] = [
  { id: "hair-crop", kind: "hair", title: "Textured crop", note: "Short, matte texture through the top.", tags: ["short", "straight", "wavy", "thick", "textured crop"], image: "/style-studio/hair-crop.jpg" },
  { id: "hair-part", kind: "hair", title: "Classic side part", note: "A neat part with medium length on top.", tags: ["medium", "straight", "wavy", "fine", "side part"], image: "/style-studio/hair-part.jpg" },
  { id: "hair-waves", kind: "hair", title: "Soft waves", note: "Medium-to-long length with a loose wave.", tags: ["medium", "long", "wavy", "soft waves"], image: "/style-studio/hair-waves.jpg" },
  { id: "hair-curls", kind: "hair", title: "Defined curls", note: "Shape that follows a coily or curly pattern.", tags: ["medium", "long", "curly", "coily", "defined curls"], image: "/style-studio/hair-curls.jpg" },
  { id: "hair-under", kind: "hair", title: "Undercut", note: "Shorter sides with a fuller top.", tags: ["short", "medium", "straight", "thick", "undercut"], image: "/style-studio/hair-under.jpg" },
  { id: "beard-clean", kind: "beard", title: "Clean shave", note: "A smooth finish with a defined hairline.", tags: ["clean", "slow"], image: "/style-studio/beard-clean.jpg" },
  { id: "beard-stub", kind: "beard", title: "Even stubble", note: "Short, even growth around the jaw.", tags: ["stubble", "slow", "moderate"], image: "/style-studio/beard-stub.jpg" },
  { id: "beard-box", kind: "beard", title: "Short boxed beard", note: "Cheek line and neckline kept tight.", tags: ["short boxed", "moderate", "fast", "medium", "thick"], image: "/style-studio/beard-box.jpg" },
  { id: "beard-full", kind: "beard", title: "Full beard", note: "Longer coverage shaped at the edges.", tags: ["full", "fast", "thick"], image: "/style-studio/beard-full.jpg" },
];

const specialities = [
  { id: "Hairstyle consultation", title: "Hairstyle consultation", copy: "Haircut and finish.", image: "/style-studio/hair-part.jpg" },
  { id: "Beard styling", title: "Beard styling", copy: "Lines and density.", image: "/style-studio/beard-box.jpg" },
  { id: "Face-shape-based grooming", title: "Face-shape-based grooming", copy: "Using a saved face shape.", image: "/style-studio/face-oval.jpg" },
];

const FAVORITES_KEY = "trimmer-style-studio-favorites";
const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
const maxBytes = 5 * 1024 * 1024;
const faceShapes: FaceShape[] = ["Oval", "Round", "Square", "Heart", "Diamond", "Oblong"];

function stopTracks(media: MediaStream | null | undefined) {
  media?.getTracks().forEach((track) => track.stop());
}

export function StyleStudioClient({
  faceShape,
  analyzedAt,
  hairType,
  beardStyle,
}: {
  faceShape: FaceShape | null;
  analyzedAt: string | null;
  hairType: string;
  beardStyle: string;
}) {
  const [section, setSection] = useState<StudioSection>("studio");
  const [menuOpen, setMenuOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<FacingMode>("user");
  const [cameraError, setCameraError] = useState<string>();
  const [photoError, setPhotoError] = useState<string>();
  const [hairTypeSel, setHairTypeSel] = useState(hairType || "");
  const [hairLength, setHairLength] = useState("");
  const [hairDensity, setHairDensity] = useState("");
  const [preferredStyle, setPreferredStyle] = useState("");
  const [beardStyleSel, setBeardStyleSel] = useState(beardStyle || "");
  const [beardDensity, setBeardDensity] = useState("");
  const [beardGrowthSel, setBeardGrowthSel] = useState("");
  const [generated, setGenerated] = useState(false);
  const [looks, setLooks] = useState<StyleLook[]>([]);
  const [references, setReferences] = useState<Record<string, string>>({});
  const [favorites, setFavorites] = useState<FavoriteLook[]>([]);
  const [expert, setExpert] = useState({
    name: "",
    email: "",
    note: "",
    topics: [] as string[],
    look: null as StyleLook | null,
  });
  const [expertErrors, setExpertErrors] = useState<Record<string, string>>({});
  const [expertSaved, setExpertSaved] = useState(false);
  const [expertSending, setExpertSending] = useState(false);
  const [expertSubmitError, setExpertSubmitError] = useState<string>();
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareError, setCompareError] = useState<string>();
  const [compareOpen, setCompareOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const prefsReady = Boolean(
    hairTypeSel && hairLength && hairDensity && preferredStyle && beardStyleSel && beardDensity && beardGrowthSel,
  );
  const canGenerate = Boolean(previewUrl) && prefsReady;
  const liveOnStage = Boolean(stream);
  const hairLooks = looks.filter((look) => look.kind === "hair");
  const beardLooks = looks.filter((look) => look.kind === "beard");
  const hairPrefs = [hairTypeSel, hairLength, hairDensity, preferredStyle];
  const beardPrefs = [beardStyleSel, beardDensity, beardGrowthSel];
  const compareLooks = compareIds
    .map((id) => looks.find((look) => look.id === id))
    .filter((look): look is StyleLook => Boolean(look));

  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      if (!raw) return;
      const stored = JSON.parse(raw) as FavoriteLook[];
      setFavorites(
        stored.map((item) => {
          const catalog = styleCatalog.find((look) => look.id === item.id);
          return catalog ? { ...catalog, savedAt: item.savedAt } : item;
        }),
      );
    } catch {
      setFavorites([]);
    }
  }, []);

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

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => () => {
    Object.values(references).forEach((url) => URL.revokeObjectURL(url));
  }, [references]);

  function closeCamera() {
    stopTracks(streamRef.current);
    streamRef.current = null;
    setStream(null);
  }

  function showSection(next: StudioSection) {
    if (next !== "studio") closeCamera();
    setSection(next);
    setMenuOpen(false);
  }

  function persistFavorites(next: FavoriteLook[]) {
    setFavorites(next);
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  }

  function chooseFile(file: File) {
    if (!allowedTypes.includes(file.type)) {
      setPhotoError("Choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size === 0 || file.size > maxBytes) {
      setPhotoError("Choose a non-empty image no larger than 5 MB.");
      return;
    }
    setPhotoError(undefined);
    setCameraError(undefined);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
    closeCamera();
    setGenerated(false);
    setCompareOpen(false);
  }

  function removePhoto() {
    setPhotoError(undefined);
    setCameraError(undefined);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return undefined;
    });
    if (fileRef.current) fileRef.current.value = "";
    closeCamera();
    setGenerated(false);
    setCompareOpen(false);
  }

  async function startCamera(mode: FacingMode = facingMode) {
    setCameraError(undefined);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera capture is not available in this browser. Upload a photo instead.");
      return;
    }
    stopTracks(streamRef.current);
    streamRef.current = null;
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: mode } },
      });
      streamRef.current = next;
      setFacingMode(mode);
      setStream(next);
    } catch {
      streamRef.current = null;
      setStream(null);
      setCameraError("Camera access was unavailable. Check browser permission or upload a photo.");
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
    try {
      await video.play();
    } catch {
      setCameraError("Camera preview could not start. Try again or upload a photo.");
      return;
    }
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth === 0) {
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error("timeout")), 4000);
        const ready = () => {
          if (video.videoWidth > 0) {
            window.clearTimeout(timer);
            video.removeEventListener("loadeddata", ready);
            resolve();
          }
        };
        video.addEventListener("loadeddata", ready);
        if (video.videoWidth > 0) ready();
      }).catch(() => undefined);
    }
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) {
      setCameraError("Wait for the camera preview before taking a photo.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError("The camera image could not be captured. Upload a photo instead.");
      return;
    }
    if (facingMode === "user") {
      context.translate(width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) {
      setCameraError("The camera image could not be captured. Upload a photo instead.");
      return;
    }
    chooseFile(new File([blob], `studio-photo-${Date.now()}.jpg`, { type: "image/jpeg" }));
  }

  function generateLooks() {
    if (!canGenerate) return;
    const tags = [hairTypeSel, hairLength, hairDensity, preferredStyle, beardStyleSel, beardDensity, beardGrowthSel];
    const matched = styleCatalog.filter((look) => look.tags.some((tag) => tags.includes(tag)));
    const nextLooks = matched.length ? matched : styleCatalog.slice(0, 4);
    const nextIds = new Set(nextLooks.map((look) => look.id));
    setLooks(nextLooks);
    setGenerated(true);
    setCompareIds((current) => current.filter((id) => nextIds.has(id)));
    setCompareOpen(false);
    setCompareError(undefined);
    window.requestAnimationFrame(() => {
      document.getElementById("ss-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function askExpert(look: StyleLook) {
    const topic = look.kind === "hair" ? "Hairstyle consultation" : "Beard styling";
    setExpert((current) => ({
      ...current,
      look,
      topics: current.topics.includes(topic) ? current.topics : [...current.topics, topic],
      note: current.note.trim() || `I would like advice on ${look.title}.`,
    }));
    setExpertSaved(false);
    setExpertSubmitError(undefined);
    showSection("expert");
  }

  function toggleCompare(look: StyleLook) {
    setCompareError(undefined);
    setCompareOpen(false);
    setCompareIds((current) => {
      if (current.includes(look.id)) {
        return current.filter((id) => id !== look.id);
      }
      if (current.length >= 3) {
        setCompareError("Select up to 3 styles.");
        return current;
      }
      const first = looks.find((item) => item.id === current[0]);
      if (first && first.kind !== look.kind) {
        setCompareError("Compare within one category.");
        return current;
      }
      return [...current, look.id];
    });
  }

  function toggleFavorite(look: StyleLook) {
    const exists = favorites.some((item) => item.id === look.id);
    persistFavorites(
      exists
        ? favorites.filter((item) => item.id !== look.id)
        : [...favorites, { ...look, savedAt: new Date().toISOString() }],
    );
  }

  function setReference(id: string, file?: File) {
    if (!file) return;
    if (!allowedTypes.includes(file.type) || file.size > maxBytes) return;
    setReferences((current) => {
      if (current[id]) URL.revokeObjectURL(current[id]);
      return { ...current, [id]: URL.createObjectURL(file) };
    });
  }

  function toggleTopic(topic: string) {
    setExpert((current) => ({
      ...current,
      topics: current.topics.includes(topic)
        ? current.topics.filter((item) => item !== topic)
        : [...current.topics, topic],
    }));
  }

  async function submitExpert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (!expert.name.trim()) errors.name = "Enter a name so the stylist can address the request.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(expert.email.trim())) errors.email = "Enter a valid email address.";
    if (expert.topics.length === 0) errors.topics = "Choose at least one speciality.";
    if (expert.note.trim().length < 12) errors.note = "Add a short note (at least 12 characters).";
    setExpertErrors(errors);
    setExpertSaved(false);
    setExpertSubmitError(undefined);
    if (Object.keys(errors).length) {
      return;
    }
    setExpertSending(true);
    const result = await submitExpertEnquiry({
      name: expert.name.trim(),
      email: expert.email.trim(),
      note: expert.note.trim(),
      topics: expert.topics,
      ...(expert.look
        ? {
            recommendation: {
              id: expert.look.id,
              title: expert.look.title,
              kind: expert.look.kind,
            },
          }
        : {}),
    });
    setExpertSending(false);
    if (!result.delivered) {
      setExpertSubmitError(result.error || "The enquiry email could not be sent. Try again later.");
      return;
    }
    setExpertSaved(true);
  }

  const stageFallback = previewUrl || "/style-studio/atelier-stage.jpg";

  return (
    <div className={`profile-layout ss-shell${menuOpen ? " menu-open" : ""}`}>
      {menuOpen && (
        <button className="profile-sidebar-backdrop" type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
      )}
      <aside className="profile-sidebar" aria-label="Style Studio sections">
        <div className="profile-brand">
          <p className="brand-name">Trimmer</p>
          <p className="profile-brand-kicker">Style Studio</p>
        </div>
        <nav className="profile-sidebar-nav" id="profile-sidebar-nav">
          {sectionItems.map((item) => (
            <button
              key={item.id}
              className={`profile-sidebar-link${section === item.id ? " active" : ""}`}
              type="button"
              aria-current={section === item.id ? "page" : undefined}
              onClick={() => showSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="profile-main style-studio-main">
        <div className="ss-depth" aria-hidden="true">
          <span className="ss-orb ss-orb-a" />
          <span className="ss-orb ss-orb-b" />
          <span className="ss-orb ss-orb-c" />
        </div>
        <header className="profile-mobile-bar">
          <div className="profile-brand">
            <p className="brand-name">Trimmer</p>
            <p className="profile-brand-kicker">Style Studio</p>
          </div>
          <button
            className="secondary-button"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="profile-sidebar-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </header>

        <div className="ss-workspace">
          {section === "studio" && (
            <section className="ss-scene">
              <header className="ss-scene-copy">
                <p className="eyebrow">Style Studio</p>
                <h2>Find your next signature look.</h2>
                <p className="form-intro">Add a photo, check your saved face shape, choose hair and beard references, then generate.</p>
              </header>
              <input
                ref={fileRef}
                className="style-studio-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) chooseFile(file);
                }}
              />
              <div className="ss-studio-board">
                <div className="ss-studio-inputs">
                  <div className={`ss-stage-frame${liveOnStage ? " is-live" : ""}${previewUrl ? " is-filled" : ""}`}>
                    <p className="ss-kicker">Photo</p>
                    <p className="ss-live-pill">{liveOnStage ? "Live camera" : previewUrl ? "Photo ready" : "No photo yet"}</p>
                    <div className="ss-stage-well">
                      <video
                        ref={videoRef}
                        className="ss-stage-media is-camera"
                        hidden={!liveOnStage}
                        autoPlay
                        muted
                        playsInline
                        aria-label={liveOnStage ? "Live camera preview" : undefined}
                        aria-hidden={liveOnStage ? undefined : true}
                      />
                      {!liveOnStage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="ss-stage-media" src={stageFallback} alt={previewUrl ? "Selected portrait preview" : ""} />
                      ) : null}
                      <span className="ss-guide" aria-hidden="true" />
                      {liveOnStage ? <span className="ss-scan" aria-hidden="true" /> : null}
                    </div>
                    <div className="ss-photo-actions">
                      <button className="ss-ghost" type="button" onClick={() => fileRef.current?.click()}>
                        {previewUrl ? "Replace photo" : "Upload a photo"}
                      </button>
                      {stream ? (
                        <>
                          <button className="ss-cta" type="button" onClick={() => void capturePhoto()}>Take photo</button>
                          <button className="ss-ghost" type="button" onClick={() => void startCamera(facingMode === "user" ? "environment" : "user")}>
                            {facingMode === "user" ? "Rear camera" : "Front camera"}
                          </button>
                          <button className="ss-text" type="button" onClick={closeCamera}>Close camera</button>
                        </>
                      ) : (
                        <button className="ss-ghost" type="button" onClick={() => void startCamera()}>
                          {previewUrl ? "Retake photo" : "Use camera"}
                        </button>
                      )}
                      {previewUrl ? (
                        <button className="ss-text" type="button" onClick={removePhoto}>Remove photo</button>
                      ) : null}
                    </div>
                    {photoError ? <p className="form-error" role="alert">{photoError}</p> : null}
                    {cameraError ? <p className="form-error" role="alert">{cameraError}</p> : null}
                  </div>

                  <div className="ss-compact-card">
                    <p className="ss-kicker">Saved face shape</p>
                    {faceShape ? (
                      <div className="ss-face-compact">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={faceShapeImages[faceShape]} alt="" />
                        <div>
                          <strong>{faceShape}</strong>
                          <span>{faceShapeNotes[faceShape]}</span>
                          {analyzedAt ? <span>Last analyzed {new Date(analyzedAt).toLocaleDateString()}</span> : null}
                          <Link className="ss-text" href="/face-analysis">Open AI Face Analysis</Link>
                        </div>
                      </div>
                    ) : (
                      <p className="ss-hint">
                        No face shape is saved yet. <Link href="/face-analysis">Open AI Face Analysis</Link>
                      </p>
                    )}
                    <div className="ss-shape-rail" role="list">
                      {faceShapes.map((shape) => (
                        <article key={shape} className={`ss-shape-tile${faceShape === shape ? " selected" : ""}`} role="listitem">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={faceShapeImages[shape]} alt="" />
                          <strong>{shape}</strong>
                        </article>
                      ))}
                    </div>
                  </div>

                  <div className="ss-compact-card">
                    <p className="ss-kicker">Hair preferences</p>
                    <p className="ss-hint">Selections stay in this browser.</p>
                    <VisualGroup label="Hair type" value={hairTypeSel} options={hairTypeOptions} onChange={setHairTypeSel} />
                    <VisualGroup label="Hair length" value={hairLength} options={hairLengthOptions} onChange={setHairLength} />
                    <VisualGroup label="Hair density" value={hairDensity} options={densityOptions} onChange={setHairDensity} />
                    <VisualGroup label="Preferred hairstyle" value={preferredStyle} options={hairStyleOptions} onChange={setPreferredStyle} />
                  </div>

                  <div className="ss-compact-card">
                    <p className="ss-kicker">Beard preferences</p>
                    <VisualGroup label="Beard style" value={beardStyleSel} options={beardStyleOptions} onChange={setBeardStyleSel} />
                    <VisualGroup label="Beard density" value={beardDensity} options={densityOptions} onChange={setBeardDensity} />
                    <VisualGroup label="Beard growth" value={beardGrowthSel} options={beardGrowthOptions} onChange={setBeardGrowthSel} />
                  </div>

                  <div className="ss-compact-card ss-generate-box">
                    <p className="ss-kicker">Generate My Style Edit</p>
                    <p className="ss-hint">A fixed Trimmer catalog, not a live AI result.</p>
                    {generated ? (
                      <>
                        <p className="form-message" role="status">Generate My Style Edit is complete.</p>
                        <p className="ss-hint">These are catalog style previews, not an edited photo of you.</p>
                        <button className="ss-cta ss-cta-hero" type="button" disabled={!canGenerate} onClick={generateLooks}>
                          Regenerate Recommendations
                        </button>
                      </>
                    ) : (
                      <button className="ss-cta ss-cta-hero" type="button" disabled={!canGenerate} onClick={generateLooks}>
                        Generate My Style Edit
                      </button>
                    )}
                    {!canGenerate && (
                      <p className="ss-hint">
                        {!previewUrl ? "Add a photo. " : ""}
                        {!prefsReady ? "Complete hair and beard preferences." : ""}
                      </p>
                    )}
                  </div>
                </div>

                <div className="ss-studio-results" id="ss-results">
                  <p className="ss-kicker">Generated edit</p>
                  {!generated ? (
                    <div className="ss-results-empty">
                      <p>No catalog edit yet. Generate to see hairstyle and beard recommendations.</p>
                    </div>
                  ) : (
                    <>
                      <div className="ss-summary" aria-label="Recommendation summary">
                        <article>
                          <p className="ss-kicker">Face shape</p>
                          <strong>{faceShape || "Not saved"}</strong>
                          <span>{faceShape ? faceShapeNotes[faceShape] : "Saved from AI Face Analysis when available."}</span>
                        </article>
                        <article>
                          <p className="ss-kicker">Hair preferences</p>
                          <strong>{formatPrefList([hairTypeSel, hairLength, hairDensity, preferredStyle])}</strong>
                          <span>{hairType ? `Profile hair type: ${tagLabel(hairType)}` : "From this session’s hair selections."}</span>
                        </article>
                        <article>
                          <p className="ss-kicker">Beard preferences</p>
                          <strong>{formatPrefList([beardStyleSel, beardDensity, beardGrowthSel])}</strong>
                          <span>{beardStyle ? `Profile beard style: ${tagLabel(beardStyle)}` : "From this session’s beard selections."}</span>
                        </article>
                      </div>
                      {hairLooks.length ? (
                        <div className="ss-gallery-block">
                          <p className="ss-kicker">01 · Hair</p>
                          <h3>Hairstyle Recommendations</h3>
                          <div className="ss-gallery">
                            {hairLooks.map((look, index) => (
                              <LookCard
                                key={look.id}
                                look={look}
                                rank={index + 1}
                                imageUrl={references[look.id] || look.image}
                                overlap={preferenceOverlap(look, hairPrefs)}
                                saved={favorites.some((item) => item.id === look.id)}
                                comparing={compareIds.includes(look.id)}
                                onFavorite={() => toggleFavorite(look)}
                                onAskExpert={() => askExpert(look)}
                                onCompare={() => toggleCompare(look)}
                                onReference={(file) => setReference(look.id, file)}
                              />
                            ))}
                          </div>
                        </div>
                      ) : null}
                      {beardLooks.length ? (
                        <div className="ss-gallery-block">
                          <p className="ss-kicker">02 · Beard</p>
                          <h3>Beard Recommendations</h3>
                          <div className="ss-gallery">
                            {beardLooks.map((look, index) => (
                              <LookCard
                                key={look.id}
                                look={look}
                                rank={index + 1}
                                imageUrl={references[look.id] || look.image}
                                overlap={preferenceOverlap(look, beardPrefs)}
                                saved={favorites.some((item) => item.id === look.id)}
                                comparing={compareIds.includes(look.id)}
                                onFavorite={() => toggleFavorite(look)}
                                onAskExpert={() => askExpert(look)}
                                onCompare={() => toggleCompare(look)}
                                onReference={(file) => setReference(look.id, file)}
                              />
                            ))}
                          </div>
                        </div>
                      ) : null}
                      <div className="ss-compare-bar">
                        <p>
                          {compareIds.length} of 3 styles selected · compare within one category
                        </p>
                        {compareError ? <p className="form-error" role="alert">{compareError}</p> : null}
                        <button
                          className="ss-ghost"
                          type="button"
                          disabled={compareIds.length < 2}
                          onClick={() => {
                            if (compareIds.length < 2) {
                              setCompareError("Select at least two styles in the same category.");
                              return;
                            }
                            setCompareOpen(true);
                          }}
                        >
                          Compare styles
                        </button>
                      </div>
                      {compareOpen && compareLooks.length >= 2 ? (
                        <div className="ss-compare-panel" aria-label="Style comparison">
                          {compareLooks.map((look) => {
                            const prefs = look.kind === "hair" ? hairPrefs : beardPrefs;
                            const overlap = preferenceOverlap(look, prefs);
                            return (
                              <article key={look.id}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={references[look.id] || look.image} alt={`${look.title} style preview`} />
                                <p className="ss-kicker">{look.kind === "hair" ? "Haircut" : "Beard style"}</p>
                                <strong>{look.title}</strong>
                                <span>{look.note}</span>
                                <p className="ss-overlap-copy">{overlap.matched} of {overlap.total} preferences match</p>
                                <p className="ss-overlap-copy">{overlap.percent}% Fit</p>
                                <p className="ss-hint">Fit estimate is based on selected preferences.</p>
                              </article>
                            );
                          })}
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            </section>
          )}

          {section === "favorites" && (
            <section className="ss-scene">
              <header className="ss-scene-copy">
                <p className="eyebrow">My Favorites</p>
                <h2>My favorites.</h2>
              </header>
              {favorites.length === 0 ? (
                <div className="ss-results-empty">
                  <p>No favorites yet. Generate a style edit, then save the looks you want to keep on this device.</p>
                </div>
              ) : (
                <div className="ss-gallery ss-gallery-fav">
                  {favorites.map((look) => (
                    <article className="ss-polaroid" key={look.id}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={look.image} alt="" />
                      <div className="ss-polaroid-meta">
                        <p className="ss-kicker">{look.kind}</p>
                        <strong>{look.title}</strong>
                        <span>{look.note}</span>
                        <span>Saved {new Date(look.savedAt).toLocaleDateString()}</span>
                        <button className="ss-ghost" type="button" onClick={() => toggleFavorite(look)}>Remove</button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {section === "expert" && (
            <section className="ss-scene">
              <header className="ss-scene-copy">
                <p className="eyebrow">06 · Grooming Expert</p>
                <h2>Consultation.</h2>
                <p className="form-intro">No stylist is assigned yet. The photo below is a placeholder.</p>
              </header>
              <article className="ss-stylist-hero">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/style-studio/stylist-placeholder.jpg" alt="Placeholder until a stylist is assigned" />
                <div className="ss-stylist-copy">
                  <p className="ss-kicker">Placeholder until a stylist is assigned</p>
                  <p><strong>Name:</strong> To be provided</p>
                  <p><strong>Professional role:</strong> To be provided</p>
                  <p><strong>Speciality:</strong> To be provided</p>
                  <ul>
                    <li>Hairstyle consultation</li>
                    <li>Beard styling</li>
                    <li>Face-shape-based grooming</li>
                  </ul>
                </div>
              </article>
              <div className="ss-spec-grid">
                {specialities.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`ss-spec${expert.topics.includes(item.id) ? " selected" : ""}`}
                    onClick={() => toggleTopic(item.id)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.image} alt="" />
                    <strong>{item.title}</strong>
                    <span>{item.copy}</span>
                  </button>
                ))}
              </div>
              <form className="ss-consult" onSubmit={(event) => void submitExpert(event)} noValidate>
                <p className="form-intro">The enquiry is emailed to the grooming expert after you submit. You will only see a success message if the mail service accepts it.</p>
                {expert.look ? (
                  <p className="ss-hint">
                    Recommendation-based consultation: {expert.look.title} ({expert.look.kind}, {expert.look.id})
                    {" "}
                    <button
                      className="ss-text"
                      type="button"
                      onClick={() => setExpert((current) => ({ ...current, look: null }))}
                    >
                      Clear recommendation
                    </button>
                  </p>
                ) : (
                  <p className="ss-hint">
                    General consultation. Ask from this form, or use Ask an expert on a hairstyle or beard recommendation.
                  </p>
                )}
                <div className="ss-consult-grid">
                  <label className="field">
                    <span>Your name</span>
                    <input value={expert.name} onChange={(event) => setExpert({ ...expert, name: event.target.value })} />
                    {expertErrors.name ? <em className="form-error">{expertErrors.name}</em> : null}
                  </label>
                  <label className="field">
                    <span>Email</span>
                    <input type="email" value={expert.email} onChange={(event) => setExpert({ ...expert, email: event.target.value })} />
                    {expertErrors.email ? <em className="form-error">{expertErrors.email}</em> : null}
                  </label>
                </div>
                <fieldset className="ss-topics">
                  <legend>Specialities to discuss</legend>
                  {specialities.map((topic) => (
                    <label key={topic.id}>
                      <input
                        type="checkbox"
                        checked={expert.topics.includes(topic.id)}
                        onChange={() => toggleTopic(topic.id)}
                      />
                      {topic.title}
                    </label>
                  ))}
                  {expertErrors.topics ? <em className="form-error">{expertErrors.topics}</em> : null}
                </fieldset>
                <label className="field full">
                  <span>Note</span>
                  <textarea rows={4} value={expert.note} onChange={(event) => setExpert({ ...expert, note: event.target.value })} />
                  {expertErrors.note ? <em className="form-error">{expertErrors.note}</em> : null}
                </label>
                <button className="ss-cta" type="submit" disabled={expertSending}>
                  {expertSending ? "Sending enquiry…" : "Send enquiry"}
                </button>
                {expertSubmitError ? (
                  <p className="form-error" role="alert">{expertSubmitError}</p>
                ) : null}
                {expertSaved ? (
                  <p className="form-message" role="status">
                    Your enquiry was sent to the grooming expert.
                  </p>
                ) : null}
              </form>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

const allOptions: VisualOption[] = [
  ...hairTypeOptions,
  ...hairLengthOptions,
  ...densityOptions,
  ...hairStyleOptions,
  ...beardStyleOptions,
  ...beardGrowthOptions,
];

function tagLabel(tag: string) {
  return allOptions.find((option) => option.id === tag)?.label ?? tag;
}

function formatPrefList(values: string[]) {
  const labels = values.filter(Boolean).map(tagLabel);
  return labels.length ? labels.join(" · ") : "Not selected";
}

function preferenceOverlap(look: StyleLook, selected: string[]) {
  const relevant = selected.filter(Boolean);
  const matchedTags = relevant.filter((tag) => look.tags.includes(tag));
  const missedTags = relevant.filter((tag) => !look.tags.includes(tag));
  const total = relevant.length;
  return {
    matched: matchedTags.length,
    total,
    percent: total === 0 ? 0 : Math.round((matchedTags.length / total) * 100),
    matchedTags,
    missedTags,
  };
}

function LookCard({
  look,
  rank,
  imageUrl,
  overlap,
  saved,
  comparing,
  onFavorite,
  onAskExpert,
  onCompare,
  onReference,
}: {
  look: StyleLook;
  rank: number;
  imageUrl: string;
  overlap: ReturnType<typeof preferenceOverlap>;
  saved: boolean;
  comparing: boolean;
  onFavorite: () => void;
  onAskExpert: () => void;
  onCompare: () => void;
  onReference: (file?: File) => void;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const category = look.kind === "hair" ? "Haircut" : "Beard style";

  return (
    <article className="ss-polaroid ss-rec-card">
      <div className="ss-rec-visual">
        <span className="ss-rank">#{rank}</span>
        <span className="ss-overlap-badge">{overlap.percent}% Fit</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl} alt={`${look.title} style preview`} />
      </div>
      <div className="ss-polaroid-meta">
        <p className="ss-kicker">{category}</p>
        <strong>{look.title}</strong>
        <span>{look.note}</span>
        <p className="ss-overlap-copy">{overlap.matched} of {overlap.total} preferences match</p>
        <p className="ss-overlap-copy">{overlap.percent}% Fit</p>
        <p className="ss-hint">Fit estimate is based on selected preferences.</p>
        <div className="ss-overlap-track" aria-hidden="true">
          <span style={{ width: `${overlap.percent}%` }} />
        </div>
        <button className="ss-text" type="button" onClick={() => setDetailsOpen((open) => !open)}>
          {detailsOpen ? "Hide details" : "View details"}
        </button>
        {detailsOpen ? (
          <div className="ss-details">
            <p>{look.note}</p>
            <p>
              Matched preferences:{" "}
              {overlap.matchedTags.length ? overlap.matchedTags.map(tagLabel).join(", ") : "none"}
            </p>
            <p>
              Unmatched preferences:{" "}
              {overlap.missedTags.length ? overlap.missedTags.map(tagLabel).join(", ") : "none"}
            </p>
            <p>This image is a catalog style preview, not an edited photo of you.</p>
          </div>
        ) : null}
        <label className="ss-ref">
          Add a reference photo
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => onReference(event.currentTarget.files?.[0])} />
        </label>
        <div className="ss-card-actions">
          <button className="ss-ghost" type="button" onClick={onFavorite}>
            {saved ? "Remove from favorites" : "Save to favorites"}
          </button>
          <button className="ss-ghost" type="button" onClick={onAskExpert}>
            Ask an expert
          </button>
          <label className="ss-compare-check">
            <input type="checkbox" checked={comparing} onChange={onCompare} />
            Compare
          </label>
        </div>
      </div>
    </article>
  );
}

function VisualGroup({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: VisualOption[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="ss-visual-group">
      <p className="ss-kicker">{label}</p>
      <div className="ss-visual-row">
        {options.map((option) => (
          <button
            key={option.id}
            className={`ss-visual-card${value === option.id ? " selected" : ""}`}
            type="button"
            onClick={() => onChange(option.id)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={option.image} alt="" />
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
