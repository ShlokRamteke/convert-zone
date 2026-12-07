import Link from "next/link";
import ConvertZoneLogo from "@/components/ConvertZoneLogo";
import Footer from "@/components/Footer";
import {
  ArrowLeft,
  Video,
  ImageIcon,
  Music,
  Layers,
  AlertCircle,
} from "lucide-react";

export default function NotFound() {
  const navLinks = [
    { href: "/video", label: "Video" },
    { href: "/image", label: "Image" },
    { href: "/audio", label: "Audio" },
    { href: "/quick-convert", label: "Batch" },
    { href: "/privacy", label: "Privacy" },
  ];

  return (
    <div className="deck-surface min-h-screen flex flex-col justify-between">
      <div>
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
              {navLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="px-2.5 sm:px-3 py-2 rounded-sm text-[#B0B6C0] hover:text-[#F1EFEA] hover:bg-[#1D2127] transition-colors whitespace-nowrap"
                >
                  {item.label}
                </Link>
              ))}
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

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 flex items-center justify-center">
          <div className="deck-chassis-elevation border border-[#2B3038] rounded-sm p-6 sm:p-10 max-w-2xl w-full space-y-6">
            <div>
              <h1
                id="not-found-title"
                className="text-3xl sm:text-4xl font-extrabold text-[#F1EFEA] tracking-[-0.025em] leading-tight text-balance mb-3"
              >
                404 — This route does not exist
              </h1>
              <p className="text-sm sm:text-base text-[#B0B6C0] leading-relaxed max-w-[52ch]">
                The page you requested could not be found on ConvertZone. Return
                to the main intake bay or open one of the local conversion
                studios directly below.
              </p>
            </div>

            <div className="deck-well-inset border border-[#EF4444]/60 rounded-sm px-4 py-2.5 flex items-center gap-2.5 text-xs">
              <AlertCircle
                className="w-4 h-4 text-[#EF4444] shrink-0"
                strokeWidth={1.75}
              />
              <span className="text-[#FCA5A5] font-medium">
                Requested channel path is unmapped. No media or session data was affected.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 bg-[#F59E0B] hover:bg-[#FBBF24] active:translate-y-px text-[#111317] font-bold text-sm px-5 py-3 rounded-sm transition-colors min-h-[44px]"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={2} />
                <span>Return to Transport Bay</span>
              </Link>
            </div>

            <div className="pt-6 border-t border-[#2B3038]">
              <div className="text-xs font-semibold text-[#9CA3AF] mb-3">
                Jump directly to a studio
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Link
                  href="/video"
                  className="group flex items-center gap-2 px-3 py-2.5 rounded-sm bg-[#16191D] border border-[#2B3038] hover:border-[#F59E0B] text-xs font-semibold text-[#F1EFEA] transition-colors min-h-[44px]"
                >
                  <Video
                    className="w-4 h-4 text-[#B0B6C0] group-hover:text-[#F59E0B] shrink-0 transition-colors"
                    strokeWidth={1.75}
                  />
                  <span>Video</span>
                </Link>
                <Link
                  href="/image"
                  className="group flex items-center gap-2 px-3 py-2.5 rounded-sm bg-[#16191D] border border-[#2B3038] hover:border-[#F59E0B] text-xs font-semibold text-[#F1EFEA] transition-colors min-h-[44px]"
                >
                  <ImageIcon
                    className="w-4 h-4 text-[#B0B6C0] group-hover:text-[#F59E0B] shrink-0 transition-colors"
                    strokeWidth={1.75}
                  />
                  <span>Image</span>
                </Link>
                <Link
                  href="/audio"
                  className="group flex items-center gap-2 px-3 py-2.5 rounded-sm bg-[#16191D] border border-[#2B3038] hover:border-[#F59E0B] text-xs font-semibold text-[#F1EFEA] transition-colors min-h-[44px]"
                >
                  <Music
                    className="w-4 h-4 text-[#B0B6C0] group-hover:text-[#F59E0B] shrink-0 transition-colors"
                    strokeWidth={1.75}
                  />
                  <span>Audio</span>
                </Link>
                <Link
                  href="/quick-convert"
                  className="group flex items-center gap-2 px-3 py-2.5 rounded-sm bg-[#16191D] border border-[#2B3038] hover:border-[#F59E0B] text-xs font-semibold text-[#F1EFEA] transition-colors min-h-[44px]"
                >
                  <Layers
                    className="w-4 h-4 text-[#B0B6C0] group-hover:text-[#F59E0B] shrink-0 transition-colors"
                    strokeWidth={1.75}
                  />
                  <span>Batch</span>
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>

      <Footer tone="bay" />
    </div>
  );
}
