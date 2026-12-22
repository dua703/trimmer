const faceShapes = ["Oval", "Round", "Square", "Heart", "Diamond", "Oblong"];

const hairstyles = [
  {
    id: "textured-crop",
    category: "hair",
    name: "Textured Crop",
    image: "/styles/portrait-1.jpg",
    description: "A short, piecey top with a soft fringe and tidy sides.",
    faceShapes: ["Oval", "Round", "Square", "Heart"],
    hairTypes: ["straight", "wavy", "curly", "coily"],
    hairLengths: ["short"],
    hairDensities: ["medium", "high"]
  },
  {
    id: "classic-side-part",
    category: "hair",
    name: "Classic Side Part",
    image: "/styles/portrait-3.jpg",
    description: "A clean side part with controlled length and a refined finish.",
    faceShapes: ["Oval", "Square", "Diamond", "Oblong"],
    hairTypes: ["straight", "wavy"],
    hairLengths: ["short", "medium"],
    hairDensities: ["low", "medium", "high"]
  },
  {
    id: "modern-quiff",
    category: "hair",
    name: "Modern Quiff",
    image: "/styles/portrait-1.jpg",
    description: "Lift through the front adds shape while tapered sides keep it balanced.",
    faceShapes: ["Oval", "Round", "Square", "Diamond"],
    hairTypes: ["straight", "wavy", "curly"],
    hairLengths: ["medium"],
    hairDensities: ["medium", "high"]
  },
  {
    id: "low-taper-curls",
    category: "hair",
    name: "Low Taper Curls",
    image: "/styles/portrait-1.jpg",
    description: "Natural curl volume on top with a gradual, low-maintenance taper.",
    faceShapes: ["Oval", "Round", "Square", "Heart"],
    hairTypes: ["curly", "coily"],
    hairLengths: ["short", "medium"],
    hairDensities: ["medium", "high"]
  },
  {
    id: "french-crop",
    category: "hair",
    name: "French Crop",
    image: "/styles/portrait-2.jpg",
    description: "A compact cut with a forward fringe and softly faded sides.",
    faceShapes: ["Oval", "Round", "Diamond", "Oblong"],
    hairTypes: ["straight", "wavy", "curly"],
    hairLengths: ["short"],
    hairDensities: ["low", "medium", "high"]
  },
  {
    id: "medium-flow",
    category: "hair",
    name: "Medium Flow",
    image: "/styles/portrait-3.jpg",
    description: "A relaxed, layered shape that keeps natural movement in focus.",
    faceShapes: ["Oval", "Square", "Heart", "Diamond"],
    hairTypes: ["straight", "wavy", "curly"],
    hairLengths: ["medium", "long"],
    hairDensities: ["medium", "high"]
  },
  {
    id: "soft-slick-back",
    category: "hair",
    name: "Soft Slick Back",
    image: "/styles/portrait-3.jpg",
    description: "A swept-back silhouette with a softer, touchable finish.",
    faceShapes: ["Oval", "Square", "Diamond", "Oblong"],
    hairTypes: ["straight", "wavy"],
    hairLengths: ["medium", "long"],
    hairDensities: ["medium", "high"]
  },
  {
    id: "crew-cut",
    category: "hair",
    name: "Crew Cut",
    image: "/styles/barber-1.jpg",
    description: "A neat, close-cropped shape that keeps styling simple.",
    faceShapes: ["Oval", "Square", "Diamond"],
    hairTypes: ["straight", "wavy", "curly", "coily"],
    hairLengths: ["short"],
    hairDensities: ["low", "medium", "high"]
  }
];

const beardStyles = [
  {
    id: "short-boxed",
    category: "beard",
    name: "Short Boxed Beard",
    image: "/styles/portrait-1.jpg",
    description: "A close, defined beard with clean cheek and neckline edges.",
    faceShapes: ["Oval", "Round", "Square", "Heart", "Diamond"],
    beardDensities: ["medium", "high"],
    beardGrowthPatterns: ["even", "strong-moustache"]
  },
  {
    id: "designer-stubble",
    category: "beard",
    name: "Designer Stubble",
    image: "/styles/portrait-2.jpg",
    description: "A short shadow with tidy edges that is easy to maintain.",
    faceShapes: ["Oval", "Round", "Square", "Heart", "Diamond", "Oblong"],
    beardDensities: ["low", "medium", "high"],
    beardGrowthPatterns: ["even", "patchy-cheeks", "strong-moustache", "chin-focused"]
  },
  {
    id: "goatee",
    category: "beard",
    name: "Refined Goatee",
    image: "/styles/portrait-1.jpg",
    description: "A focused chin-and-moustache shape that draws attention toward the center.",
    faceShapes: ["Round", "Square", "Heart", "Diamond"],
    beardDensities: ["low", "medium", "high"],
    beardGrowthPatterns: ["chin-focused", "patchy-cheeks", "strong-moustache"]
  },
  {
    id: "full-beard",
    category: "beard",
    name: "Natural Full Beard",
    image: "/styles/portrait-1.jpg",
    description: "A fuller shape with gradual cheek lines and a balanced neckline.",
    faceShapes: ["Oval", "Round", "Square", "Diamond"],
    beardDensities: ["high"],
    beardGrowthPatterns: ["even", "strong-moustache"]
  },
  {
    id: "circle-beard",
    category: "beard",
    name: "Circle Beard",
    image: "/styles/portrait-2.jpg",
    description: "A connected moustache and rounded chin outline with a clean finish.",
    faceShapes: ["Oval", "Round", "Square", "Heart", "Diamond", "Oblong"],
    beardDensities: ["low", "medium", "high"],
    beardGrowthPatterns: ["strong-moustache", "chin-focused"]
  }
];

const styles = [...hairstyles, ...beardStyles];

function firstDetected(prediction) {
  return prediction?.predictions.find((item) => item.detected)
    || [...(prediction?.predictions || [])].sort((a, b) => b.score - a.score)[0];
}

function normalizeHairType(label) {
  const value = label?.trim().toLowerCase();
  return ["straight", "wavy", "curly", "coily"].includes(value) ? value : null;
}

function scoreStyle(style, traits) {
  const criteria = style.category === "hair"
    ? [
      [traits.faceShape, style.faceShapes, 3],
      [traits.hairType, style.hairTypes, 2],
      [traits.hairLength, style.hairLengths, 2],
      [traits.hairDensity, style.hairDensities, 1]
    ]
    : [
      [traits.faceShape, style.faceShapes, 2],
      [traits.beardDensity, style.beardDensities, 1],
      [traits.beardGrowthPattern, style.beardGrowthPatterns, 1]
    ];
  const known = criteria.filter(([value]) => value != null);
  if (known.length === 0) return null;

  const possibleWeight = known.reduce((total, [, , weight]) => total + weight, 0);
  const earnedWeight = known.reduce(
    (total, [value, supported, weight]) => total + (supported.includes(value) ? weight : 0),
    0
  );
  return Math.round((earnedWeight / possibleWeight) * 100);
}

function explainStyle(style, traits) {
  const reasons = [];
  if (traits.faceShape && style.faceShapes.includes(traits.faceShape)) {
    reasons.push(`works with a ${traits.faceShape.toLowerCase()} face shape`);
  }
  if (style.category === "hair") {
    if (traits.hairType && style.hairTypes.includes(traits.hairType)) {
      reasons.push(`suits ${traits.hairType} hair`);
    }
    if (traits.hairLength && style.hairLengths.includes(traits.hairLength)) {
      reasons.push(`${traits.hairLength} length fits the cut`);
    }
    if (traits.hairDensity && style.hairDensities.includes(traits.hairDensity)) {
      reasons.push(`${traits.hairDensity} density can support its shape`);
    }
  } else {
    if (traits.beardDensity && style.beardDensities.includes(traits.beardDensity)) {
      reasons.push(`${traits.beardDensity} beard density can support the outline`);
    }
    if (traits.beardGrowthPattern && style.beardGrowthPatterns.includes(traits.beardGrowthPattern)) {
      reasons.push("the shape works with your stated growth pattern");
    }
  }
  return reasons.length
    ? `A strong fit because it ${reasons.join(" and ")}.`
    : "A versatile option to discuss with your barber.";
}

function rankStyles(category, traits) {
  return styles
    .filter((style) => style.category === category)
    .map((style, index) => ({
      id: style.id,
      category: style.category,
      name: style.name,
      image: style.image,
      description: style.description,
      matchScore: scoreStyle(style, traits),
      explanation: explainStyle(style, traits),
      order: index
    }))
    .filter((style) => style.matchScore !== null)
    .sort((a, b) => b.matchScore - a.matchScore || a.order - b.order)
    .slice(0, 5)
    .map(({ order, ...style }) => style);
}

function createStyleRecommendations({
  faceShape,
  hair,
  beard,
  profileHairType,
  hairLength,
  hairDensity,
  beardDensity,
  beardGrowthPattern
}) {
  const detectedHairType = normalizeHairType(firstDetected(hair)?.label);
  const savedHairType = normalizeHairType(profileHairType);
  const traits = {
    faceShape,
    hairType: detectedHairType || savedHairType,
    hairTypeSource: detectedHairType ? "model" : savedHairType ? "profile" : "unknown",
    hairLength,
    hairDensity,
    beardDensity,
    beardGrowthPattern
  };
  return {
    traits,
    modelEstimates: {
      hair: firstDetected(hair) || null,
      beard: firstDetected(beard) || null
    },
    recommendations: [
      ...rankStyles("hair", traits),
      ...rankStyles("beard", traits)
    ]
  };
}

function getStyle(styleId) {
  return styles.find((style) => style.id === styleId) || null;
}

module.exports = {
  createStyleRecommendations,
  getStyle,
  normalizeHairType,
  scoreStyle,
  styles
};
