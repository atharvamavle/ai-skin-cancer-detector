import { useEffect, useRef, useState } from "react";
import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { runResearch, type parseResearch } from "@/services/research";

export default function ResearchPanel() {
  const [file, setFile] = useState<File>();
  const [confirmed, setConfirmed] = useState(false);
  const [rows, setRows] = useState<ReturnType<typeof parseResearch>>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController>();
  useEffect(() => () => pending.current?.abort(), []);

  function reset() {
    pending.current?.abort();
    pending.current = undefined;
    setBusy(false);
    setRows(undefined);
    setMessage("");
  }

  async function analyze() {
    if (!file || !confirmed || busy) return;
    reset();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    const timer = window.setTimeout(() => controller.abort(), 30000);
    try {
      const result = await runResearch(file, controller.signal);
      if (pending.current !== controller) return;
      if (result === null) setMessage("Image rejected. Check the format, dimensions and image detail.");
      else setRows(result);
    } catch (error) {
      if (pending.current === controller) {
        setMessage(error instanceof Error && error.message === "Model unavailable"
          ? "Model unavailable. Check the installed weights and restart the local API."
          : "No usable result. Check that the local API is running and try again.");
      }
    } finally {
      window.clearTimeout(timer);
      if (pending.current === controller) setBusy(false);
    }
  }

  return (
    <details className="rounded-2xl border bg-card p-5">
      <summary className="cursor-pointer font-semibold">
        <FlaskConical className="inline mx-2 h-5 w-5" /> Research lab · Dermoscopy only
      </summary>
      <div className="mt-5 space-y-4 text-sm max-w-2xl">
        <p>Use a de-identified image taken with a dermatoscope. Phone snapshots and webcam photos are outside the training data. The app cannot verify the subject or imaging method.</p>
        <p>This experiment can miss cancer even when all four views agree. Never use its scores to decide whether to seek care.</p>
        <input type="file" aria-label="Dermoscopic research image" className="block max-w-full"
          accept="image/jpeg,image/png,image/webp" onChange={event => {
            reset();
            setConfirmed(false);
            const selected = event.target.files?.[0];
            if (selected && (!["image/jpeg", "image/png", "image/webp"].includes(selected.type) ||
              selected.size === 0 || selected.size > 10 * 1024 * 1024)) {
              setFile(undefined);
              setMessage("Choose a JPEG, PNG or WebP up to 10 MB.");
              return;
            }
            setFile(selected);
          }} />
        <p>Use an opaque still image with at least 224 pixels per side, up to 20 megapixels and 10 MB.</p>
        <label className="flex gap-3 items-start">
          <input type="checkbox" className="mt-1" checked={confirmed} disabled={!file}
            onChange={event => { reset(); setConfirmed(event.target.checked); }} />
          I have permission to send this de-identified dermoscopic file, including its metadata, to the local API at 127.0.0.1:8000.
        </label>
        <Button variant="outline" disabled={!file || !confirmed || busy} onClick={analyze}>
          {busy ? "Checking four views…" : "Run research model"}
        </Button>
        <div aria-live="polite">
          {message && <p role="alert">{message}</p>}
          {rows?.length === 0 && <p>Inconclusive. Flipping the image changed the leading class, so the model withheld the result.</p>}
          {!!rows?.length && (
            <>
              <h3 className="font-semibold">Average model scores</h3>
              <p className="mb-3">These numbers describe model output across four orientations. They cannot estimate your chance of cancer or confirm a diagnosis.</p>
              {rows.map(row => (
                <div key={row.key} className="flex justify-between gap-3 border-t py-2">
                  <span>{row.label} ({row.key})</span>
                  <span className="tabular-nums">{row.score.toFixed(4)}</span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </details>
  );
}
