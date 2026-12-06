export function averageVector(vectors: number[][]): number[] {
  const size = vectors[0]?.length ?? 0;
  const sum = new Array<number>(size).fill(0);
  for (const vector of vectors) {
    for (let i = 0; i < size; i++) sum[i] = (sum[i] ?? 0) + (vector[i] ?? 0);
  }
  return sum.map((value) => value / vectors.length);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let lengthA = 0;
  let lengthB = 0;
  const size = Math.min(a.length, b.length);
  for (let i = 0; i < size; i++) {
    dot += (a[i] ?? 0) * (b[i] ?? 0);
    lengthA += (a[i] ?? 0) * (a[i] ?? 0);
    lengthB += (b[i] ?? 0) * (b[i] ?? 0);
  }
  if (lengthA === 0 || lengthB === 0) return 0;
  return dot / (Math.sqrt(lengthA) * Math.sqrt(lengthB));
}
