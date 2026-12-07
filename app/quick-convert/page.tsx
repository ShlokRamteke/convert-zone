import { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import NoSSRWrapper from "@/components/NoSSRWrapper";
import QuickConvertWorkspace from "@/components/QuickConvertWorkspace";

export const metadata: Metadata = {
  title: "Quick Convert — Mixed-Media Local Batch Converter",
  description:
    "Drop mixed video, image, and audio files into one local queue. Auto-detects media types and converts locally inside your browser with zero uploads.",
};

export default function QuickConvertPage() {
  return (
    <div className="deck-surface min-h-screen flex flex-col justify-between">
      <div>
        <Header activeTab="batch" tone="bay" />

        <main id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#2B3038]">
            <div>
              <h1
                id="quick-convert-title"
                className="text-3xl sm:text-4xl font-extrabold text-[#F1EFEA] tracking-[-0.025em] leading-tight"
              >
                Quick Convert
              </h1>
              <p className="text-sm sm:text-base text-[#B0B6C0] mt-1.5 max-w-[60ch]">
                Drop mixed video, image, and audio files into one local queue.
                Auto-detects media types and exports locally with zero uploads.
              </p>
            </div>
            <div className="deck-tabular text-xs text-[#9CA3AF] shrink-0">
              VIDEO · IMAGE · AUDIO · AUTO-DETECT BATCH
            </div>
          </div>

          <NoSSRWrapper>
            <QuickConvertWorkspace />
          </NoSSRWrapper>
        </main>
      </div>

      <Footer tone="bay" />
    </div>
  );
}
