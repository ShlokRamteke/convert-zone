"use client";

import Link from "next/link";
import { useState, useCallback, useEffect, useRef } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { useRouter } from "next/navigation";
import ConvertZoneLogo from "@/components/ConvertZoneLogo";
import {
  Video,
  ImageIcon,
  Music,
  Layers,
  Upload,
  ArrowRight,
  AlertCircle,
  X,
  HardDrive,
  Sliders,
} from "lucide-react";

type MediaKind = "video" | "image" | "audio" | "unknown";

interface InspectedFile {
  id: string;
  name: string;
  size: number;
  mime: string;
  kind: MediaKind;
  detail: string;
}

interface StudioChannel {
  id: "video" | "image" | "audio" | "batch";
  name: string;
  route: string;
  summary: string;
  formats: string[];
  controls: string;
  ctaLabel: string;
}

const STUDIO_CHANNELS: StudioChannel[] = [
  {
    id: "video",
    name: "Video Engine",
    route: "/video",
    summary:
      "Convert, compress, trim on a visual timeline, upscale up to 4K with Lanczos resampling, or strip audio tracks.",
    formats: ["MP4", "WEBM", "MOV", "AVI", "MKV", "GIF", "MPEG", "FLV"],
    controls: "Timeline trim · 4K Lanczos · WhatsApp & Twitter presets · Audio toggle",
    ctaLabel: "Open Video Engine",
  },
  {
    id: "image",
    name: "Image Lab",
    route: "/image",
    summary:
      "Batch convert and compress photos into WebP, PNG, JPG, and legacy formats with before/after local byte comparisons.",
    formats: ["WEBP", "PNG", "JPG", "GIF", "BMP", "TIFF"],
    controls: "Convert-only, compress-only, or combined · Quality slider · Batch ZIP",
    ctaLabel: "Open Image Lab",
  },
  {
    id: "audio",
    name: "Audio Suite",
    route: "/audio",
    summary:
      "Trim regions on a WaveSurfer waveform, boost track volume, adjust sample rate and channels, or extract audio from video.",
    formats: ["MP3", "WAV", "AAC", "OGG", "FLAC", "M4A"],
    controls: "WaveSurfer region trim · 96k–320k bitrate · Volume gain · Video extract",
    ctaLabel: "Open Audio Suite",
  },
  {
    id: "batch",
    name: "Quick Convert",
    route: "/quick-convert",
    summary:
      "Auto-detect mixed media files in one local queue and convert each asset to its target container in your browser.",
    formats: ["VIDEO", "IMAGE", "AUDIO", "MULTI-QUEUE"],
    controls: "Auto MIME detection · Per-file format picker · Local RAM batch queue",
    ctaLabel: "Open Quick Convert",
  },
];

const ARCHITECTURAL_LEDGER = [
  {
    label: "Network Upload",
    localValue: "0 bytes transmitted",
    detail: "Files stay inside volatile browser memory from drop to save.",
  },
  {
    label: "Execution Runtime",
    localValue: "FFmpeg WASM + WaveSurfer",
    detail: "Runs directly on your CPU inside the active browser tab.",
  },
  {
    label: "Account & Paywall",
    localValue: "None required",
    detail: "Open any studio, convert files, and export with zero sign-in.",
  },
  {
    label: "File Size Ceiling",
    localValue: "Device memory limit",
    detail: "No server-imposed 50 MB or 100 MB caps before processing.",
  },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function detectKind(file: File): MediaKind {
  const mime = file.type.toLowerCase();
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("audio/")) return "audio";

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (["mp4", "webm", "mov", "avi", "mkv", "mpeg", "mpg", "flv"].includes(ext)) {
    return "video";
  }
  if (["png", "jpg", "jpeg", "webp", "avif", "gif", "bmp", "tiff", "tif"].includes(ext)) {
    return "image";
  }
  if (["mp3", "wav", "aac", "ogg", "flac", "m4a"].includes(ext)) {
    return "audio";
  }
  return "unknown";
}

function probeLocalMedia(file: File, kind: MediaKind): Promise<string> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const done = (detail: string) => {
      URL.revokeObjectURL(objectUrl);
      resolve(detail);
    };

    if (kind === "image") {
      const img = new window.Image();
      img.onload = () => done(`${img.naturalWidth} × ${img.naturalHeight} px`);
      img.onerror = () => done("Ready in local RAM");
      img.src = objectUrl;
      return;
    }

    if (kind === "video") {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => {
        const dims =
          video.videoWidth && video.videoHeight
            ? `${video.videoWidth} × ${video.videoHeight}`
            : "Video stream";
        const dur = formatDuration(video.duration);
        done(dur ? `${dims} · ${dur}` : dims);
      };
      video.onerror = () => done("Ready for FFmpeg WASM");
      video.src = objectUrl;
      return;
    }

    if (kind === "audio") {
      const audio = document.createElement("audio");
      audio.preload = "metadata";
      audio.onloadedmetadata = () => {
        const dur = formatDuration(audio.duration);
        done(dur ? `Duration ${dur}` : "Audio track ready");
      };
      audio.onerror = () => done("Ready for Audio Suite");
      audio.src = objectUrl;
      return;
    }

    done("Local file ready");
  });
}

export default function Home() {
  const router = useRouter();
  const [loadedFiles, setLoadedFiles] = useState<InspectedFile[]>([]);
  const [bayError, setBayError] = useState<string | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);
  const [activeFilter, setActiveFilter] = useState<"all" | "video" | "image" | "audio" | "batch">("all");
  const inspectionRunRef = useRef(0);

  const onDropAccepted = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    const runId = ++inspectionRunRef.current;
    setBayError(null);
    setIsInspecting(true);

    const inspected = await Promise.all(
      acceptedFiles.slice(0, 6).map(async (file, index) => {
        const kind = detectKind(file);
        const detail = await probeLocalMedia(file, kind);
        return {
          id: `${file.name}-${file.size}-${index}`,
          name: file.name,
          size: file.size,
          mime: file.type || file.name.split(".").pop()?.toUpperCase() || "MEDIA",
          kind,
          detail,
        };
      })
    );

    if (inspectionRunRef.current !== runId) return;
    setLoadedFiles(inspected);
    setIsInspecting(false);
  }, []);

  const onDropRejected = useCallback((rejections: FileRejection[]) => {
    const firstName = rejections[0]?.file?.name || "Selected file";
    setBayError(
      `Unsupported file "${firstName}". Load a video, image, or audio file to inspect and route locally.`
    );
  }, []);

  useEffect(() => {
    return () => {
      inspectionRunRef.current += 1;
    };
  }, []);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDropAccepted,
    onDropRejected,
    accept: {
      "video/*": [".mp4", ".webm", ".mov", ".avi", ".mkv", ".mpeg", ".flv"],
      "image/*": [".png", ".jpg", ".jpeg", ".webp", ".avif", ".gif", ".bmp", ".tiff"],
      "audio/*": [".mp3", ".wav", ".aac", ".ogg", ".flac", ".m4a"],
    },
    multiple: true,
  });

  const resolvedRoute = (() => {
    if (loadedFiles.length === 0) {
      return {
        href: "#studios",
        label: "Browse Studios",
        studio: "All Studios",
      };
    }
    const kinds = new Set(loadedFiles.map((f) => f.kind));
    if (kinds.size > 1 || loadedFiles.length > 1) {
      return {
        href: "/quick-convert",
        label: "Launch in Quick Convert",
        studio: "Quick Convert",
      };
    }
    const onlyKind = loadedFiles[0].kind;
    if (onlyKind === "image") {
      return {
        href: "/image",
        label: "Launch in Image Lab",
        studio: "Image Lab",
      };
    }
    if (onlyKind === "audio") {
      return {
        href: "/audio",
        label: "Launch in Audio Suite",
        studio: "Audio Suite",
      };
    }
    return {
      href: "/video",
      label: "Launch in Video Engine",
      studio: "Video Engine",
    };
  })();

  const totalLoadedBytes = loadedFiles.reduce((acc, item) => acc + item.size, 0);

  const visibleStudios =
    activeFilter === "all"
      ? STUDIO_CHANNELS
      : STUDIO_CHANNELS.filter((channel) => channel.id === activeFilter);

  return (
    <div className="deck-surface min-h-screen flex flex-col">
      {/* Top Broadcast Chassis Bar */}
      <header className="sticky top-0 z-40 border-b border-[#2B3038] bg-[#16191D]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2.5 shrink-0">
              <ConvertZoneLogo size={30} tone="bay" />
              <span className="text-[#F1EFEA] font-bold text-base sm:text-lg tracking-tight">
                ConvertZone
              </span>
            </Link>

            {/* Mobile Hardware Tally */}
            <div
              className="sm:hidden deck-well-inset border border-[#2B3038] rounded-sm px-2.5 py-1 flex items-center gap-2 shrink-0"
              aria-label="Zero bytes uploaded local execution status"
            >
              <span
                className="w-2 h-2 rounded-full bg-[#10B981] deck-tally-led shrink-0"
                aria-hidden="true"
              />
              <span className="deck-tabular text-[11px] font-medium text-[#F1EFEA] tracking-wide">
                0 B TX · LOCAL
              </span>
            </div>
          </div>

          <nav
            aria-label="Primary converter studios"
            className="flex items-center justify-between sm:justify-center gap-1 sm:gap-2 text-xs sm:text-sm overflow-x-auto"
          >
            <Link
              href="/video"
              className="px-2.5 sm:px-3 py-2 rounded-sm text-[#B0B6C0] hover:text-[#F1EFEA] hover:bg-[#1D2127] transition-colors whitespace-nowrap"
            >
              Video
            </Link>
            <Link
              href="/image"
              className="px-2.5 sm:px-3 py-2 rounded-sm text-[#B0B6C0] hover:text-[#F1EFEA] hover:bg-[#1D2127] transition-colors whitespace-nowrap"
            >
              Image
            </Link>
            <Link
              href="/audio"
              className="px-2.5 sm:px-3 py-2 rounded-sm text-[#B0B6C0] hover:text-[#F1EFEA] hover:bg-[#1D2127] transition-colors whitespace-nowrap"
            >
              Audio
            </Link>
            <Link
              href="/quick-convert"
              className="px-2.5 sm:px-3 py-2 rounded-sm text-[#B0B6C0] hover:text-[#F1EFEA] hover:bg-[#1D2127] transition-colors whitespace-nowrap"
            >
              Batch
            </Link>
            <Link
              href="/privacy"
              className="px-2.5 sm:px-3 py-2 rounded-sm text-[#B0B6C0] hover:text-[#F1EFEA] hover:bg-[#1D2127] transition-colors whitespace-nowrap"
            >
              Privacy
            </Link>
          </nav>

          {/* Desktop Live Hardware Tally */}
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

      <main className="flex-1">
        {/* First Viewport: Master-Control Transport Bay */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-12 sm:pt-8 sm:pb-14 lg:pt-10 lg:pb-16">
          <div className="deck-chassis-elevation border border-[#2B3038] rounded-sm overflow-hidden">
            {/* Chassis Sub-Strip */}
            <div className="border-b border-[#2B3038] bg-[#13161A] px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs tracking-wide text-[#B0B6C0]">
                <span className="text-[#F1EFEA] font-semibold">Engine Ready</span>
                <span aria-hidden="true" className="text-[#3D4450]">
                  /
                </span>
                <span>FFmpeg WASM + WaveSurfer</span>
              </div>
              <div className="hidden sm:block text-xs text-[#9CA3AF]">
                {loadedFiles.length > 0 ? (
                  <span className="deck-tabular text-[#F1EFEA]">
                    {formatBytes(totalLoadedBytes)} IN RAM · 0 B SENT
                  </span>
                ) : (
                  "Your files. Your device. Your privacy."
                )}
              </div>
            </div>

            {/* Main 12-Col Transport Faceplate */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Faceplate: Value Proposition & Primary Transport Controls */}
              <div className="lg:col-span-5 p-5 sm:p-8 lg:p-9 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#2B3038]">
                <div>
                  <h1
                    id="hero-thesis"
                    className="text-3xl sm:text-5xl font-extrabold text-[#F1EFEA] tracking-[-0.03em] leading-[1.05] text-balance mb-4"
                  >
                    Convert media locally. Zero bytes uploaded.
                  </h1>
                  <p className="text-sm sm:text-[17px] text-[#B0B6C0] leading-relaxed max-w-[46ch] mb-6 sm:mb-7">
                    Drop video, image, or audio straight into your browser&apos;s
                    memory. Convert formats, compress for messaging apps, trim
                    timelines, and boost audio without sending a single byte to
                    a server.
                  </p>

                  {/* Primary & Secondary Actuators */}
                  <div className="flex flex-wrap items-center gap-3 mb-6 sm:mb-7">
                    <button
                      id="primary-load-action"
                      type="button"
                      onClick={open}
                      className="inline-flex items-center justify-center gap-2.5 bg-[#F59E0B] hover:bg-[#FBBF24] active:translate-y-px text-[#111317] font-bold text-sm px-5 py-3 rounded-sm transition-colors min-h-[44px]"
                    >
                      <Upload className="w-4 h-4" strokeWidth={2} />
                      <span>Load Media File</span>
                    </button>
                    {loadedFiles.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => router.push(resolvedRoute.href)}
                        className="inline-flex items-center justify-center gap-2 bg-[#F59E0B] hover:bg-[#FBBF24] text-[#111317] font-bold text-sm px-5 py-3 rounded-sm transition-colors min-h-[44px]"
                      >
                        <span>{resolvedRoute.label}</span>
                        <ArrowRight className="w-4 h-4" strokeWidth={2} />
                      </button>
                    ) : (
                      <a
                        href="#studios"
                        className="inline-flex items-center justify-center gap-2 border border-[#3D4450] bg-[#16191D] hover:border-[#F1EFEA] text-[#F1EFEA] font-semibold text-sm px-5 py-3 rounded-sm transition-colors min-h-[44px]"
                      >
                        <span>{resolvedRoute.label}</span>
                        <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                      </a>
                    )}
                  </div>
                </div>

                {/* Direct Studio Patch Buttons */}
                <div className="pt-5 border-t border-[#2B3038]">
                  <div className="text-xs font-semibold text-[#9CA3AF] mb-2.5">
                    Jump straight to a studio
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2">
                    <Link
                      href="/video"
                      className="group flex items-center gap-2 px-3 py-2 rounded-sm bg-[#16191D] border border-[#2B3038] hover:border-[#F59E0B] text-xs font-semibold text-[#F1EFEA] transition-colors min-h-[44px]"
                    >
                      <Video className="w-4 h-4 text-[#B0B6C0] group-hover:text-[#F59E0B] shrink-0 transition-colors" strokeWidth={1.75} />
                      <span>Video</span>
                    </Link>
                    <Link
                      href="/image"
                      className="group flex items-center gap-2 px-3 py-2 rounded-sm bg-[#16191D] border border-[#2B3038] hover:border-[#F59E0B] text-xs font-semibold text-[#F1EFEA] transition-colors min-h-[44px]"
                    >
                      <ImageIcon className="w-4 h-4 text-[#B0B6C0] group-hover:text-[#F59E0B] shrink-0 transition-colors" strokeWidth={1.75} />
                      <span>Image</span>
                    </Link>
                    <Link
                      href="/audio"
                      className="group flex items-center gap-2 px-3 py-2 rounded-sm bg-[#16191D] border border-[#2B3038] hover:border-[#F59E0B] text-xs font-semibold text-[#F1EFEA] transition-colors min-h-[44px]"
                    >
                      <Music className="w-4 h-4 text-[#B0B6C0] group-hover:text-[#F59E0B] shrink-0 transition-colors" strokeWidth={1.75} />
                      <span>Audio</span>
                    </Link>
                    <Link
                      href="/quick-convert"
                      className="group flex items-center gap-2 px-3 py-2 rounded-sm bg-[#16191D] border border-[#2B3038] hover:border-[#F59E0B] text-xs font-semibold text-[#F1EFEA] transition-colors min-h-[44px]"
                    >
                      <Layers className="w-4 h-4 text-[#B0B6C0] group-hover:text-[#F59E0B] shrink-0 transition-colors" strokeWidth={1.75} />
                      <span>Batch</span>
                    </Link>
                  </div>
                </div>
              </div>

              {/* Right Faceplate: Recessed Interactive Media Intake Bay */}
              <div className="lg:col-span-7 p-5 sm:p-8 lg:p-9 bg-[#181B20] flex flex-col justify-between gap-4">
                <div
                  {...getRootProps()}
                  aria-label="Local media file intake dropzone"
                  className={`deck-well-inset relative rounded-sm border transition-colors p-5 sm:p-7 flex-1 min-h-[260px] flex flex-col justify-between cursor-pointer ${
                    isDragActive
                      ? "border-[#F59E0B] bg-[#1D1912]"
                      : bayError
                      ? "border-[#EF4444]"
                      : loadedFiles.length > 0
                      ? "border-[#10B981]"
                      : "border-[#2B3038] hover:border-[#525A66]"
                  }`}
                >
                  {/* Machined Bay Registration Ticks */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t-2 border-l-2 ${
                      isDragActive
                        ? "border-[#F59E0B]"
                        : loadedFiles.length > 0
                        ? "border-[#10B981]"
                        : "border-[#525A66]"
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t-2 border-r-2 ${
                      isDragActive
                        ? "border-[#F59E0B]"
                        : loadedFiles.length > 0
                        ? "border-[#10B981]"
                        : "border-[#525A66]"
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b-2 border-l-2 ${
                      isDragActive
                        ? "border-[#F59E0B]"
                        : loadedFiles.length > 0
                        ? "border-[#10B981]"
                        : "border-[#525A66]"
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b-2 border-r-2 ${
                      isDragActive
                        ? "border-[#F59E0B]"
                        : loadedFiles.length > 0
                        ? "border-[#10B981]"
                        : "border-[#525A66]"
                    }`}
                  />
                  <input {...getInputProps()} />

                  {/* Top Telemetry Bar inside Well */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[#232830]">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#B0B6C0]">
                      <HardDrive className="w-3.5 h-3.5 text-[#B0B6C0]" strokeWidth={1.75} />
                      <span>Local Intake Bay</span>
                    </div>
                    <span className="text-xs text-[#9CA3AF]">
                      {isDragActive ? (
                        "Release to load in RAM"
                      ) : isInspecting ? (
                        "Inspecting metadata..."
                      ) : loadedFiles.length > 0 ? (
                        <span className="deck-tabular text-[#10B981] font-medium">
                          {loadedFiles.length} FILE{loadedFiles.length > 1 ? "S" : ""} VERIFIED · 0 B TX
                        </span>
                      ) : (
                        "Browser RAM only · No network upload"
                      )}
                    </span>
                  </div>

                  {/* Center State: Idle vs Error vs Loaded Inspection */}
                  {bayError ? (
                    <div className="py-6 flex flex-col items-start gap-3">
                      <div className="flex items-center gap-2 text-[#FCA5A5] font-semibold text-sm">
                        <AlertCircle className="w-4 h-4 shrink-0 text-[#EF4444]" strokeWidth={1.75} />
                        <span>Incompatible File Dropped</span>
                      </div>
                      <p className="text-sm text-[#E5E7EB] leading-relaxed max-w-[48ch]">
                        {bayError}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setBayError(null);
                          open();
                        }}
                        className="mt-1 inline-flex items-center gap-2 bg-[#F59E0B] hover:bg-[#FBBF24] text-[#111317] font-semibold text-xs px-4 py-2.5 rounded-sm min-h-[40px]"
                      >
                        Choose Supported File
                      </button>
                    </div>
                  ) : loadedFiles.length > 0 ? (
                    <div
                      className="py-4 space-y-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="space-y-2 max-h-[190px] overflow-y-auto pr-1">
                        {loadedFiles.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-3 bg-[#16191D] border border-[#2B3038] px-3.5 py-2.5 rounded-sm"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold text-[#F1EFEA] truncate">
                                {item.name}
                              </div>
                              <div className="deck-tabular text-xs text-[#B0B6C0] mt-0.5">
                                {item.kind.toUpperCase()} · {item.detail}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="deck-tabular text-xs font-semibold text-[#F1EFEA]">
                                {formatBytes(item.size)}
                              </div>
                              <div className="deck-tabular text-[11px] text-[#10B981]">
                                0 B UPLOADED
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={resolvedRoute.href}
                            className="inline-flex items-center gap-2 bg-[#F59E0B] hover:bg-[#FBBF24] text-[#111317] font-bold text-xs px-4 py-2.5 rounded-sm min-h-[40px]"
                          >
                            <span>{resolvedRoute.label}</span>
                            <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                          </Link>
                          <button
                            type="button"
                            onClick={open}
                            className="inline-flex items-center gap-1.5 border border-[#3D4450] bg-[#16191D] hover:border-[#F1EFEA] text-[#F1EFEA] text-xs font-semibold px-3.5 py-2.5 rounded-sm min-h-[40px]"
                          >
                            Replace
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setLoadedFiles([]);
                            setBayError(null);
                          }}
                          className="inline-flex items-center gap-1 text-xs text-[#B0B6C0] hover:text-[#F1EFEA] px-2.5 py-2 rounded-sm min-h-[40px]"
                        >
                          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Clear Bay</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 flex flex-col items-center justify-center text-center">
                      <div className="w-11 h-11 rounded-sm border border-[#363D49] bg-[#16191D] flex items-center justify-center mb-3.5">
                        <Upload
                          className={`w-5 h-5 ${
                            isDragActive ? "text-[#F59E0B]" : "text-[#F1EFEA]"
                          }`}
                          strokeWidth={1.75}
                        />
                      </div>
                      <p className="text-base sm:text-lg font-bold text-[#F1EFEA] mb-1.5">
                        {isDragActive
                          ? "Release file to inspect locally"
                          : "Drop media files or click to browse"}
                      </p>
                      <p className="text-sm text-[#B0B6C0] max-w-[38ch]">
                        Reads metadata right inside browser memory and points you to the matching converter.
                      </p>
                    </div>
                  )}

                  {/* Bottom Supported Lanes Legend */}
                  <div className="pt-3.5 border-t border-[#232830] grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-[#9CA3AF]">
                    <div className="whitespace-nowrap">
                      <span className="text-[#F1EFEA] font-semibold mr-1.5">Video</span>
                      <span className="deck-tabular">MP4 · WEBM · MOV</span>
                    </div>
                    <div className="whitespace-nowrap">
                      <span className="text-[#F1EFEA] font-semibold mr-1.5">Image</span>
                      <span className="deck-tabular">WEBP · PNG · JPG</span>
                    </div>
                    <div className="whitespace-nowrap">
                      <span className="text-[#F1EFEA] font-semibold mr-1.5">Audio</span>
                      <span className="deck-tabular">MP3 · WAV · FLAC</span>
                    </div>
                  </div>
                </div>

                {/* Preset Readiness Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B0B6C0] px-1">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-3.5 h-3.5 text-[#B0B6C0] shrink-0" strokeWidth={1.75} />
                    <span>
                      WhatsApp &amp; Twitter presets · 4K Lanczos · WaveSurfer trimmer
                    </span>
                  </div>
                  <span className="text-[#9CA3AF] shrink-0 font-medium">
                    Free · No sign-in
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Studio Routing Patchbay */}
        <section
          id="studios"
          className="border-t border-[#2B3038] bg-[#121519] py-14 md:py-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
              <div>
                <h2 className="text-3xl sm:text-4xl font-bold text-[#F1EFEA] tracking-[-0.025em] leading-tight mb-2.5">
                  Four local conversion studios
                </h2>
                <p className="text-base text-[#B0B6C0] max-w-[58ch] leading-relaxed">
                  Each tool loads only the WebAssembly codecs and waveform
                  controls needed for that media type.
                </p>
              </div>

              {/* Interactive Channel Filter */}
              <div
                role="tablist"
                aria-label="Filter studios by media type"
                className="inline-flex flex-wrap bg-[#0E1013] border border-[#2B3038] rounded-sm p-1 gap-1 self-start"
              >
                {(
                  [
                    { id: "all", label: "All Studios" },
                    { id: "video", label: "Video" },
                    { id: "image", label: "Image" },
                    { id: "audio", label: "Audio" },
                    { id: "batch", label: "Batch" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeFilter === tab.id}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-sm transition-colors min-h-[36px] ${
                      activeFilter === tab.id
                        ? "bg-[#F59E0B] text-[#111317]"
                        : "text-[#B0B6C0] hover:text-[#F1EFEA]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Unified Patchbay Rack */}
            <div className="border border-[#2B3038] bg-[#16191D] rounded-sm divide-y divide-[#2B3038]">
              {visibleStudios.map((studio) => {
                const StudioIcon =
                  studio.id === "video"
                    ? Video
                    : studio.id === "image"
                    ? ImageIcon
                    : studio.id === "audio"
                    ? Music
                    : Layers;
                return (
                  <div
                    key={studio.id}
                    className="p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start hover:bg-[#1A1E24] transition-colors"
                  >
                    <div className="lg:col-span-4">
                      <h3 className="text-xl font-bold text-[#F1EFEA] mb-2 flex items-center gap-2.5">
                        <StudioIcon className="w-4 h-4 text-[#B0B6C0] shrink-0" strokeWidth={1.75} />
                        <span>{studio.name}</span>
                      </h3>
                      <p className="text-sm text-[#B0B6C0] leading-relaxed">
                        {studio.summary}
                      </p>
                    </div>

                    <div className="lg:col-span-5 space-y-3">
                      <div className="flex flex-wrap gap-1.5">
                        {studio.formats.map((fmt) => (
                          <span
                            key={fmt}
                            className="deck-tabular text-xs font-medium bg-[#0E1013] border border-[#2B3038] text-[#F1EFEA] px-2.5 py-1 rounded-sm"
                          >
                            {fmt}
                          </span>
                        ))}
                      </div>
                      <p className="text-xs text-[#9CA3AF]">{studio.controls}</p>
                    </div>

                    <div className="lg:col-span-3 flex lg:justify-end">
                      <Link
                        href={studio.route}
                        className="inline-flex items-center justify-center gap-2 border border-[#3D4450] bg-[#1D2127] hover:border-[#F59E0B] hover:text-[#F59E0B] text-[#F1EFEA] font-semibold text-sm px-4 py-3 rounded-sm transition-colors min-h-[44px] w-full sm:w-auto"
                      >
                        <span>{studio.ctaLabel}</span>
                        <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 3: Architectural Execution Proof */}
        <section className="border-t border-[#2B3038] bg-[#16191D] py-14 md:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <h2 className="text-3xl sm:text-4xl font-bold text-[#F1EFEA] tracking-[-0.025em] leading-tight mb-4">
                Built so your files cannot leave
              </h2>
              <p className="text-base text-[#B0B6C0] leading-relaxed max-w-[46ch] mb-6">
                Conventional online converters upload your raw footage or private
                recordings to a remote server, queue them, and hand back a
                download link. ConvertZone skips the network entirely: every
                codec step runs inside your browser&apos;s sandboxed WebAssembly
                worker.
              </p>
              <Link
                href="/privacy"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#F59E0B] hover:text-[#FBBF24] transition-colors py-2"
              >
                <span>Read the Privacy Architecture</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </Link>
            </div>

            <div className="lg:col-span-7 border border-[#2B3038] bg-[#0E1013] rounded-sm divide-y divide-[#232830]">
              {ARCHITECTURAL_LEDGER.map((row) => (
                <div
                  key={row.label}
                  className="p-5 sm:px-6 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-baseline"
                >
                  <div className="sm:col-span-4 text-xs font-semibold text-[#9CA3AF]">
                    {row.label}
                  </div>
                  <div className="sm:col-span-4 text-sm font-semibold text-[#F1EFEA]">
                    {row.localValue}
                  </div>
                  <div className="sm:col-span-4 text-xs text-[#B0B6C0] leading-relaxed">
                    {row.detail}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Chassis Footer */}
      <footer className="border-t border-[#2B3038] bg-[#121519] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-3">
            <ConvertZoneLogo size={30} tone="bay" />
            <div>
              <div className="text-sm font-bold text-[#F1EFEA]">ConvertZone</div>
              <div className="text-xs text-[#9CA3AF]">
                Your files. Your device. Your privacy.
              </div>
            </div>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#B0B6C0]"
          >
            <Link href="/video" className="hover:text-[#F1EFEA] transition-colors py-1">
              Video
            </Link>
            <Link href="/image" className="hover:text-[#F1EFEA] transition-colors py-1">
              Image
            </Link>
            <Link href="/audio" className="hover:text-[#F1EFEA] transition-colors py-1">
              Audio
            </Link>
            <Link href="/quick-convert" className="hover:text-[#F1EFEA] transition-colors py-1">
              Quick Convert
            </Link>
            <Link href="/privacy" className="hover:text-[#F1EFEA] transition-colors py-1">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-[#F1EFEA] transition-colors py-1">
              Terms of Service
            </Link>
          </nav>

          <p className="text-xs text-[#9CA3AF]">
            © {new Date().getFullYear()} ConvertZone
          </p>
        </div>
      </footer>
    </div>
  );
}
