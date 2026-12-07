import { Metadata } from "next";
import NoSSRWrapper from "@/components/NoSSRWrapper";
import VideoConverter from "@/components/VideoConverter";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "Local In-Browser Video Converter, Upscaler & Trimmer",
  description:
    "Convert, trim, crop, and upscale videos directly in your browser with WebAssembly FFmpeg. Zero file uploads, 100% private.",
};

export default function VideoPage() {
  return (
    <div className="deck-surface min-h-screen flex flex-col justify-between">
      <div>
        <Header activeTab="video" tone="bay" />

        <main id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-6 border-b border-[#2B3038]">
            <div>
              <h1
                id="video-surface-title"
                className="text-3xl sm:text-4xl font-extrabold text-[#F1EFEA] tracking-[-0.025em] leading-tight"
              >
                Video Engine
              </h1>
              <p className="text-sm sm:text-base text-[#B0B6C0] mt-1.5 max-w-[60ch]">
                Convert formats, apply WhatsApp or Twitter/X presets, upscale up
                to 4K Lanczos, mute audio, or trim clips locally in your browser.
              </p>
            </div>
            <div className="deck-tabular text-xs text-[#9CA3AF] shrink-0">
              MP4 · WEBM · MOV · GIF · AVI · MKV · 4K LANCZOS
            </div>
          </div>

          <NoSSRWrapper>
            <VideoConverter />
          </NoSSRWrapper>
        </main>
      </div>

      <Footer tone="bay" />
    </div>
  );
}
