"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { convertAudio } from "@/lib/ffmpeg-utils";
import { createZipArchive } from "@/lib/zip-utils";
import { consumePendingIntakeFiles } from "@/lib/intake-handoff";
import {
  Upload,
  Zap,
  X,
  Check,
  Loader2,
  FileAudio,
  FileVideo,
  Download,
  Trash2,
  Volume2,
  AlertCircle,
  Sliders,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import AudioWaveformTrimmer from "./AudioWaveformTrimmer";

const AUDIO_FORMATS = [
  { value: "mp3", label: "MP3 Audio (.mp3)" },
  { value: "wav", label: "WAV Uncompressed (.wav)" },
  { value: "aac", label: "AAC Audio (.aac)" },
  { value: "ogg", label: "OGG Vorbis (.ogg)" },
  { value: "flac", label: "FLAC Lossless (.flac)" },
  { value: "m4a", label: "M4A Audio (.m4a)" },
];

const QUALITY_PRESETS = [
  { label: "64k", value: "64" },
  { label: "128k", value: "128" },
  { label: "192k", value: "192" },
  { label: "320k", value: "320" },
];

const SAMPLE_RATES = [
  { value: 0, label: "Original" },
  { value: 48000, label: "48 kHz (Studio)" },
  { value: 44100, label: "44.1 kHz (CD)" },
  { value: 22050, label: "22.05 kHz (Low)" },
];

const CHANNELS_OPTIONS = [
  { value: 0, label: "Original" },
  { value: 2, label: "Stereo (2 ch)" },
  { value: 1, label: "Mono (1 ch)" },
];

const VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov", "avi", "mkv", "mpeg", "mpg", "flv"]);

type FileStatus = "waiting" | "converting" | "completed" | "error";

interface FileWithStatus {
  id: string;
  file: File;
  isVideoSource: boolean;
  status: FileStatus;
  progress: number;
  convertedSize?: number;
  downloadUrl?: string;
  errorMessage?: string;
}

function isVideoInput(file: File): boolean {
  if (file.type.toLowerCase().startsWith("video/")) return true;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return VIDEO_EXTENSIONS.has(ext);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface TrimRange {
  enabled: boolean;
  startTime: string;
  durationSec: number;
}

export default function AudioConverter() {
  const [files, setFiles] = useState<FileWithStatus[]>([]);
  const [inspectedIndex, setInspectedIndex] = useState(0);
  const [converting, setConverting] = useState(false);
  const [targetFormat, setTargetFormat] = useState("mp3");
  const [quality, setQuality] = useState("320");
  const [trimById, setTrimById] = useState<Record<string, TrimRange>>({});
  const [volume, setVolume] = useState(100);
  const [sampleRate, setSampleRate] = useState(0);
  const [channels, setChannels] = useState(0);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const { toast } = useToast();

  const downloadUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      downloadUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const resetCompletedToWaiting = (reason: string) => {
    setFiles((prev) => {
      const hadCompleted = prev.some((f) => f.status === "completed");
      if (hadCompleted) {
        setSettingsNotice(`${reason} updated—convert queued tracks to apply.`);
      }
      return prev.map((f) => {
        if (f.status === "completed" || f.status === "error") {
          if (f.downloadUrl) URL.revokeObjectURL(f.downloadUrl);
          return {
            ...f,
            status: "waiting",
            progress: 0,
            downloadUrl: undefined,
            convertedSize: undefined,
            errorMessage: undefined,
          };
        }
        return f;
      });
    });
  };

  const onDropAccepted = useCallback((acceptedFiles: File[]) => {
    if (!acceptedFiles?.length) return;
    setIntakeError(null);
    setSettingsNotice(null);

    const newFiles: FileWithStatus[] = acceptedFiles.map((file, idx) => ({
      id: `${file.name}-${file.size}-${Date.now()}-${idx}`,
      file,
      isVideoSource: isVideoInput(file),
      status: "waiting",
      progress: 0,
    }));

    setFiles((prev) => {
      const combined = [...prev, ...newFiles].slice(0, 10);
      if (prev.length + newFiles.length > 10) {
        setIntakeError("Queue capped at 10 files per batch to protect browser memory.");
      }
      return combined;
    });
  }, []);

  useEffect(() => {
    const handoffFiles = consumePendingIntakeFiles("/audio");
    if (handoffFiles.length > 0) {
      onDropAccepted(handoffFiles);
    }
  }, [onDropAccepted]);

  const onDropRejected = useCallback((rejections: FileRejection[]) => {
    const first = rejections[0];
    const name = first?.file?.name || "Selected file";
    const reason = first?.errors?.[0]?.message || "Unsupported file format";
    setIntakeError(`Could not load "${name}": ${reason}. Load audio or MP4/WEBM/MOV/AVI/MKV video files.`);
  }, []);

  const removeFile = (index: number) => {
    setFiles((prev) => {
      const target = prev[index];
      if (target?.downloadUrl) {
        URL.revokeObjectURL(target.downloadUrl);
      }
      if (target) {
        setTrimById((prevTrims) => {
          if (!(target.id in prevTrims)) return prevTrims;
          const copy = { ...prevTrims };
          delete copy[target.id];
          return copy;
        });
      }
      const next = prev.filter((_, i) => i !== index);
      setInspectedIndex((curr) => {
        if (next.length === 0) return 0;
        if (curr >= next.length) return next.length - 1;
        return curr;
      });
      return next;
    });
  };

  const clearAll = () => {
    files.forEach((f) => {
      if (f.downloadUrl) URL.revokeObjectURL(f.downloadUrl);
    });
    downloadUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    downloadUrlsRef.current = [];
    setFiles([]);
    setTrimById({});
    setInspectedIndex(0);
    setIntakeError(null);
    setSettingsNotice(null);
  };

  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    onDropAccepted,
    onDropRejected,
    noKeyboard: true,
    accept: {
      "audio/*": [".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"],
      "video/*": [".mp4", ".webm", ".mov", ".avi", ".mkv", ".mpeg", ".mpg", ".flv"],
    },
    maxFiles: 10,
  });

  const downloadFile = (fileWithStatus: FileWithStatus) => {
    if (!fileWithStatus.downloadUrl) return;
    const a = document.createElement("a");
    a.href = fileWithStatus.downloadUrl;
    a.download = `${fileWithStatus.file.name.replace(/\.[^/.]+$/, "")}_converted.${targetFormat}`;
    a.click();
  };

  const downloadAllCompleted = async () => {
    const completed = files.filter((f) => f.status === "completed" && f.downloadUrl);
    if (completed.length === 0) return;

    if (completed.length === 1) {
      downloadFile(completed[0]);
      return;
    }

    try {
      const zipEntries = await Promise.all(
        completed.map(async (item) => {
          const res = await fetch(item.downloadUrl!);
          const blob = await res.blob();
          const baseName = item.file.name.replace(/\.[^/.]+$/, "");
          return {
            name: `${baseName}_converted.${targetFormat}`,
            blob,
          };
        })
      );

      const zipBlob = await createZipArchive(zipEntries);
      const zipUrl = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = zipUrl;
      a.download = "convertzone_audio.zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(zipUrl), 10000);

      toast({
        title: "Audio ZIP Created",
        description: `Downloaded ${completed.length} tracks in convertzone_audio.zip`,
      });
    } catch (err) {
      console.error("ZIP creation failed:", err);
      completed.forEach((item, index) => {
        setTimeout(() => downloadFile(item), index * 300);
      });
    }
  };

  const buildAudioOptions = (
    item: FileWithStatus,
    onProgress: (prog: number) => void
  ) => {
    const opts: Record<string, unknown> = {
      bitrate: `${quality}k`,
      onProgress,
    };
    if (item.isVideoSource) {
      opts.extractFromVideo = true;
    }
    const itemTrim = trimById[item.id];
    if (itemTrim?.enabled && itemTrim.durationSec > 0) {
      opts.startTime = itemTrim.startTime;
      opts.duration = String(itemTrim.durationSec);
    }
    if (volume !== 100) {
      opts.volume = volume / 100;
    }
    if (sampleRate > 0) {
      opts.sampleRate = sampleRate;
    }
    if (channels > 0) {
      opts.channels = channels;
    }
    return opts;
  };

  const convert = async () => {
    const snapshot = [...files];
    const pendingItems = snapshot.filter((f) => f.status !== "completed");
    if (pendingItems.length === 0 || converting) return;
    setSettingsNotice(null);

    try {
      setConverting(true);
      let successCount = 0;

      for (const item of pendingItems) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === item.id
              ? { ...f, status: "converting", progress: 0, errorMessage: undefined }
              : f
          )
        );

        try {
          const opts = buildAudioOptions(item, (prog: number) => {
            setFiles((prev) =>
              prev.map((f) => (f.id === item.id ? { ...f, progress: prog } : f))
            );
          });

          const result = await convertAudio(item.file, targetFormat, opts);
          const url = URL.createObjectURL(result.blob);
          downloadUrlsRef.current.push(url);
          successCount += 1;

          setFiles((prev) =>
            prev.map((f) =>
              f.id === item.id
                ? {
                    ...f,
                    status: "completed",
                    progress: 100,
                    convertedSize: result.convertedSize,
                    downloadUrl: url,
                  }
                : f
            )
          );
        } catch (fileError) {
          console.error(`Error processing file ${item.file.name}:`, fileError);
          setFiles((prev) =>
            prev.map((f) =>
              f.id === item.id
                ? {
                    ...f,
                    status: "error",
                    errorMessage: "Conversion failed in browser worker.",
                  }
                : f
            )
          );
        }
      }

      if (successCount > 0) {
        toast({
          title: "Audio processed locally",
          description: `${successCount} file${successCount > 1 ? "s" : ""} ready to download (0 bytes uploaded).`,
        });
      } else {
        toast({
          title: "Conversion error",
          description: "Failed to decode or encode queued audio tracks.",
          variant: "destructive",
        });
      }
    } finally {
      setConverting(false);
    }
  };

  const convertSingleFile = async (index: number) => {
    const item = files[index];
    if (!item || converting) return;
    setSettingsNotice(null);

    setFiles((prev) =>
      prev.map((f) =>
        f.id === item.id
          ? { ...f, status: "converting", progress: 0, errorMessage: undefined }
          : f
      )
    );

    try {
      const opts = buildAudioOptions(item, (prog: number) => {
        setFiles((prev) =>
          prev.map((f) => (f.id === item.id ? { ...f, progress: prog } : f))
        );
      });

      const result = await convertAudio(item.file, targetFormat, opts);
      const url = URL.createObjectURL(result.blob);
      downloadUrlsRef.current.push(url);

      setFiles((prev) =>
        prev.map((f) =>
          f.id === item.id
            ? {
                ...f,
                status: "completed",
                progress: 100,
                convertedSize: result.convertedSize,
                downloadUrl: url,
              }
            : f
        )
      );

      toast({
        title: "Track ready",
        description: `${item.file.name} converted locally.`,
      });
    } catch (fileError) {
      console.error(`Error processing file ${item.file.name}:`, fileError);
      setFiles((prev) =>
        prev.map((f) =>
          f.id === item.id
            ? {
                ...f,
                status: "error",
                errorMessage: "Failed to decode or encode this track.",
              }
            : f
        )
      );
      toast({
        title: "Conversion error",
        description: `Could not convert ${item.file.name}.`,
        variant: "destructive",
      });
    }
  };

  const inspectedItem = files[inspectedIndex] ?? files[0] ?? null;
  const inspectedTrim = inspectedItem ? trimById[inspectedItem.id] : undefined;
  const completedCount = files.filter((f) => f.status === "completed").length;
  const pendingCount = files.filter((f) => f.status !== "completed").length;

  return (
    <div className="space-y-5">
      {/* Compact Audio / Video Intake Bar */}
      <div
        {...getRootProps()}
        aria-label="Audio and video local file intake"
        className={`deck-well-inset relative border rounded-sm px-5 py-4 sm:px-6 sm:py-5 cursor-pointer transition-colors ${
          isDragActive
            ? "border-[#F59E0B] bg-[#1D1912]"
            : intakeError
            ? "border-[#EF4444]"
            : files.length > 0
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
              : files.length > 0
              ? "border-[#10B981]"
              : "border-[#525A66]"
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1.5 right-1.5 w-2 h-2 border-t-2 border-r-2 ${
            isDragActive
              ? "border-[#F59E0B]"
              : files.length > 0
              ? "border-[#10B981]"
              : "border-[#525A66]"
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-1.5 left-1.5 w-2 h-2 border-b-2 border-l-2 ${
            isDragActive
              ? "border-[#F59E0B]"
              : files.length > 0
              ? "border-[#10B981]"
              : "border-[#525A66]"
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-1.5 right-1.5 w-2 h-2 border-b-2 border-r-2 ${
            isDragActive
              ? "border-[#F59E0B]"
              : files.length > 0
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
                  ? "Release files to load into browser RAM"
                  : "Drop audio or video files, or click to browse"}
              </span>
            </div>
            <p className="text-xs text-[#9CA3AF]">
              Supports{" "}
              <span className="deck-tabular text-[#B0B6C0]">
                MP3 · WAV · FLAC · M4A · OGG · AAC
              </span>{" "}
              plus audio extraction from{" "}
              <span className="deck-tabular text-[#B0B6C0]">
                MP4 · WEBM · MOV · AVI · MKV
              </span>{" "}
              (up to 10 tracks).
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              open();
            }}
            className="inline-flex items-center justify-center gap-2 bg-[#F59E0B] hover:bg-[#FBBF24] active:translate-y-px text-[#111317] font-bold text-xs sm:text-sm px-5 py-3 rounded-sm transition-colors min-h-[44px] shrink-0"
          >
            <Upload className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            <span>Load Audio / Video</span>
          </button>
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

      {/* Dual-Bay Split: 7-col Waveform Trimmer + 5-col Output & Gain Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 flex flex-col gap-2">
          {files.length > 1 && (
            <div className="flex items-center justify-between gap-3 bg-[#121519] border border-[#2B3038] px-4 py-2 rounded-sm">
              <label
                htmlFor="trimmer-track-select"
                className="text-xs font-semibold text-[#B0B6C0]"
              >
                Inspecting Track
              </label>
              <select
                id="trimmer-track-select"
                value={inspectedIndex}
                onChange={(e) => setInspectedIndex(Number(e.target.value))}
                className="bg-[#0E1013] border border-[#2B3038] text-[#F1EFEA] text-xs px-3 py-1.5 rounded-sm max-w-[260px]"
              >
                {files.map((item, idx) => (
                  <option key={item.id} value={idx}>
                    {idx + 1}. {item.file.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex-1">
            <AudioWaveformTrimmer
              key={inspectedItem ? inspectedItem.id : "empty-trimmer"}
              file={inspectedItem ? inspectedItem.file : null}
              trimEnabled={Boolean(inspectedTrim?.enabled)}
              onToggleTrim={(enabled) => {
                if (!inspectedItem) return;
                setTrimById((prev) => ({
                  ...prev,
                  [inspectedItem.id]: {
                    startTime: prev[inspectedItem.id]?.startTime ?? "00:00:00",
                    durationSec: prev[inspectedItem.id]?.durationSec ?? 0,
                    enabled,
                  },
                }));
              }}
              onTrimChange={(start, _end, duration) => {
                if (!inspectedItem) return;
                setTrimById((prev) => ({
                  ...prev,
                  [inspectedItem.id]: {
                    enabled: prev[inspectedItem.id]?.enabled ?? false,
                    startTime: start,
                    durationSec: duration,
                  },
                }));
              }}
            />
          </div>
        </div>

        {/* Right 5-col Output & Gain Console */}
        <div className="lg:col-span-5 deck-chassis-elevation border border-[#2B3038] rounded-sm p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#B0B6C0]" strokeWidth={1.75} aria-hidden="true" />
                <h2 className="text-base font-bold text-[#F1EFEA]">
                  Output &amp; Gain Console
                </h2>
              </div>
              <span className="deck-tabular text-xs text-[#9CA3AF]">
                {targetFormat.toUpperCase()} · {quality}k
              </span>
            </div>

            {/* Output Format */}
            <div>
              <label
                htmlFor="audio-output-format"
                className="block text-xs font-semibold text-[#B0B6C0] mb-1.5"
              >
                Output Format
              </label>
              <select
                id="audio-output-format"
                value={targetFormat}
                onChange={(e) => {
                  setTargetFormat(e.target.value);
                  resetCompletedToWaiting("Output format");
                }}
                className="w-full px-3.5 py-2.5 border border-[#2B3038] rounded-sm text-sm bg-[#0E1013] text-[#F1EFEA]"
              >
                {AUDIO_FORMATS.map((format) => (
                  <option key={format.value} value={format.value}>
                    {format.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Bitrate Presets */}
            <div>
              <span className="block text-xs font-semibold text-[#B0B6C0] mb-1.5">
                Bitrate
              </span>
              <div className="grid grid-cols-4 gap-2">
                {QUALITY_PRESETS.map((preset) => {
                  const active = quality === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        setQuality(preset.value);
                        resetCompletedToWaiting("Bitrate");
                      }}
                      className={`deck-tabular px-2 py-2 rounded-sm text-xs font-semibold border transition-colors min-h-[38px] ${
                        active
                          ? "bg-[#F59E0B] text-[#111317] border-[#F59E0B] font-bold"
                          : "bg-[#0E1013] text-[#B0B6C0] border-[#2B3038] hover:text-[#F1EFEA] hover:border-[#525A66]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Volume Gain Slider */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label
                  htmlFor="audio-volume-range"
                  className="font-semibold text-[#B0B6C0] inline-flex items-center gap-1.5"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[#B0B6C0]" strokeWidth={1.75} aria-hidden="true" />
                  <span>Volume Gain</span>
                </label>
                <span className="deck-tabular font-semibold text-[#F1EFEA]">
                  {volume}%
                </span>
              </div>
              <input
                id="audio-volume-range"
                type="range"
                min="25"
                max="200"
                step="5"
                value={volume}
                onChange={(e) => {
                  setVolume(Number(e.target.value));
                  resetCompletedToWaiting("Volume gain");
                }}
                className="deck-range w-full h-2"
              />
              <div className="flex justify-between text-xs text-[#9CA3AF] mt-1 deck-tabular">
                <span>25%</span>
                <span>100% (Original)</span>
                <span>200%</span>
              </div>
            </div>

            {/* Sample Rate & Channels */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="audio-sample-rate"
                  className="block text-xs font-semibold text-[#B0B6C0] mb-1.5"
                >
                  Sample Rate
                </label>
                <select
                  id="audio-sample-rate"
                  value={sampleRate}
                  onChange={(e) => {
                    setSampleRate(Number(e.target.value));
                    resetCompletedToWaiting("Sample rate");
                  }}
                  className="w-full px-3 py-2 border border-[#2B3038] rounded-sm text-xs bg-[#0E1013] text-[#F1EFEA]"
                >
                  {SAMPLE_RATES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="audio-channels"
                  className="block text-xs font-semibold text-[#B0B6C0] mb-1.5"
                >
                  Channels
                </label>
                <select
                  id="audio-channels"
                  value={channels}
                  onChange={(e) => {
                    setChannels(Number(e.target.value));
                    resetCompletedToWaiting("Channel layout");
                  }}
                  className="w-full px-3 py-2 border border-[#2B3038] rounded-sm text-xs bg-[#0E1013] text-[#F1EFEA]"
                >
                  {CHANNELS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#2B3038]">
            {settingsNotice && (
              <p role="status" aria-live="polite" className="text-xs text-[#F59E0B]">
                {settingsNotice}
              </p>
            )}
            <button
              type="button"
              onClick={convert}
              disabled={converting || files.length === 0 || pendingCount === 0}
              aria-busy={converting}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#F59E0B] hover:bg-[#FBBF24] active:translate-y-px text-[#111317] px-5 py-3 rounded-sm text-sm font-bold transition-colors min-h-[44px] disabled:bg-[#1D2127] disabled:text-[#9CA3AF] disabled:border disabled:border-[#2B3038] disabled:cursor-not-allowed"
            >
              {converting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                  <span>Processing in Browser RAM...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  <span>
                    {files.length > 0
                      ? `Convert ${pendingCount > 0 ? pendingCount : files.length} Track${
                          (pendingCount > 0 ? pendingCount : files.length) > 1 ? "s" : ""
                        }`
                      : "Convert All"}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Active Track Queue */}
      <div className="border border-[#2B3038] bg-[#16191D] rounded-sm">
        <div className="px-5 py-3.5 border-b border-[#2B3038] bg-[#121519] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-bold text-[#F1EFEA]">
              Active Track Queue{" "}
              <span className="deck-tabular text-[#9CA3AF]">({files.length})</span>
            </h2>
            {files.length > 0 && (
              <span className="deck-tabular text-xs text-[#10B981]">
                0 B UPLOADED
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {completedCount >= 2 && (
              <button
                type="button"
                onClick={downloadAllCompleted}
                className="inline-flex items-center gap-1.5 border border-[#3D4450] bg-[#1D2127] hover:border-[#F59E0B] text-[#F1EFEA] text-xs font-semibold px-3 py-2 rounded-sm transition-colors min-h-[40px]"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Download ZIP ({completedCount})</span>
              </button>
            )}
            {files.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="text-xs font-semibold text-[#B0B6C0] hover:text-[#F1EFEA] transition-colors px-3 py-2 min-h-[40px]"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {files.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-[#9CA3AF]">
            No tracks loaded yet. Drop audio files or MP4/WEBM/MOV/AVI/MKV videos above to convert or extract audio locally.
          </div>
        ) : (
          <div className="divide-y divide-[#232830]">
            {files.map((item, index) => {
              const SourceIcon = item.isVideoSource ? FileVideo : FileAudio;
              return (
                <div
                  key={item.id}
                  className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#1A1E24] transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    {item.status === "completed" ? (
                      <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} aria-hidden="true" />
                    ) : item.status === "converting" ? (
                      <Loader2 className="w-4 h-4 text-[#F59E0B] animate-spin shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} aria-hidden="true" />
                    ) : item.status === "error" ? (
                      <X className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <SourceIcon className="w-4 h-4 text-[#B0B6C0] shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} aria-hidden="true" />
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#F1EFEA] truncate">
                          {item.file.name}
                        </p>
                        <span className="deck-tabular text-xs bg-[#0E1013] border border-[#2B3038] text-[#B0B6C0] px-2 py-0.5 rounded-sm shrink-0">
                          {item.isVideoSource ? "VIDEO EXTRACT" : "AUDIO"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#9CA3AF] mt-1">
                        <span className="deck-tabular text-[#B0B6C0]">
                          {formatFileSize(item.file.size)}
                        </span>
                        {item.status === "completed" && item.convertedSize && (
                          <>
                            <span aria-hidden="true">→</span>
                            <span className="deck-tabular text-[#F1EFEA] font-medium">
                              {formatFileSize(item.convertedSize)} ({targetFormat.toUpperCase()})
                            </span>
                            <span className="deck-tabular text-[#10B981]">
                              0 B UPLOADED
                            </span>
                          </>
                        )}
                        {item.status === "waiting" && (
                          <span>Ready for local conversion</span>
                        )}
                        {item.status === "error" && (
                          <span className="text-[#FCA5A5]">
                            {item.errorMessage || "Conversion failed"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {files.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setInspectedIndex(index)}
                        className={`px-3 py-2 rounded-sm text-xs font-semibold border transition-colors min-h-[44px] sm:min-h-[40px] ${
                          inspectedIndex === index
                            ? "border-[#F59E0B] text-[#F59E0B] bg-[#0E1013]"
                            : "border-[#2B3038] text-[#B0B6C0] bg-[#0E1013] hover:text-[#F1EFEA]"
                        }`}
                      >
                        {inspectedIndex === index ? "In Trimmer" : "Trim"}
                      </button>
                    )}

                    {(item.status === "waiting" || item.status === "error") && (
                      <button
                        type="button"
                        onClick={() => convertSingleFile(index)}
                        disabled={converting}
                        className="inline-flex items-center gap-1.5 border border-[#3D4450] bg-[#1D2127] hover:border-[#F59E0B] hover:text-[#F59E0B] text-[#F1EFEA] px-3.5 py-2 rounded-sm text-xs font-semibold transition-colors min-h-[44px] sm:min-h-[40px] disabled:opacity-45"
                      >
                        <Zap className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{item.status === "error" ? "Retry" : "Convert"}</span>
                      </button>
                    )}

                    {item.status === "converting" && (
                      <div className="flex items-center gap-2.5 min-w-[140px]">
                        <progress
                          className="deck-progress w-24"
                          max={100}
                          value={item.progress}
                          aria-label={`Converting ${item.file.name}`}
                        />
                        <span className="deck-tabular text-xs text-[#F1EFEA] min-w-[36px] text-right">
                          {item.progress}%
                        </span>
                      </div>
                    )}

                    {item.status === "completed" && (
                      <button
                        type="button"
                        onClick={() => downloadFile(item)}
                        className="inline-flex items-center gap-1.5 bg-[#F59E0B] hover:bg-[#FBBF24] text-[#111317] px-3.5 py-2 rounded-sm text-xs font-bold transition-colors min-h-[44px] sm:min-h-[40px]"
                      >
                        <Download className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                        <span>Download</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      aria-label={`Remove ${item.file.name}`}
                      className="p-2 text-[#9CA3AF] hover:text-[#EF4444] transition-colors min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
