import LegalDocumentShell, {
  type LegalSectionItem,
} from "@/components/LegalDocumentShell";

export const metadata = {
  title: "Terms of Service",
  description:
    "ConvertZone Terms of Service. Learn about client-side WebAssembly media conversion, usage guidelines, and local-only execution terms.",
};

const TERMS_SECTIONS: LegalSectionItem[] = [
  { id: "acceptance", title: "Acceptance of Terms" },
  { id: "local-execution", title: "Local Browser Execution & Data Handling" },
  { id: "acceptable-use", title: "User Responsibilities & Acceptable Use" },
  { id: "analytics", title: "Analytics & Service Improvements" },
  { id: "warranty", title: "Disclaimer of Warranties" },
  { id: "contact", title: "Contact Information" },
];

export default function TermsPage() {
  const currentYear = new Date().getFullYear();

  return (
    <LegalDocumentShell
      activeDoc="terms"
      title="Terms of Service"
      dateLabel={`Effective Date: January 1, ${currentYear}`}
      leadSummary="Terms governing the use of ConvertZone's client-side WebAssembly video, audio, and image conversion tools."
      sections={TERMS_SECTIONS}
    >
      <section id="acceptance" className="py-8 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold text-[#F1EFEA]">
          Acceptance of Terms
        </h2>
        <p className="text-base text-[#D1D5DB] leading-[1.7]">
          By accessing or using ConvertZone ({currentYear} Edition), you agree
          to be bound by these Terms of Service. ConvertZone provides in-browser
          WebAssembly-powered video, audio, and image conversion tools. If you
          do not agree to these terms, please do not use our services.
        </p>
      </section>

      <section id="local-execution" className="py-8 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold text-[#F1EFEA]">
          Local Browser Execution &amp; Data Handling
        </h2>
        <p className="text-base text-[#D1D5DB] leading-[1.7]">
          ConvertZone operates on a{" "}
          <strong className="text-[#F1EFEA] font-semibold">
            100% client-side execution model
          </strong>
          . When you convert, upscale, or trim video, audio, or image files, the
          processing is performed entirely within your web browser using FFmpeg
          WebAssembly and WebAudio/Canvas APIs. Your original files and
          converted outputs are never uploaded to, transmitted across, or stored
          on ConvertZone servers.
        </p>
      </section>

      <section id="acceptable-use" className="py-8 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold text-[#F1EFEA]">
          User Responsibilities &amp; Acceptable Use
        </h2>
        <p className="text-base text-[#D1D5DB] leading-[1.7]">
          You agree to use ConvertZone only for lawful purposes. You retain full
          ownership and responsibility for any media files processed using the
          platform. You must not use ConvertZone to convert or process material
          that infringes upon third-party intellectual property rights or
          violates applicable laws.
        </p>
      </section>

      <section id="analytics" className="py-8 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold text-[#F1EFEA]">
          Analytics &amp; Service Improvements
        </h2>
        <p className="text-base text-[#D1D5DB] leading-[1.7]">
          To optimize performance and monitor application stability, ConvertZone
          integrates anonymous diagnostics and web analytics services. These
          services collect aggregate usage statistics (such as page views and
          session interactions) without collecting or inspecting your media
          files.
        </p>
      </section>

      <section id="warranty" className="py-8 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold text-[#F1EFEA]">
          Disclaimer of Warranties
        </h2>
        <p className="text-base text-[#D1D5DB] leading-[1.7]">
          ConvertZone is provided &ldquo;AS IS&rdquo; and &ldquo;AS
          AVAILABLE&rdquo; without warranties of any kind. While we strive to
          support high-performance conversion, results depend on your
          device&apos;s browser capabilities and available hardware resources.
        </p>
      </section>

      <section id="contact" className="py-8 space-y-3 scroll-mt-24">
        <h2 className="text-xl font-bold text-[#F1EFEA]">
          Privacy &amp; Service Reference
        </h2>
        <p className="text-base text-[#D1D5DB] leading-[1.7]">
          ConvertZone is provided free of charge with no sign-in or server-side
          media storage. Review our{" "}
          <a
            href="/privacy"
            className="text-[#F59E0B] hover:text-[#FBBF24] underline underline-offset-4"
          >
            Privacy Policy
          </a>{" "}
          for details on local RAM processing, or return to the{" "}
          <a
            href="/"
            className="text-[#F59E0B] hover:text-[#FBBF24] underline underline-offset-4"
          >
            Transport Bay
          </a>{" "}
          to launch a studio.
        </p>
      </section>
    </LegalDocumentShell>
  );
}
