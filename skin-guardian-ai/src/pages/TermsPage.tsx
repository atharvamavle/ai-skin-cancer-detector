import { Link } from "react-router-dom";

export default function TermsPage() {
  return (
    <article className="container max-w-2xl py-12 space-y-6 leading-relaxed">
      <h1 className="text-4xl font-bold">Using DermaGuard AI</h1>
      <p>Use visit notes to record your observations. Review the summary for accuracy before sharing it with a clinician.</p>
      <p>The research lab is an experimental image classifier. Its scores can be wrong, including when every view agrees. Never use them to diagnose a spot, rule out cancer or decide whether to seek care.</p>
      <p>Only submit de-identified dermoscopic images you have permission to process. Keep exported summaries private.</p>
      <div className="flex gap-6">
        <Link className="underline" to="/privacy">Data handling</Link>
        <Link className="underline" to="/about">Model limitations</Link>
      </div>
    </article>
  );
}
