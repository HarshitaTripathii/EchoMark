// ─────────────────────────────────────────────────────────────
// Vector helpers — the geometry of meaning.
//
// A "meaning coordinate" is just 384 numbers. Two helpers:
//   • averageVector: the center of a topic (average of its saves)
//   • cosineSimilarity: how close two coordinates are, 0..1
// ─────────────────────────────────────────────────────────────

export function averageVector(vectors: number[][]): number[] {
  const size = vectors[0].length;
  const sum = new Array<number>(size).fill(0);
  for (const vector of vectors) {
    for (let i = 0; i < size; i++) sum[i] += vector[i];
  }
  return sum.map((value) => value / vectors.length);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let lengthA = 0;
  let lengthB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    lengthA += a[i] * a[i];
    lengthB += b[i] * b[i];
  }
  if (lengthA === 0 || lengthB === 0) return 0;
  return dot / (Math.sqrt(lengthA) * Math.sqrt(lengthB));
}
