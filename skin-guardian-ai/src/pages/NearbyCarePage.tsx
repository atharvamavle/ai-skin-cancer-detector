import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function NearbyCarePage() {
  const [place, setPlace] = useState("");
  const query = encodeURIComponent("dermatologist near " + place.trim());

  return (
    <section className="container max-w-2xl py-16 space-y-6">
      <h1 className="text-4xl font-bold">Find a dermatologist</h1>
      <p>Enter a city or postal code. Opening the search shares the location and search topic with Google Maps. Confirm availability and credentials directly with the clinic.</p>
      <label className="block">City or postal code
        <Input className="mt-2" value={place} maxLength={100} onChange={e => setPlace(e.target.value)} />
      </label>
      {place.trim() ? (
        <Button asChild className="bg-emerald-800 hover:bg-emerald-900">
          <a href={`https://www.google.com/maps/search/?api=1&query=${query}`} target="_blank" rel="noreferrer">
            Search Google Maps <ExternalLink />
          </a>
        </Button>
      ) : <Button disabled>Search Google Maps</Button>}
      <p>In the US, you can also use the <a className="underline" target="_blank" rel="noreferrer"
        href="https://find-a-derm.aad.org/">American Academy of Dermatology directory</a>.</p>
    </section>
  );
}
