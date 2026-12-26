import { useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Printer, ClipboardList, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import VisitPhoto, { type Photo } from "@/components/VisitPhoto";
import { today } from "@/lib/today";
import ResearchPanel from "@/components/ResearchPanel";

const signs = ["New spot", "Looks different", "Changing size, shape or color", "Itching", "Bleeding"];
const guidance = "If a spot is new, looks different from others, changes, itches or bleeds, make a dermatologist appointment promptly. Seek care for any concern, even if none of these apply.";

export default function ScanPage() {
  const [session, setSession] = useState(0);
  return <Visit key={session} clear={() => setSession(value => value + 1)} />;
}

function Visit({ clear }: { clear: () => void }) {
  const [site, setSite] = useState("");
  const [onset, setOnset] = useState("");
  const [changes, setChanges] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [previous, setPrevious] = useState<Photo>();
  const [current, setCurrent] = useState<Photo>();
  const [includePhotos, setIncludePhotos] = useState(false);
  const invalidDates = previous?.date > today() || current?.date > today() ||
    (previous?.date && current?.date && previous.date > current.date);
  const hasNotes = Boolean(site.trim() || onset.trim() || notes.trim() || changes.length);
  const photos = [["Earlier photo", previous], ["Current photo", current]] as const;
  const card = "bg-card border rounded-2xl shadow-card p-5 md:p-7 space-y-5";

  return (
    <div className="container max-w-6xl py-10 pb-32 print:p-0">
      <div className="space-y-7 print:hidden">
        <div>
          <h1 className="font-display text-3xl md:text-5xl font-bold mb-3">Prepare for a skin check</h1>
          <p className="text-muted-foreground">Record one spot at a time. Notes and photos stay in this tab and clear when you leave.</p>
        </div>
        <aside className="rounded-xl border border-amber-300 bg-amber-50 text-amber-950 p-5 text-sm leading-relaxed">
          <p>{guidance}</p>
          <div className="flex flex-wrap items-center gap-5 mt-3">
            <Link className="inline-flex gap-1 items-center font-semibold underline" to="/nearby" target="_blank" rel="noopener noreferrer">
              <MapPin size={16} /> Find a dermatologist
            </Link>
            <a href="https://www.aad.org/public/diseases/skin-cancer/abcdes-melanoma"
              className="underline" target="_blank" rel="noreferrer">AAD guide to warning signs</a>
          </div>
        </aside>
        <div className="grid lg:grid-cols-2 items-start gap-6">
          <section className={card}>
            <h2 className="flex items-center gap-3 text-xl font-bold"><ClipboardList /> What you noticed</h2>
            <label className="block text-sm font-medium">Where is the spot?
              <Input className="mt-2" maxLength={100} placeholder="e.g. Left forearm" value={site} onChange={e => setSite(e.target.value)} />
            </label>
            <label className="block text-sm font-medium">When did you first notice it?
              <Input className="mt-2" maxLength={100} placeholder="An approximate date is fine" value={onset} onChange={e => setOnset(e.target.value)} />
            </label>
            <fieldset className="space-y-2 text-sm">
              <legend className="font-medium">What have you noticed?</legend>
              {signs.map(sign => (
                <label key={sign} className="flex gap-3 items-center cursor-pointer">
                  <input type="checkbox" className="h-4 w-4 accent-emerald-800" checked={changes.includes(sign)}
                    onChange={e => setChanges(e.target.checked ? [...changes, sign] : changes.filter(value => value !== sign))} />
                  {sign}
                </label>
              ))}
            </fieldset>
            <label className="block text-sm font-medium">Other changes or questions for your clinician
              <Textarea className="mt-2" value={notes} onChange={e => setNotes(e.target.value)} maxLength={1500} />
            </label>
          </section>
          <div className="space-y-5">
            <section className={card}>
              <h2 className="flex items-center gap-3 text-xl font-bold"><Camera /> Compare photos <span className="text-sm font-normal text-muted-foreground">Optional</span></h2>
              <p className="text-sm">Use the same angle, distance and lighting. Check focus and keep identifying details out of view. JPEG, PNG or WebP up to 10 MB each.</p>
              <div className="grid sm:grid-cols-2 gap-4">
                <VisitPhoto label="Earlier photo" photo={previous} onChange={photo => {
                  if (photo?.url !== previous?.url) setIncludePhotos(false);
                  setPrevious(photo);
                }} />
                <VisitPhoto label="Current photo" photo={current} onChange={photo => {
                  if (photo?.url !== current?.url) setIncludePhotos(false);
                  setCurrent(photo);
                }} allowCamera />
              </div>
              {invalidDates && <p role="alert" className="text-red-800">Check the photo order and remove any future dates.</p>}
            </section>
            <section className={card}>
              <h2 className="font-bold text-xl">Appointment summary</h2>
              <p className="text-sm">Print your observations or choose Save as PDF in the print dialog. Keep the saved copy private.</p>
              {(previous || current) && <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={includePhotos} onChange={e => setIncludePhotos(e.target.checked)} /> Include photos in summary
              </label>}
              <div className="flex flex-wrap gap-2">
                <Button className="bg-emerald-800 hover:bg-emerald-900" disabled={Boolean(invalidDates) || !(hasNotes || (includePhotos && (previous || current)))} onClick={() => window.print()}>
                  <Printer /> Print or save PDF
                </Button>
                <Button variant="ghost" onClick={clear}>Clear all</Button>
              </div>
            </section>
          </div>
        </div>
        <ResearchPanel />
      </div>
      <article className="hidden print:block space-y-5 text-black break-words">
        <h1 className="text-2xl font-bold">Skin check · Personal observations</h1>
        <p>Prepared {today()}</p>
        <p><strong>Location</strong> {site.trim() || "Unrecorded"}</p>
        <p><strong>First noticed</strong> {onset.trim() || "Unrecorded"}</p>
        <p><strong>Observations</strong> {changes.join(", ") || "Unrecorded"}</p>
        <p className="whitespace-pre-wrap"><strong>Notes and questions</strong> {notes.trim() || "Unrecorded"}</p>
        {includePhotos && !invalidDates && <div className="flex gap-4 break-inside-avoid">
          {photos.map(([label, photo]) => photo && <figure key={label} className="w-5/12">
            <figcaption>{label} · {photo.date || "Date unknown"}</figcaption>
            <img alt={label} src={photo.url} className="max-h-64 object-contain" />
          </figure>)}
        </div>}
        <p>{guidance}</p>
      </article>
    </div>
  );
}
