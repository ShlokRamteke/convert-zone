"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {
  Upload,
  Settings,
  X,
  FileAudio,
  FileImage,
  FileVideo,
  Download,
  Loader2,
  Zap,
  Check,
  AlertCircle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { convertFile, formatFileSize } from "@/lib/ffmpeg-utils";
import { createZipArchive } from "@/lib/zip-utils";

type MediaCategory = "video" | "image" | "audio";
type FileStatus = "ready" | "converting" | "completed" | "error";

interface FileWithStatus {
  id: string;
  file: File;
  mediaType: MediaCategory;
  status: FileStatus;
  progress: number;
  targetFormat: string;
  outputFilename?: string;
  convertedSize?: number;
  downloadUrl?: string;
}

const FORMAT_OPTIONS: Record<MediaCategory, string[]> = {
  video: ["MP4", "WEBM", "MOV", "AVI", "MKV", "GIF"],
  image: ["WEBP", "PNG", "JPG", "GIF", "BMP", "TIFF"],
  audio: ["MP3", "WAV", "AAC", "OGG", "FLAC", "M4A"],
};

const DEFAULT_FORMATS: Record<MediaCategory, string> = {
  video: "MP4",
  image: "WEBP",
  audio: "MP3",
};

function detectMediaType(file: File): MediaCategory {
  const mimeType = file.type.toLowerCase();
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("audio/")) return "audio";

  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (["mp4", "webm", "mov", "avi", "mkv", "mpeg", "flv"].includes(ext)) {
    return "video";
  }
  if (["jpg", "jpeg", "png", "webp", "gif", "bmp", "tiff", "tif"].includes(ext)) {
    return "image";
  }
  if (["mp3", "wav", "aac", "ogg", "flac", "m4a"].includes(ext)) {
    return "audio";
  }
  return "video";
}

export default function QuickConvertPage() {
  const [files, setFiles] = useState<FileWithStatus[]>([]);
  const [converting, setConverting] = useState(false);
  const [globalTargetFormat, setGlobalTargetFormat] = useState("Original (Mix)");
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const { toast } = useToast();

  const urlsToRevokeRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const trackedUrls = urlsToRevokeRef.current;
    return () => {
      trackedUrls.forEach((url) => URL.revokeObjectURL(url));
      trackedUrls.clear();
    };
  }, []);

  const onDropAccepted = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    setIntakeError(null);
    setSettingsNotice(null);

    const newFiles: FileWithStatus[] = acceptedFiles.map((file, idx) => {
      const mediaType = detectMediaType(file);
      return {
        id: `${file.name}-${file.size}-${Date.now()}-${idx}`,
        file,
        mediaType,
        status: "ready",
        progress: 0,
        targetFormat: DEFAULT_FORMATS[mediaType],
      };
    });

    setFiles((prev) => {
      const combined = [...prev, ...newFiles].slice(0, 20);
      if (prev.length + newFiles.length > 20) {
        setIntakeError("Batch capped at 20 files per queue to protect browser memory.");
      }
      return combined;
    });
  }, []);

  const onDropRejected = useCallback((rejections: FileRejection[]) => {
    const first = rejections[0];
    const name = first?.file?.name || "Selected file";
    const reason = first?.errors?.[0]?.message || "Unsupported file format";
    setIntakeError(
      `Could not load "${name}": ${reason}. Load video, image, or audio files.`
    );
  }, []);

  const removeFile = (index: number) => {
    setFiles((prev) => {
      const target = prev[index];
      if (target?.downloadUrl) {
        URL.revokeObjectURL(target.downloadUrl);
        urlsToRevokeRef.current.delete(target.downloadUrl);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const clearAll = () => {
    files.forEach((f) => {
      if (f.downloadUrl) {
        URL.revokeObjectURL(f.downloadUrl);
        urlsToRevokeRef.current.delete(f.downloadUrl);
      }
    });
    setFiles([]);
    setIntakeError(null);
    setSettingsNotice(null);
  };

  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    onDropAccepted,
    onDropRejected,
    accept: {
      "video/*": [".mp4", ".webm", ".mov", ".avi", ".mkv", ".mpeg", ".flv"],
      "image/*": [".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tiff"],
      "audio/*": [".mp3", ".wav", ".aac", ".ogg", ".flac", ".m4a"],
    },
    maxFiles: 20,
  });

  const updateFileFormat = (id: string, format: string) => {
    setFiles((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        if (f.downloadUrl) {
          URL.revokeObjectURL(f.downloadUrl);
          urlsToRevokeRef.current.delete(f.downloadUrl);
        }
        return {
          ...f,
          targetFormat: format,
          status: f.status === "completed" || f.status === "error" ? "ready" : f.status,
          progress: 0,
          downloadUrl: undefined,
          outputFilename: undefined,
          convertedSize: undefined,
        };
      })
    );
  };

  const handleGlobalFormatChange = (nextGlobal: string) => {
    setGlobalTargetFormat(nextGlobal);
    setFiles((prev) => {
      const hadCompleted = prev.some((f) => f.status === "completed");
      if (hadCompleted) {
        setSettingsNotice("Global target updated—click Convert All to re-encode.");
      }
      return prev.map((f) => {
        if (f.status === "completed" || f.status === "error") {
          if (f.downloadUrl) {
            URL.revokeObjectURL(f.downloadUrl);
            urlsToRevokeRef.current.delete(f.downloadUrl);
          }
          return {
            ...f,
            status: "ready",
            progress: 0,
            downloadUrl: undefined,
            outputFilename: undefined,
            convertedSize: undefined,
          };
        }
        return f;
      });
    });
  };

  const convertAll = async () => {
    const snapshot = [...files];
    const readyItems = snapshot.filter((f) => f.status === "ready" || f.status === "error");
    if (readyItems.length === 0 || converting) {
      if (readyItems.length === 0) {
        toast({
          title: "No files ready",
          description: "Drop or select files above before converting.",
          variant: "destructive",
        });
      }
      return;
    }

    setConverting(true);
    setSettingsNotice(null);

    setFiles((prev) =>
      prev.map((f) =>
        f.status === "ready" || f.status === "error"
          ? { ...f, status: "converting", progress: 0 }
          : f
      )
    );

    try {
      let successCount = 0;

      for (const item of readyItems) {
        const chosenFormat =
          globalTargetFormat === "Original (Mix)"
            ? item.targetFormat
            : globalTargetFormat.toLowerCase();

        try {
          const result = await convertFile(item.file, chosenFormat, {
            onProgress: (prog) => {
              setFiles((prev) =>
                prev.map((f) => (f.id === item.id ? { ...f, progress: prog } : f))
              );
            },
          });

          const url = URL.createObjectURL(result.blob);
          urlsToRevokeRef.current.add(url);
          successCount += 1;

          setFiles((prev) =>
            prev.map((f) =>
              f.id === item.id
                ? {
                    ...f,
                    status: "completed",
                    progress: 100,
                    outputFilename: result.filename,
                    convertedSize: result.convertedSize,
                    downloadUrl: url,
                  }
                : f
            )
          );
        } catch (error) {
          console.error(`Error converting file ${item.file.name}:`, error);
          setFiles((prev) =>
            prev.map((f) => (f.id === item.id ? { ...f, status: "error" } : f))
          );
        }
      }

      if (successCount > 0) {
        toast({
          title: "Batch converted locally",
          description: `${successCount} file${successCount > 1 ? "s" : ""} ready for download (0 bytes uploaded).`,
        });
      }
    } finally {
      setConverting(false);
    }
  };

  const downloadSingle = (item: FileWithStatus) => {
    if (!item.downloadUrl) return;
    const ext =
      globalTargetFormat === "Original (Mix)"
        ? item.targetFormat.toLowerCase()
        : globalTargetFormat.toLowerCase();
    const baseName =
      item.file.name.substring(0, item.file.name.lastIndexOf(".")) || item.file.name;
    const a = document.createElement("a");
    a.href = item.downloadUrl;
    a.download = item.outputFilename || `${baseName}_converted.${ext}`;
    a.click();
  };

  const downloadAllCompleted = async () => {
    const completed = files.filter((f) => f.status === "completed" && f.downloadUrl);
    if (completed.length === 0) return;

    if (completed.length === 1) {
      downloadSingle(completed[0]);
      return;
    }

    try {
      const zipEntries = await Promise.all(
        completed.map(async (item) => {
          const res = await fetch(item.downloadUrl!);
          const blob = await res.blob();
          const ext =
            globalTargetFormat === "Original (Mix)"
              ? item.targetFormat.toLowerCase()
              : globalTargetFormat.toLowerCase();
          const baseName =
            item.file.name.substring(0, item.file.name.lastIndexOf(".")) ||
            item.file.name;
          return {
            name: item.outputFilename || `${baseName}.${ext}`,
            blob,
          };
        })
      );

      const zipBlob = await createZipArchive(zipEntries);
      const zipUrl = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = zipUrl;
      a.download = "convertzone_batch.zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(zipUrl), 10000);

      toast({
        title: "Batch ZIP Created",
        description: `Downloaded ${completed.length} files in convertzone_batch.zip`,
      });
    } catch (err) {
      console.error("ZIP creation failed:", err);
      completed.forEach((item, index) => {
        setTimeout(() => downloadSingle(item), index * 300);
      });
    }
  };

  const completedCount = files.filter((f) => f.status === "completed").length;
  const readyOrErrorCount = files.filter(
    (f) => f.status === "ready" || f.status === "error"
  ).length;

  return (
    <div className="deck-surface min-h-screen flex flex-col justify-between">
      <div>
        <Header activeTab="batch" tone="bay" />

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-5">
          {/* Page Header */}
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

          {/* Mixed-Media Intake Bay */}
          <div
            {...getRootProps()}
            aria-label="Mixed-media local intake dropzone"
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
                    className={`w-4 h-4 shrink-0 ${
                      isDragActive ? "text-[#F59E0B]" : "text-[#B0B6C0]"
                    }`}
                    strokeWidth={1.75}
                  />
                  <span>
                    {isDragActive
                      ? "Release files to queue in browser RAM"
                      : "Drop video, audio, or image files, or click to browse"}
                  </span>
                </div>
                <p className="text-xs text-[#9CA3AF]">
                  Supports{" "}
                  <span className="deck-tabular text-[#B0B6C0]">
                    MP4 · WEBM · MOV · PNG · JPG · WEBP · MP3 · WAV · FLAC
                  </span>{" "}
                  (up to 20 files).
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
                <Upload className="w-4 h-4" strokeWidth={2} />
                <span>Load Media Files</span>
              </button>
            </div>

            {intakeError && (
              <div
                role="alert"
                onClick={(e) => e.stopPropagation()}
                className="mt-3 pt-3 border-t border-[#2B3038] flex flex-wrap items-center justify-between gap-2 text-xs text-[#FCA5A5]"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0" strokeWidth={1.75} />
                  <span>{intakeError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIntakeError(null)}
                  className="text-[#B0B6C0] hover:text-[#F1EFEA] px-2 py-1"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>

          {/* Batch Control Bar */}
          <div className="deck-chassis-elevation border border-[#2B3038] rounded-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Settings className="w-4 h-4 text-[#B0B6C0]" strokeWidth={1.75} />
              <div>
                <h2 className="text-sm font-bold text-[#F1EFEA]">
                  Batch Routing Console
                </h2>
                <p className="text-xs text-[#9CA3AF]">
                  Keep per-file targets or override all queued files with one container.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label htmlFor="quick-global-format" className="sr-only">
                Global target format
              </label>
              <select
                id="quick-global-format"
                value={globalTargetFormat}
                onChange={(e) => handleGlobalFormatChange(e.target.value)}
                disabled={converting}
                className="px-3.5 py-2.5 border border-[#2B3038] rounded-sm text-xs font-semibold bg-[#0E1013] text-[#F1EFEA] min-h-[44px] disabled:opacity-50"
              >
                <option value="Original (Mix)">Target: Per-File Selection</option>
                <option value="MP4">Convert All → MP4</option>
                <option value="WEBM">Convert All → WEBM</option>
                <option value="MP3">Convert All → MP3</option>
                <option value="WAV">Convert All → WAV</option>
                <option value="WEBP">Convert All → WEBP</option>
                <option value="PNG">Convert All → PNG</option>
                <option value="JPG">Convert All → JPG</option>
              </select>

              <button
                type="button"
                onClick={convertAll}
                disabled={converting || readyOrErrorCount === 0}
                className="inline-flex items-center justify-center gap-2 bg-[#F59E0B] hover:bg-[#FBBF24] active:translate-y-px text-[#111317] px-5 py-2.5 rounded-sm text-xs sm:text-sm font-bold transition-colors min-h-[44px] disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {converting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />
                    <span>Converting...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" strokeWidth={2} />
                    <span>Convert All</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={downloadAllCompleted}
                disabled={completedCount === 0}
                className="inline-flex items-center justify-center gap-2 border border-[#3D4450] bg-[#16191D] hover:border-[#F59E0B] hover:text-[#F59E0B] text-[#F1EFEA] px-4 py-2.5 rounded-sm text-xs sm:text-sm font-semibold transition-colors min-h-[44px] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" strokeWidth={1.75} />
                <span>
                  {completedCount >= 2
                    ? `Download ZIP (${completedCount})`
                    : `Download (${completedCount})`}
                </span>
              </button>
            </div>
          </div>

          {settingsNotice && (
            <p className="text-xs text-[#F59E0B] px-1">{settingsNotice}</p>
          )}

          {/* Mixed-Media Queue Rack */}
          <div className="border border-[#2B3038] bg-[#16191D] rounded-sm">
            <div className="px-5 py-3.5 border-b border-[#2B3038] bg-[#121519] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-bold text-[#F1EFEA]">
                  Mixed-Media Queue{" "}
                  <span className="deck-tabular text-[#9CA3AF]">
                    ({files.length})
                  </span>
                </h2>
                {files.length > 0 && (
                  <span className="deck-tabular text-xs text-[#10B981]">
                    0 B UPLOADED
                  </span>
                )}
              </div>

              {files.length > 0 && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-xs font-semibold text-[#B0B6C0] hover:text-[#F1EFEA] transition-colors px-2 py-1"
                >
                  Clear All
                </button>
              )}
            </div>

            {files.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-[#9CA3AF]">
                No files queued yet. Drop any combination of video, image, or audio files above.
              </div>
            ) : (
              <div className="divide-y divide-[#232830]">
                {files.map((item, index) => {
                  const MediaIcon =
                    item.mediaType === "video"
                      ? FileVideo
                      : item.mediaType === "image"
                      ? FileImage
                      : FileAudio;

                  return (
                    <div
                      key={item.id}
                      className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#1A1E24] transition-colors"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                        {item.status === "completed" ? (
                          <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} />
                        ) : item.status === "converting" ? (
                          <Loader2 className="w-4 h-4 text-[#F59E0B] animate-spin shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} />
                        ) : item.status === "error" ? (
                          <X className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} />
                        ) : (
                          <MediaIcon className="w-4 h-4 text-[#B0B6C0] shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} />
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-[#F1EFEA] truncate">
                              {item.file.name}
                            </p>
                            <span className="deck-tabular text-xs bg-[#0E1013] border border-[#2B3038] text-[#B0B6C0] px-2 py-0.5 rounded-sm shrink-0">
                              {item.mediaType.toUpperCase()}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#9CA3AF] mt-1">
                            <span className="deck-tabular text-[#B0B6C0]">
                              {formatFileSize(item.file.size)}
                            </span>
                            {item.status === "completed" && item.convertedSize !== undefined && (
                              <>
                                <span aria-hidden="true">→</span>
                                <span className="deck-tabular text-[#F1EFEA] font-medium">
                                  {formatFileSize(item.convertedSize)}
                                </span>
                                <span className="deck-tabular text-[#10B981]">
                                  0 B UPLOADED
                                </span>
                              </>
                            )}
                            {item.status === "ready" && <span>Ready to convert</span>}
                            {item.status === "error" && (
                              <span className="text-[#FCA5A5]">
                                Failed to convert in browser worker
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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

                        <select
                          aria-label={`Output format for ${item.file.name}`}
                          value={item.targetFormat}
                          onChange={(e) => updateFileFormat(item.id, e.target.value)}
                          disabled={
                            item.status === "converting" ||
                            globalTargetFormat !== "Original (Mix)"
                          }
                          className="deck-tabular bg-[#0E1013] border border-[#2B3038] rounded-sm px-3 py-2 text-xs font-medium text-[#F1EFEA] min-h-[38px] disabled:opacity-45"
                        >
                          {FORMAT_OPTIONS[item.mediaType].map((format) => (
                            <option key={format} value={format}>
                              TO {format}
                            </option>
                          ))}
                        </select>

                        {item.status === "completed" && item.downloadUrl && (
                          <button
                            type="button"
                            onClick={() => downloadSingle(item)}
                            className="inline-flex items-center gap-1.5 bg-[#F59E0B] hover:bg-[#FBBF24] text-[#111317] px-3.5 py-2 rounded-sm text-xs font-bold transition-colors min-h-[38px]"
                          >
                            <Download className="w-3.5 h-3.5" strokeWidth={2} />
                            <span>Download</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => removeFile(index)}
                          aria-label={`Remove ${item.file.name}`}
                          className="p-2 text-[#9CA3AF] hover:text-[#EF4444] transition-colors min-h-[38px] min-w-[38px] inline-flex items-center justify-center"
                        >
                          <X className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>

      <Footer tone="bay" />
    </div>
  );
}
