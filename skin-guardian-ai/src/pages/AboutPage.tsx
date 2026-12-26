import DisclaimerBox from "@/components/DisclaimerBox";

export default function AboutPage() {
  return (
    <article className="container max-w-3xl py-12 space-y-6 leading-relaxed">
      <h1 className="text-4xl font-bold">About DermaGuard AI</h1>
      <p>Prepare for a dermatology visit by recording what you noticed and comparing dated photos. A clinician can examine the spot and discuss your questions.</p>
      <h2 className="text-2xl font-bold">Research limits</h2>
      <p>The separate lab uses EfficientNet-B4 to compare eight categories of dermoscopic images from ISIC 2019. Phone and webcam photos belong in your visit notes. The lab cannot determine whether an image shows skin.</p>
      <p>With both checkpoints installed, the lab averages the original and retrained models for each of four image orientations. It withholds scores when the leading class changes across views. Agreement still leaves substantial room for error.</p>
      <p>On a separate sample of 481 supported ISIC test images, the combined model ranked the correct class first 348 times. Before withholding uncertain cases, it missed 35 of 195 cancers and flagged 50 of 286 other examples as cancer. This comparison groups melanoma, basal cell carcinoma and squamous cell carcinoma together.</p>
      <p>The lab withheld 109 of those 481 results. Of the 372 remaining examples, 77 had an incorrect leading class. On a further 40 images outside the eight categories, the lab still displayed scores 27 times.</p>
      <p>These results describe a limited research sample. Performance in a clinic and across skin tones remains unknown. <a className="underline" href="https://challenge.isic-archive.com/data/#2019" target="_blank" rel="noreferrer">ISIC 2019 dataset and credits</a></p>
      <DisclaimerBox />
    </article>
  );
}
