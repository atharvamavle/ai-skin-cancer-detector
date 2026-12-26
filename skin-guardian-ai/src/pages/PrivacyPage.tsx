export default function PrivacyPage() {
  return (
    <section className="container max-w-2xl py-16 space-y-6 leading-relaxed">
      <h1 className="text-4xl font-bold">How your data is used</h1>
      <p>Visit notes and comparison photos stay in the page while it is open. Clear all or leave the page to reset the form. Your original files, downloads and print jobs remain under your control.</p>
      <p>Only the separate research form sends an image to the local FastAPI service. It sends the full file, including any embedded metadata. The service may use temporary storage during processing. Use only de-identified research material.</p>
      <p>External links open third-party sites. The Maps search includes the location you enter and the search topic. It excludes your photos and visit notes.</p>
    </section>
  );
}
