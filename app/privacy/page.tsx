import LegalDocumentShell, {
  type LegalSectionItem,
} from "@/components/LegalDocumentShell";

export const metadata = {
  title: "Privacy Policy",
  description:
    "ConvertZone Privacy Policy. 100% local browser execution, zero server uploads, Microsoft Clarity & Google Analytics awareness.",
};

const PRIVACY_SECTIONS: LegalSectionItem[] = [
  { id: "zero-uploads", title: "Zero Server Uploads" },
  { id: "analytics", title: "Analytics & Performance Diagnostics" },
  { id: "memory-storage", title: "Memory & Storage" },
  { id: "contact", title: "Contact Us" },
];

export default function PrivacyPage() {
  const currentYear = new Date().getFullYear();

  return (
    <LegalDocumentShell
      activeDoc="privacy"
      title="Privacy Policy"
      dateLabel={`Last Updated: ${currentYear}`}
      leadSummary="Your files stay inside your browser's volatile memory from drop to export. ConvertZone never uploads, inspects, or stores your media on external servers."
      sections={PRIVACY_SECTIONS}
    >
      <section id="zero-uploads" className="py-8 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold text-[#F1EFEA]">
          Zero Server Uploads (100% Local Processing)
        </h2>
        <p className="text-base text-[#D1D5DB] leading-[1.7]">
          At ConvertZone, your privacy is protected by computer science, not
          just promises. All media conversions (Video 4K upscaling, Audio
          waveform trimming, Image compression) execute{" "}
          <strong className="text-[#F1EFEA] font-semibold">
            entirely in your local web browser sandbox
          </strong>{" "}
          using WebAssembly (FFmpeg WASM) and WebAudio APIs. Your media files
          are never sent to external servers or cloud storage.
        </p>
      </section>

      <section id="analytics" className="py-8 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold text-[#F1EFEA]">
          Analytics &amp; Performance Diagnostics
        </h2>
        <p className="text-base text-[#D1D5DB] leading-[1.7]">
          To optimize performance and monitor application stability, ConvertZone
          integrates anonymous diagnostics and performance telemetry. These
          services collect aggregate usage statistics (such as page views,
          device types, and user interface interactions) to identify rendering
          bottlenecks and improve user experience without collecting or
          inspecting your media files.
        </p>
        <p className="text-base text-[#B0B6C0] leading-[1.7] font-medium">
          Note: Anonymous diagnostics services never have access to your media
          files, video contents, or converted outputs.
        </p>
      </section>

      <section id="memory-storage" className="py-8 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold text-[#F1EFEA]">
          Memory &amp; Storage
        </h2>
        <p className="text-base text-[#D1D5DB] leading-[1.7]">
          ConvertZone processes all media files entirely within volatile browser
          memory (
          <code className="deck-tabular text-xs bg-[#0E1013] border border-[#2B3038] px-1.5 py-0.5 rounded-sm text-[#F1EFEA]">
            RAM
          </code>
          ) during your session without storing persistent user settings or
          tracking data in{" "}
          <code className="deck-tabular text-xs bg-[#0E1013] border border-[#2B3038] px-1.5 py-0.5 rounded-sm text-[#F1EFEA]">
            localStorage
          </code>
          . Standard session telemetry may be processed by integrated analytics
          services to maintain system performance.
        </p>
      </section>

      <section id="contact" className="py-8 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold text-[#F1EFEA]">Data Rights &amp; Questions</h2>
        <p className="text-base text-[#D1D5DB] leading-[1.7]">
          Because ConvertZone operates without user accounts or server-side
          media storage, no personal files or conversion histories are stored on
          our servers—closing or refreshing your browser tab clears all media
          from memory immediately. You can also review our{" "}
          <a
            href="/terms"
            className="text-[#F59E0B] hover:text-[#FBBF24] underline underline-offset-4"
          >
            Terms of Service
          </a>{" "}
          or return to the{" "}
          <a
            href="/"
            className="text-[#F59E0B] hover:text-[#FBBF24] underline underline-offset-4"
          >
            Transport Bay
          </a>
          .
        </p>
      </section>
    </LegalDocumentShell>
  );
}
