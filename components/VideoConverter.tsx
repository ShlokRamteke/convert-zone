"use client";

import { useCallback, useState, useRef, useEffect } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { convertFile, formatFileSize, RESOLUTION_PRESETS } from "@/lib/ffmpeg-utils";
import { consumePendingIntakeFiles } from "@/lib/intake-handoff";
import VideoTimelineTrimmer from "./VideoTimelineTrimmer";
import {
  FileVideo,
  Upload,
  Volume2,
  VolumeX,
  Sliders,
  AlertCircle,
  Loader2,
  Zap,
  Check,
  X,
  Download,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const VIDEO_FORMATS = ["mp4", "webm", "mov", "gif", "avi", "mkv"];

const RESOLUTIONS = [
  { value: "original", label: "Original Resolution" },
  { value: "4k", label: "4K UHD (3840×2160 · Lanczos)" },
  { value: "1080p", label: "1080p (Full HD)" },
  { value: "720p", label: "720p (HD)" },
  { value: "480p", label: "480p (SD)" },
  { value: "360p", label: "360p (Compact)" },
];

const FPS_OPTIONS = [
  { value: 0, label: "Original FPS" },
  { value: 24, label: "24 fps (Cinema)" },
  { value: 30, label: "30 fps (Standard)" },
  { value: 60, label: "60 fps (Smooth)" },
];

type PresetId = "custom" | "whatsapp" | "twitter" | "4k";

const PLATFORM_PRESETS: {
  id: PresetId;
  label: string;
  hint: string;
}[] = [
  { id: "custom", label: "Custom", hint: "Manual settings" },
  { id: "whatsapp", label: "WhatsApp", hint: "MP4 · 720p · Compact" },
  { id: "twitter", label: "Twitter / X", hint: "MP4 · 1080p · 30fps" },
  { id: "4k", label: "4K Lanczos", hint: "MP4 · 3840×2160" },
];

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${hours.toString().padStart(2, "0")}:${minutes
    .toString()
    .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function parseTimeToSeconds(timeString: string): number {
  const parts = timeString.split(":").map(Number);
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0;
}

/**
 * Extracts the frame rate (FPS) from an MP4/MOV file header using binary inspection.
 */
async function parseMp4Fps(file: File): Promise<number | null> {
  try {
    const headerSize = Math.min(file.size, 1024 * 1024);
    const buffer = await file.slice(0, headerSize).arrayBuffer();
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);

    const findBox = (name: string, start = 0): number => {
      const nameBytes = new TextEncoder().encode(name);
      for (let i = start; i < bytes.length - 8; i++) {
        if (
          bytes[i] === nameBytes[0] &&
          bytes[i + 1] === nameBytes[1] &&
          bytes[i + 2] === nameBytes[2] &&
          bytes[i + 3] === nameBytes[3]
        ) {
          const size = view.getUint32(i - 4);
          if (size > 0 && i - 4 + size <= file.size) {
            return i - 4;
          }
        }
      }
      return -1;
    };

    const mdhdOffset = findBox("mdhd");
    if (mdhdOffset === -1) return null;

    const version = view.getUint8(mdhdOffset + 8);
    let timescale = 0;
    if (version === 0) {
      timescale = view.getUint32(mdhdOffset + 20);
    } else {
      timescale = view.getUint32(mdhdOffset + 28);
    }

    const sttsOffset = findBox("stts");
    if (sttsOffset === -1) return null;

    const entryCount = view.getUint32(sttsOffset + 12);
    if (entryCount === 0) return null;

    const sampleDelta = view.getUint32(sttsOffset + 20);

    if (sampleDelta > 0 && timescale > 0) {
      const fps = Math.round(timescale / sampleDelta);
      if (fps > 0 && fps < 1000) {
        return fps;
      }
    }
  } catch (e) {
    console.warn("Failed to parse MP4 FPS:", e);
  }
  return null;
}

export default function VideoConverter() {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [converting, setConverting] = useState(false);
  const [convertedResult, setConvertedResult] = useState<{
    filename: string;
    size: number;
    downloadUrl: string;
  } | null>(null);
  const [activePreset, setActivePreset] = useState<PresetId>("custom");
  const [targetFormat, setTargetFormat] = useState("mp4");
  const [resolution, setResolution] = useState("original");
  const [quality, setQuality] = useState(55);
  const [fps, setFps] = useState(0);
  const [removeAudio, setRemoveAudio] = useState(false);
  const [trimEnabled, setTrimEnabled] = useState(false);
  const [startTime, setStartTime] = useState("00:00:00");
  const [endTime, setEndTime] = useState("00:00:00");
  const [previewUnavailable, setPreviewUnavailable] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const [videoMetadata, setVideoMetadata] = useState<{
    width?: number;
    height?: number;
    fps?: number;
    duration?: number;
  }>({});
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      if (convertedResult?.downloadUrl) {
        URL.revokeObjectURL(convertedResult.downloadUrl);
      }
    };
  }, [convertedResult]);

  const applyPreset = (presetId: PresetId) => {
    setActivePreset(presetId);
    if (convertedResult) {
      setConvertedResult(null);
      setSettingsNotice("Preset updated—click Convert Video to encode.");
    }
    if (presetId === "whatsapp") {
      setTargetFormat("mp4");
      setResolution("720p");
      setQuality(35);
      setFps(30);
      setRemoveAudio(false);
    } else if (presetId === "twitter") {
      setTargetFormat("mp4");
      setResolution("1080p");
      setQuality(55);
      setFps(30);
      setRemoveAudio(false);
    } else if (presetId === "4k") {
      setTargetFormat("mp4");
      setResolution("4k");
      setQuality(75);
      setFps(0);
    }
  };

  const handleManualSettingChange = (action: () => void, label: string) => {
    setActivePreset("custom");
    if (convertedResult) {
      setConvertedResult(null);
      setSettingsNotice(`${label} updated—click Convert Video to re-encode.`);
    }
    action();
  };

  const onDropAccepted = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    const selectedFile = acceptedFiles[0];
    setIntakeError(null);
    setSettingsNotice(null);
    setConvertedResult(null);
    setPreviewUnavailable(false);
    setFile(selectedFile);
    setVideoMetadata({});
    setTrimEnabled(false);
    setStartTime("00:00:00");
    setEndTime("00:00:00");

    const url = URL.createObjectURL(selectedFile);
    setVideoUrl(url);

    const probe = document.createElement("video");
    probe.preload = "metadata";
    probe.src = url;

    probe.onloadedmetadata = async () => {
      const duration = Math.floor(probe.duration);
      const parsedFps = await parseMp4Fps(selectedFile);
      setVideoMetadata({
        width: probe.videoWidth,
        height: probe.videoHeight,
        fps: parsedFps || 30,
        duration,
      });
      setEndTime(formatTime(duration));
    };

    probe.onerror = () => {
      setVideoMetadata({});
      setPreviewUnavailable(true);
    };
  }, []);

  useEffect(() => {
    const handoffFiles = consumePendingIntakeFiles("/video");
    if (handoffFiles.length > 0) {
      onDropAccepted(handoffFiles);
    }
  }, [onDropAccepted]);

  const onDropRejected = useCallback((rejections: FileRejection[]) => {
    const first = rejections[0];
    const name = first?.file?.name || "Selected file";
    const reason = first?.errors?.[0]?.message || "Unsupported format";
    setIntakeError(
      `Could not load "${name}": ${reason}. Load MP4, MOV, WebM, AVI, MKV, MPEG, or FLV video files.`
    );
  }, []);

  const clearVideo = () => {
    setFile(null);
    setVideoMetadata({});
    setPreviewUnavailable(false);
    setTrimEnabled(false);
    setConvertedResult(null);
    setSettingsNotice(null);
    setIntakeError(null);
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }
  };

  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    onDropAccepted,
    onDropRejected,
    noKeyboard: true,
    accept: {
      "video/*": [".mp4", ".mov", ".webm", ".avi", ".mkv", ".mpeg", ".mpg", ".flv"],
    },
    maxFiles: 1,
  });

  const convert = async () => {
    if (!file || converting) return;
    setSettingsNotice(null);

    try {
      setConverting(true);
      setProgress(0);

      const resolutionOptions =
        resolution === "original"
          ? {}
          : {
              resolution: resolution as keyof typeof RESOLUTION_PRESETS,
            };

      const conversionOptions: Record<string, unknown> = {
        quality,
        preset: "ultrafast",
        ...resolutionOptions,
        onProgress: (prog: number) => {
          setProgress(prog);
        },
      };

      if (fps > 0) {
        conversionOptions.fps = fps;
      }

      if (removeAudio) {
        conversionOptions.removeAudio = true;
      }

      if (trimEnabled) {
        const startSeconds = parseTimeToSeconds(startTime);
        const endSeconds = parseTimeToSeconds(endTime);
        const duration = endSeconds - startSeconds;

        if (duration > 0) {
          conversionOptions.startTime = startTime;
          conversionOptions.duration = formatTime(duration);
        }
      }

      const result = await convertFile(file, targetFormat, conversionOptions);

      const url = URL.createObjectURL(result.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      a.click();

      setConvertedResult({
        filename: result.filename,
        size: result.convertedSize,
        downloadUrl: url,
      });

      toast({
        title: "Video converted locally",
        description: `${result.filename} saved directly to your device (0 bytes uploaded).`,
      });
    } catch (error: any) {
      console.error("Error during conversion:", error);
      toast({
        title: "Conversion error",
        description:
          error?.message || String(error) || "Failed to convert video. Please try another format or preset.",
        variant: "destructive",
      });
    } finally {
      setConverting(false);
      setProgress(0);
    }
  };

  const getQualityLabel = () => {
    if (quality <= 30) return "Compact Size";
    if (quality <= 65) return "Balanced";
    return "High Quality";
  };

  return (
    <div className="space-y-5">
      {/* Platform Preset Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#121519] border border-[#2B3038] rounded-sm px-4 py-3">
        <div className="text-xs font-semibold text-[#B0B6C0]">
          Quick Platform Presets
        </div>
        <div
          role="group"
          aria-label="Platform encoding presets"
          className="flex flex-wrap gap-1.5"
        >
          {PLATFORM_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`px-3 py-2 rounded-sm text-xs border transition-colors min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-2 ${
                  active
                    ? "bg-[#F59E0B] text-[#111317] border-[#F59E0B] font-bold"
                    : "bg-[#0E1013] text-[#B0B6C0] border-[#2B3038] hover:text-[#F1EFEA] hover:border-[#525A66] font-semibold"
                }`}
              >
                <span>{preset.label}</span>
                {preset.id !== "custom" && (
                  <span
                    className={`hidden md:inline deck-tabular ${
                      active ? "text-[#111317]/80" : "text-[#9CA3AF]"
                    }`}
                  >
                    {preset.hint}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Video Intake Strip */}
      <div
        {...getRootProps()}
        aria-label="Local video intake dropzone"
        className={`deck-well-inset relative border rounded-sm px-5 py-4 sm:px-6 cursor-pointer transition-colors ${
          isDragActive
            ? "border-[#F59E0B] bg-[#1D1912]"
            : intakeError
            ? "border-[#EF4444]"
            : file
            ? "border-[#10B981]"
            : "border-[#2B3038] hover:border-[#525A66]"
        }`}
      >
        <input {...getInputProps()} />

        {/* Machined corner ticks */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1.5 left-1.5 w-2 h-2 border-t-2 border-l-2 ${
            isDragActive
              ? "border-[#F59E0B]"
              : file
              ? "border-[#10B981]"
              : "border-[#525A66]"
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1.5 right-1.5 w-2 h-2 border-t-2 border-r-2 ${
            isDragActive
              ? "border-[#F59E0B]"
              : file
              ? "border-[#10B981]"
              : "border-[#525A66]"
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-1.5 left-1.5 w-2 h-2 border-b-2 border-l-2 ${
            isDragActive
              ? "border-[#F59E0B]"
              : file
              ? "border-[#10B981]"
              : "border-[#525A66]"
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-1.5 right-1.5 w-2 h-2 border-b-2 border-r-2 ${
            isDragActive
              ? "border-[#F59E0B]"
              : file
              ? "border-[#10B981]"
              : "border-[#525A66]"
          }`}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 text-sm sm:text-base font-bold text-[#F1EFEA]">
              <Upload
                aria-hidden="true"
                className={`w-4 h-4 shrink-0 ${
                  isDragActive ? "text-[#F59E0B]" : "text-[#B0B6C0]"
                }`}
                strokeWidth={1.75}
              />
              <span>
                {isDragActive
                  ? "Release video to load into browser RAM"
                  : file
                  ? `Loaded: ${file.name}`
                  : "Drop MP4, MOV, WebM, AVI, or MKV video, or click to browse"}
              </span>
            </div>
            <p className="text-xs text-[#9CA3AF]">
              Supports{" "}
              <span className="deck-tabular text-[#B0B6C0]">
                MP4 · MOV · WEBM · AVI · MKV · MPEG · FLV
              </span>{" "}
              processed inside browser RAM.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              id="video-load-action"
              type="button"
              onClick={open}
              className="inline-flex items-center justify-center gap-2 bg-[#F59E0B] hover:bg-[#FBBF24] active:translate-y-px text-[#111317] font-bold text-xs sm:text-sm px-5 py-3 rounded-sm transition-colors min-h-[44px]"
            >
              <Upload className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              <span>{file ? "Replace Video" : "Load Video File"}</span>
            </button>
            {file && (
              <button
                type="button"
                onClick={clearVideo}
                aria-label="Clear loaded video"
                className="inline-flex items-center justify-center border border-[#3D4450] bg-[#16191D] hover:border-[#F1EFEA] text-[#B0B6C0] hover:text-[#F1EFEA] px-3 py-3 rounded-sm min-h-[44px] min-w-[44px]"
              >
                <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {intakeError && (
          <div
            role="alert"
            onClick={(e) => e.stopPropagation()}
            className="mt-3 pt-3 border-t border-[#2B3038] flex flex-wrap items-center justify-between gap-2 text-xs text-[#FCA5A5]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{intakeError}</span>
            </div>
            <button
              type="button"
              onClick={() => setIntakeError(null)}
              className="text-[#B0B6C0] hover:text-[#F1EFEA] px-3 py-2 min-h-[40px]"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* 7 / 5 Master Monitor + Encode Console Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left 7-col: 16:9 Local Video Monitor & Telemetry */}
        <div className="lg:col-span-7 deck-chassis-elevation border border-[#2B3038] rounded-sm p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileVideo className="w-4 h-4 text-[#B0B6C0]" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="text-base font-bold text-[#F1EFEA]">
                Local Video Monitor
              </h2>
            </div>
            {file && (
              <span className="deck-tabular text-xs text-[#10B981]">
                0 B UPLOADED
              </span>
            )}
          </div>

          <div className="deck-well-inset border border-[#232830] rounded-sm aspect-video overflow-hidden flex items-center justify-center relative">
            {file && videoUrl && !previewUnavailable ? (
              <video
                ref={videoRef}
                src={videoUrl}
                className="w-full h-full object-contain bg-[#0E1013]"
                controls
              />
            ) : file && previewUnavailable ? (
              <div className="px-6 text-center space-y-2">
                <AlertCircle className="w-6 h-6 text-[#F59E0B] mx-auto" strokeWidth={1.75} />
                <p className="text-sm font-semibold text-[#F1EFEA]">
                  Native browser preview unavailable for this container
                </p>
                <p className="text-xs text-[#9CA3AF] max-w-[44ch] mx-auto">
                  Your browser cannot play this codec directly (common with MKV or AVI),
                  but FFmpeg WASM can convert it locally into MP4, WebM, MOV, or GIF.
                </p>
              </div>
            ) : (
              <div className="px-6 text-center space-y-1.5">
                <p className="text-sm font-semibold text-[#F1EFEA]">
                  16:9 Preview Monitor Idle
                </p>
                <p className="text-xs text-[#9CA3AF] max-w-[42ch] mx-auto">
                  Load a video above to inspect resolution, FPS, duration, and scrub
                  trim points before encoding.
                </p>
              </div>
            )}
          </div>

          {/* Source Telemetry Readout Bar */}
          <div className="deck-well-inset border border-[#232830] rounded-sm px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#F1EFEA] truncate max-w-[260px]">
              {file ? file.name : "No source loaded"}
            </span>
            <div className="deck-tabular text-xs text-[#B0B6C0] flex flex-wrap items-center gap-3">
              {videoMetadata.width && videoMetadata.height && (
                <span>
                  {videoMetadata.width}×{videoMetadata.height}
                </span>
              )}
              {videoMetadata.fps && <span>{videoMetadata.fps} fps</span>}
              {typeof videoMetadata.duration === "number" && (
                <span>{formatTime(videoMetadata.duration)}</span>
              )}
              <span>{file ? formatFileSize(file.size) : "0 B"}</span>
            </div>
          </div>
        </div>

        {/* Right 5-col: Output & Encode Console */}
        <div className="lg:col-span-5 deck-chassis-elevation border border-[#2B3038] rounded-sm p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#B0B6C0]" strokeWidth={1.75} aria-hidden="true" />
                <h2 className="text-base font-bold text-[#F1EFEA]">
                  Output &amp; Encode Console
                </h2>
              </div>
              <span className="deck-tabular text-xs text-[#9CA3AF]">
                {targetFormat.toUpperCase()} ·{" "}
                {resolution === "original" ? "ORIG" : resolution.toUpperCase()}
              </span>
            </div>

            {/* Output Format */}
            <div>
              <span className="block text-xs font-semibold text-[#B0B6C0] mb-1.5">
                Output Format
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 gap-2">
                {VIDEO_FORMATS.map((fmt) => {
                  const active = targetFormat === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() =>
                        handleManualSettingChange(() => setTargetFormat(fmt), "Output format")
                      }
                      className={`deck-tabular py-2 px-2 rounded-sm text-xs font-semibold border transition-colors min-h-[38px] ${
                        active
                          ? "bg-[#F59E0B] text-[#111317] border-[#F59E0B] font-bold"
                          : "bg-[#0E1013] text-[#B0B6C0] border-[#2B3038] hover:text-[#F1EFEA] hover:border-[#525A66]"
                      }`}
                    >
                      {fmt.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Resolution */}
            <div>
              <label
                htmlFor="video-resolution-select"
                className="block text-xs font-semibold text-[#B0B6C0] mb-1.5"
              >
                Resolution (Lanczos Scaling)
              </label>
              <select
                id="video-resolution-select"
                value={resolution}
                onChange={(e) =>
                  handleManualSettingChange(() => setResolution(e.target.value), "Resolution")
                }
                className="w-full px-3.5 py-2.5 border border-[#2B3038] rounded-sm text-sm bg-[#0E1013] text-[#F1EFEA]"
              >
                {RESOLUTIONS.map((res) => (
                  <option key={res.value} value={res.value}>
                    {res.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Quality Slider */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label
                  htmlFor="video-quality-range"
                  className="font-semibold text-[#B0B6C0]"
                >
                  Encoding Quality
                </label>
                <span className="deck-tabular text-[#F1EFEA] font-semibold">
                  {quality}% · {getQualityLabel()}
                </span>
              </div>
              <input
                id="video-quality-range"
                type="range"
                min="1"
                max="100"
                value={quality}
                onChange={(e) =>
                  handleManualSettingChange(() => setQuality(Number(e.target.value)), "Quality")
                }
                className="deck-range w-full h-2"
              />
              <div className="flex justify-between text-xs text-[#9CA3AF] mt-1">
                <span>Smaller File</span>
                <span>Higher Fidelity</span>
              </div>
            </div>

            {/* FPS & Audio Track */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="video-fps-select"
                  className="block text-xs font-semibold text-[#B0B6C0] mb-1.5"
                >
                  Frame Rate
                </label>
                <select
                  id="video-fps-select"
                  value={fps}
                  onChange={(e) =>
                    handleManualSettingChange(() => setFps(Number(e.target.value)), "Frame rate")
                  }
                  className="w-full px-3 py-2 border border-[#2B3038] rounded-sm text-xs bg-[#0E1013] text-[#F1EFEA]"
                >
                  {FPS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#B0B6C0] mb-1.5">
                  Audio Stream
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!removeAudio}
                  onClick={() =>
                    handleManualSettingChange(
                      () => setRemoveAudio(!removeAudio),
                      "Audio stream"
                    )
                  }
                  className={`w-full px-3 py-2 border rounded-sm text-xs font-semibold inline-flex items-center justify-between gap-2 transition-colors min-h-[42px] sm:min-h-[38px] ${
                    removeAudio
                      ? "bg-[#16191D] border-[#F59E0B] text-[#F59E0B]"
                      : "bg-[#0E1013] border-[#2B3038] text-[#F1EFEA] hover:border-[#525A66]"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {removeAudio ? (
                      <VolumeX className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>{removeAudio ? "Audio Muted" : "Audio Kept"}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-7 h-4 rounded-sm border p-0.5 flex items-center transition-colors ${
                      removeAudio
                        ? "bg-[#1D2127] border-[#F59E0B] justify-start"
                        : "bg-[#1D2127] border-[#10B981] justify-end"
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-sm ${
                        removeAudio ? "bg-[#F59E0B]" : "bg-[#10B981]"
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Convert Actuator & Progress */}
          <div className="space-y-3 pt-3 border-t border-[#2B3038]">
            {settingsNotice && (
              <p role="status" aria-live="polite" className="text-xs text-[#F59E0B]">
                {settingsNotice}
              </p>
            )}

            {convertedResult && !converting && (
              <div className="deck-well-inset border border-[#2B3038] rounded-sm px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0 flex-1 flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span className="text-[#F1EFEA] truncate">{convertedResult.filename}</span>
                  <span className="deck-tabular text-[#10B981] shrink-0">
                    {formatFileSize(convertedResult.size)} · 0 B TX
                  </span>
                </div>
                <a
                  href={convertedResult.downloadUrl}
                  download={convertedResult.filename}
                  className="inline-flex items-center gap-1.5 bg-[#F59E0B] hover:bg-[#FBBF24] text-[#111317] font-bold px-3 py-1.5 rounded-sm transition-colors min-h-[36px] shrink-0"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>Download</span>
                </a>
              </div>
            )}

            {converting && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#B0B6C0]">Encoding in local RAM...</span>
                  <span className="deck-tabular text-[#F1EFEA] font-semibold">
                    {progress}%
                  </span>
                </div>
                <progress
                  className="deck-progress w-full"
                  max={100}
                  value={progress}
                  aria-label="Video conversion progress"
                />
              </div>
            )}

            <button
              type="button"
              onClick={convert}
              disabled={!file || converting}
              aria-busy={converting}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#F59E0B] hover:bg-[#FBBF24] active:translate-y-px text-[#111317] px-5 py-3 rounded-sm text-sm font-bold transition-colors min-h-[44px] disabled:bg-[#1D2127] disabled:text-[#9CA3AF] disabled:border disabled:border-[#2B3038] disabled:cursor-not-allowed"
            >
              {converting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                  <span>Converting Locally ({progress}%)</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  <span>Convert Video</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Full-Width Video Timeline Trimmer */}
      <VideoTimelineTrimmer
        videoRef={videoRef}
        duration={videoMetadata.duration || 0}
        hasFile={Boolean(file)}
        previewUnavailable={previewUnavailable}
        trimEnabled={trimEnabled}
        onToggleTrim={setTrimEnabled}
        onTrimChange={(start, end) => {
          setStartTime(start);
          setEndTime(end);
        }}
      />
    </div>
  );
}
