import { Metadata } from "next";
import ImageConverter from "@/components/ImageConverter";
import NoSSRWrapper from "@/components/NoSSRWrapper";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "Local In-Browser Image Converter & WebP Optimizer",
  description:
    "Convert and compress JPG, PNG, WebP, GIF, BMP, and TIFF images locally in your browser with zero server uploads.",
};

export default function ImagePage() {
  return (
    <div className="deck-surface min-h-screen flex flex-col justify-between">
      <div>
        <Header activeTab="image" tone="bay" />

        <main id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-6 border-b border-[#2B3038]">
            <div>
              <h1
                id="image-surface-title"
                className="text-3xl sm:text-4xl font-extrabold text-[#F1EFEA] tracking-[-0.025em] leading-tight"
              >
                Image Lab
              </h1>
              <p className="text-sm sm:text-base text-[#B0B6C0] mt-1.5 max-w-[60ch]">
                Batch convert and compress photos locally in browser memory with
                live byte-savings readouts and instant ZIP export.
              </p>
            </div>
            <div className="deck-tabular text-xs text-[#9CA3AF] shrink-0">
              JPG · JPEG · PNG · WEBP · GIF · BMP · TIFF
            </div>
          </div>

          <NoSSRWrapper>
            <ImageConverter />
          </NoSSRWrapper>
        </main>
      </div>

      <Footer tone="bay" />
    </div>
  );
}
