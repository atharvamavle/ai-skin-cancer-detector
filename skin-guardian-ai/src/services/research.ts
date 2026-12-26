import { z } from "zod";

export const labels = {
  AK: "Actinic keratosis",
  BCC: "Basal cell carcinoma",
  BKL: "Benign keratosis-like lesion",
  DF: "Dermatofibroma",
  MEL: "Melanoma",
  NV: "Melanocytic nevus",
  SCC: "Squamous cell carcinoma",
  VASC: "Vascular lesion",
};

const keys = Object.keys(labels) as (keyof typeof labels)[];
const score = z.number().finite().min(0).max(1);
const responseSchema = z.object({
  status: z.enum(["consistent", "inconclusive"]),
  scores: z.record(score),
  top_class: z.string().nullable(),
  top_score: score.nullable(),
}).strict();

export function parseResearch(data: unknown) {
  const result = responseSchema.parse(data);
  const rows = keys.map(key => ({ key, label: labels[key], score: result.scores[key] }));
  const sum = rows.reduce((total, row) => total + row.score, 0);
  if (Object.keys(result.scores).length !== keys.length || !Number.isFinite(sum) || Math.abs(sum - 1) > 0.0001) {
    throw new Error("Incomplete scores");
  }
  rows.sort((a, b) => b.score - a.score);
  if (result.status === "inconclusive") {
    if (result.top_class !== null || result.top_score !== null) throw new Error("Conflicting status");
    return [];
  }
  if (result.top_class !== rows[0].key || result.top_score !== rows[0].score) {
    throw new Error("Inconsistent classification");
  }
  return rows;
}

export async function runResearch(file: File, signal: AbortSignal) {
  const body = new FormData();
  body.append("image_kind", "dermoscopy");
  body.append("image", file, "research-image");
  const response = await fetch("http://127.0.0.1:8000/predict", {
    method: "POST", body, signal, redirect: "error", credentials: "omit",
  });
  if (!response.ok) {
    if (response.status === 503) throw new Error("Model unavailable");
    if ([413, 422].includes(response.status)) return null;
    throw new Error("Service unavailable");
  }
  return parseResearch(await response.json());
}
