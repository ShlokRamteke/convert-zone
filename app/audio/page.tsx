import { Metadata } from "next";
import AudioConverter from "@/components/AudioConverter";
import NoSSRWrapper from "@/components/NoSSRWrapper";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "Local In-Browser Audio Converter, Booster & Waveform Trimmer",
  description:
    "Convert, boost volume, normalize, and trim MP3, WAV, AAC, FLAC audio directly in your browser. 100% private.",
};

export default function AudioPage() {
  return (
    <div className="deck-surface min-h-screen flex flex-col justify-between">
      <div>
        <Header activeTab="audio" tone="bay" />

        <main id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-6 border-b border-[#2B3038]">
            <div>
              <h1
                id="audio-surface-title"
                className="text-3xl sm:text-4xl font-extrabold text-[#F1EFEA] tracking-[-0.025em] leading-tight"
              >
                Audio Suite
              </h1>
              <p className="text-sm sm:text-base text-[#B0B6C0] mt-1.5 max-w-[60ch]">
                Convert formats, trim waveforms, boost track volume, or extract
                audio from video locally inside your browser.
              </p>
            </div>
            <div className="deck-tabular text-xs text-[#9CA3AF] shrink-0">
              MP3 · WAV · AAC · OGG · FLAC · M4A · VIDEO EXTRACT
            </div>
          </div>

          <NoSSRWrapper>
            <AudioConverter />
          </NoSSRWrapper>
        </main>
      </div>

      <Footer tone="bay" />
    </div>
  );
}
