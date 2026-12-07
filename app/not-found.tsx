import Link from "next/link";
import Header from "@/components/Header";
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
  return (
    <div className="deck-surface min-h-screen flex flex-col justify-between">
      <div>
        <Header tone="bay" />

        <main id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 flex items-center justify-center">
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
                aria-hidden="true"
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
                <ArrowLeft className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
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
                    aria-hidden="true"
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
                    aria-hidden="true"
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
                    aria-hidden="true"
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
                    aria-hidden="true"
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
