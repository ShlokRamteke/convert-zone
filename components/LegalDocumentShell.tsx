import Link from "next/link";
import type { ReactNode } from "react";
import Header from "@/components/Header";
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
  return (
    <div className="deck-surface min-h-screen flex flex-col justify-between">
      <div>
        <Header activeTab={activeDoc} tone="bay" />

        {/* Main 12-Col Reference Frame */}
        <main id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Left Frame Rail: Document Switcher & Contents */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
              <div className="border border-[#2B3038] bg-[#121519] rounded-sm p-4 sm:p-5 space-y-4 sm:space-y-5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#2B3038]">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B0B6C0] hover:text-[#F1EFEA] transition-colors py-1 min-h-[36px]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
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
                      className={`text-center py-2 px-2 rounded-sm text-xs font-semibold transition-colors min-h-[40px] inline-flex items-center justify-center ${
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
                      className={`text-center py-2 px-2 rounded-sm text-xs font-semibold transition-colors min-h-[40px] inline-flex items-center justify-center ${
                        activeDoc === "terms"
                          ? "bg-[#F59E0B] text-[#111317] font-bold"
                          : "text-[#B0B6C0] hover:text-[#F1EFEA]"
                      }`}
                    >
                      Terms of Service
                    </Link>
                  </div>
                </div>

                {/* Mobile Collapsible Contents (keeps main heading near top on small screens) */}
                <details className="lg:hidden border-t border-[#2B3038] pt-3">
                  <summary className="text-xs font-semibold text-[#F1EFEA] cursor-pointer py-1.5 select-none">
                    Jump to Section ({sections.length})
                  </summary>
                  <nav aria-label="Document sections" className="space-y-1 pt-2">
                    {sections.map((section) => (
                      <a
                        key={section.id}
                        href={`#${section.id}`}
                        className="block py-2 px-2.5 text-sm text-[#B0B6C0] hover:text-[#F1EFEA] hover:bg-[#1D2127] rounded-sm transition-colors"
                      >
                        {section.title}
                      </a>
                    ))}
                  </nav>
                </details>

                {/* Desktop Section Index */}
                <nav aria-label="Document sections" className="hidden lg:block space-y-1">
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
                <div className="hidden lg:block pt-4 border-t border-[#2B3038] space-y-1.5 text-xs text-[#9CA3AF]">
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
