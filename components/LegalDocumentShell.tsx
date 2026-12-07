import Link from "next/link";
import type { ReactNode } from "react";
import ConvertZoneLogo from "@/components/ConvertZoneLogo";
import Footer from "@/components/Footer";
import { ArrowLeft } from "lucide-react";

export interface LegalSectionItem {
  id: string;
  title: string;
}

interface LegalDocumentShellProps {
  activeDoc: "privacy" | "terms";
  title: string;
  dateLabel: string;
  leadSummary: string;
  sections: LegalSectionItem[];
  children: ReactNode;
}

export default function LegalDocumentShell({
  activeDoc,
  title,
  dateLabel,
  leadSummary,
  sections,
  children,
}: LegalDocumentShellProps) {
  const navLinks = [
    { href: "/video", label: "Video" },
    { href: "/image", label: "Image" },
    { href: "/audio", label: "Audio" },
    { href: "/quick-convert", label: "Batch" },
    { href: "/privacy", label: "Privacy", isPrivacy: true },
  ];

  return (
    <div className="deck-surface min-h-screen flex flex-col justify-between">
      <div>
        {/* Sticky Broadcast Chassis Masthead */}
        <header className="sticky top-0 z-40 border-b border-[#2B3038] bg-[#16191D]/95 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4">
            <div className="flex items-center justify-between gap-3">
              <Link href="/" className="flex items-center gap-2.5 shrink-0">
                <ConvertZoneLogo size={30} tone="bay" />
                <span className="text-[#F1EFEA] font-bold text-base sm:text-lg tracking-tight">
                  ConvertZone
                </span>
              </Link>

              <div
                className="sm:hidden deck-well-inset border border-[#2B3038] rounded-sm px-2.5 py-1 flex items-center gap-2 shrink-0"
                aria-label="Zero bytes uploaded local execution status"
              >
                <span
                  className="w-2 h-2 rounded-full bg-[#10B981] deck-tally-led shrink-0"
                  aria-hidden="true"
                />
                <span className="deck-tabular text-xs font-medium text-[#F1EFEA] tracking-wide">
                  0 B TX · LOCAL
                </span>
              </div>
            </div>

            <nav
              aria-label="Primary converter studios"
              className="flex items-center justify-between sm:justify-center gap-1 sm:gap-2 text-xs sm:text-sm overflow-x-auto"
            >
              {navLinks.map((item) => {
                const isActive = Boolean(item.isPrivacy && activeDoc === "privacy");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`px-2.5 sm:px-3 py-2 rounded-sm transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-[#F59E0B] text-[#111317] font-bold"
                        : "text-[#B0B6C0] hover:text-[#F1EFEA] hover:bg-[#1D2127]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div
              className="hidden sm:flex deck-well-inset border border-[#2B3038] rounded-sm px-3 py-1.5 items-center gap-2.5 shrink-0"
              aria-label="Zero bytes uploaded local execution status"
            >
              <span
                className="w-2 h-2 rounded-full bg-[#10B981] deck-tally-led shrink-0"
                aria-hidden="true"
              />
              <span className="deck-tabular text-xs font-medium text-[#F1EFEA] tracking-wide">
                0 B TX · LOCAL RAM
              </span>
            </div>
          </div>
        </header>

        {/* Main 12-Col Reference Frame */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Left Frame Rail: Document Switcher & Contents */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
              <div className="border border-[#2B3038] bg-[#121519] rounded-sm p-5 space-y-5">
                <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#2B3038]">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B0B6C0] hover:text-[#F1EFEA] transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Back to Transport Bay</span>
                  </Link>
                </div>

                {/* Document Switcher */}
                <div>
                  <div className="text-xs font-semibold text-[#9CA3AF] mb-2">
                    Legal Reference
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 bg-[#0E1013] border border-[#2B3038] p-1 rounded-sm">
                    <Link
                      href="/privacy"
                      aria-current={activeDoc === "privacy" ? "page" : undefined}
                      className={`text-center py-2 px-2 rounded-sm text-xs font-semibold transition-colors ${
                        activeDoc === "privacy"
                          ? "bg-[#F59E0B] text-[#111317] font-bold"
                          : "text-[#B0B6C0] hover:text-[#F1EFEA]"
                      }`}
                    >
                      Privacy Policy
                    </Link>
                    <Link
                      href="/terms"
                      aria-current={activeDoc === "terms" ? "page" : undefined}
                      className={`text-center py-2 px-2 rounded-sm text-xs font-semibold transition-colors ${
                        activeDoc === "terms"
                          ? "bg-[#F59E0B] text-[#111317] font-bold"
                          : "text-[#B0B6C0] hover:text-[#F1EFEA]"
                      }`}
                    >
                      Terms of Service
                    </Link>
                  </div>
                </div>

                {/* Section Index */}
                <nav aria-label="Document sections" className="space-y-1">
                  <div className="text-xs font-semibold text-[#9CA3AF] mb-2">
                    Contents
                  </div>
                  {sections.map((section) => (
                    <a
                      key={section.id}
                      href={`#${section.id}`}
                      className="block py-1.5 px-2.5 text-sm text-[#B0B6C0] hover:text-[#F1EFEA] hover:bg-[#1D2127] rounded-sm transition-colors"
                    >
                      {section.title}
                    </a>
                  ))}
                </nav>

                {/* Metadata Footer inside Rail */}
                <div className="pt-4 border-t border-[#2B3038] space-y-1.5 text-xs text-[#9CA3AF]">
                  <div className="flex justify-between gap-2">
                    <span>Status</span>
                    <span className="text-[#F1EFEA] font-medium">{dateLabel}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Media Processing</span>
                    <span className="text-[#F1EFEA] font-medium">Local RAM Only</span>
                  </div>
                </div>
              </div>
            </aside>

            {/* Right Calm Reading Column */}
            <article className="lg:col-span-8 max-w-[68ch]">
              <header className="pb-7 border-b border-[#2B3038]">
                <h1
                  id="legal-doc-title"
                  className="text-3xl sm:text-4xl font-extrabold text-[#F1EFEA] tracking-[-0.025em] leading-tight"
                >
                  {title}
                </h1>
                <p className="text-base sm:text-[17px] text-[#B0B6C0] leading-[1.65] mt-3">
                  {leadSummary}
                </p>
                <p className="text-xs text-[#9CA3AF] mt-4">{dateLabel}</p>
              </header>

              <div className="divide-y divide-[#2B3038]">{children}</div>
            </article>
          </div>
        </main>
      </div>

      <Footer tone="bay" />
    </div>
  );
}
