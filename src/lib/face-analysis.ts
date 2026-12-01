export type FaceShape = "Oval" | "Round" | "Square" | "Heart" | "Diamond" | "Oblong";

export type FaceAnalysisResult = {
  shape: FaceShape;
  measurements: {
    faceLengthToCheekboneWidth: number;
    foreheadToCheekboneWidth: number;
    jawToCheekboneWidth: number;
    eyeSpanToCheekboneWidth: number;
  };
  landmarksDetected: number;
  analyzedAt: string;
};
