import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { today } from "@/lib/today";

export type Photo = { url: string; date: string };

type Props = {
  label: string;
  photo?: Photo;
  onChange: (photo?: Photo) => void;
  allowCamera?: boolean;
};

function CameraPreview({ close, capture }: { close: () => void; capture: (url: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | undefined;
    async function open() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (active && video.current) video.current.srcObject = stream;
        else stream.getTracks().forEach(track => track.stop());
      } catch {
        if (active) setError(true);
      }
    }
    open();
    return () => {
      active = false;
      stream?.getTracks().forEach(track => track.stop());
    };
  }, []);

  function takePhoto() {
    const frame = video.current;
    if (!frame?.videoWidth || !frame.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = frame.videoWidth;
    canvas.height = frame.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return setError(true);
    context.drawImage(frame, 0, 0);
    capture(canvas.toDataURL("image/jpeg", 0.92));
  }

  return (
    <div className="space-y-2">
      {error ? <p role="alert">Camera unavailable. Choose a file instead.</p> :
        <video ref={video} className="rounded-lg w-full" muted autoPlay playsInline onCanPlay={() => setReady(true)} />}
      <Button disabled={!ready || error} onClick={takePhoto}>Capture</Button>
      <Button variant="ghost" onClick={close}>Cancel</Button>
    </div>
  );
}

export default function VisitPhoto({ label, photo, onChange, allowCamera }: Props) {
  const [camera, setCamera] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const url = photo?.url;

  useEffect(() => () => {
    if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
  }, [url]);
  useEffect(() => () => { request.current++; }, []);

  async function select(file: File) {
    const id = ++request.current;
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10485760) {
      return setError("Choose a JPEG, PNG or WebP up to 10 MB.");
    }
    const src = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = src;
      await image.decode();
      if (image.naturalWidth * image.naturalHeight > 20000000) throw new Error();
      if (request.current === id) onChange({ url: src, date: "" });
      else URL.revokeObjectURL(src);
    } catch {
      URL.revokeObjectURL(src);
      if (request.current === id) setError("Choose a readable image up to 20 megapixels.");
    }
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">{label}</h3>
      {photo ? (
        <>
          <div className="relative">
            <img className="w-full h-48 object-contain bg-muted rounded-xl" src={photo.url} alt={label} />
            <Button className="absolute right-2 top-2" size="icon" variant="outline"
              aria-label={`Remove ${label}`} onClick={() => onChange(undefined)}><X /></Button>
          </div>
          <label className="block text-sm">Date taken
            <input className="block bg-background border rounded-lg p-2 w-full mt-1" type="date" max={today()}
              value={photo.date} onChange={e => onChange({ ...photo, date: e.target.value })} />
          </label>
        </>
      ) : camera ? (
        <CameraPreview close={() => setCamera(false)} capture={src => {
          setCamera(false);
          onChange({ url: src, date: today() });
        }} />
      ) : (
        <>
          <input type="file" hidden accept="image/jpeg,image/png,image/webp" ref={input}
            aria-label={label} onChange={e => {
              const file = e.target.files?.[0];
              if (file) select(file);
              e.target.value = "";
            }} />
          <button className="w-full flex flex-col items-center justify-center h-36 gap-3 rounded-xl bg-emerald-50 border border-dashed border-emerald-700/50 text-emerald-900 text-sm font-medium"
            onClick={() => input.current?.click()} onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); if (e.dataTransfer.files[0]) select(e.dataTransfer.files[0]); }}>
            <ImagePlus /> Choose or drop a photo
          </button>
          {allowCamera && <Button variant="outline" onClick={() => { request.current++; setError(""); setCamera(true); }}>
            <Camera /> Use camera
          </Button>}
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </div>
  );
}
