"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { convertFile, formatFileSize } from "@/lib/ffmpeg-utils";
import { createZipArchive } from "@/lib/zip-utils";
import { consumePendingIntakeFiles } from "@/lib/intake-handoff";
import {
  Upload,
  Check,
  X,
  Download,
  Loader2,
  Zap,
  AlertCircle,
  Sliders,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const IMAGE_FORMATS = ["webp", "jpg", "jpeg", "png", "gif", "bmp", "tiff"];

const QUALITY_PRESETS = [
  { label: "High", value: 90 },
  { label: "Balanced", value: 70 },
  { label: "Small", value: 50 },
];

type FileStatus = "ready" | "converting" | "completed" | "error";

interface FileWithStatus {
  id: string;
  file: File;
  status: FileStatus;
  progress: number;
  originalFormat: string;
  targetFormat: string;
  originalSize: number;
  compressedSize?: number;
  compressionPercent?: number;
  downloadUrl?: string;
  previewUrl: string;
}

function getFileFormat(filename: string): string {
  const parts = filename.split(".");
  if (parts.length > 1) {
    return parts[parts.length - 1].toUpperCase();
  }
  return "IMG";
}

export default function ImageConverter() {
  const [files, setFiles] = useState<FileWithStatus[]>([]);
  const [converting, setConverting] = useState(false);
  const [targetFormat, setTargetFormat] = useState("webp");
  const [quality, setQuality] = useState(70);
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

  const resetCompletedToReady = (reason: string, nextTargetFormat?: string) => {
    setFiles((prev) => {
      const hadCompleted = prev.some((f) => f.status === "completed");
      if (hadCompleted) {
        setSettingsNotice(`${reason} updated—click Convert All to re-encode.`);
      }
      return prev.map((f) => {
        if (f.downloadUrl) {
          URL.revokeObjectURL(f.downloadUrl);
          urlsToRevokeRef.current.delete(f.downloadUrl);
        }
        return {
          ...f,
          targetFormat: nextTargetFormat ? nextTargetFormat.toUpperCase() : f.targetFormat,
          status: f.status === "completed" || f.status === "error" ? "ready" : f.status,
          progress: 0,
          downloadUrl: undefined,
          compressedSize: undefined,
          compressionPercent: undefined,
        };
      });
    });
  };

  const onDropAccepted = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      setIntakeError(null);
      setSettingsNotice(null);

      const newFiles: FileWithStatus[] = acceptedFiles.map((file, idx) => {
        const previewUrl = URL.createObjectURL(file);
        urlsToRevokeRef.current.add(previewUrl);
        return {
          id: `${file.name}-${file.size}-${Date.now()}-${idx}`,
          file,
          status: "ready",
          progress: 0,
          originalFormat: getFileFormat(file.name),
          targetFormat: targetFormat.toUpperCase(),
          originalSize: file.size,
          previewUrl,
        };
      });

      setFiles((prev) => {
        const combined = [...prev, ...newFiles].slice(0, 20);
        if (prev.length + newFiles.length > 20) {
          setIntakeError("Batch capped at 20 images per queue to protect browser memory.");
        }
        return combined;
      });
    },
    [targetFormat]
  );

  useEffect(() => {
    const handoffFiles = consumePendingIntakeFiles("/image");
    if (handoffFiles.length > 0) {
      onDropAccepted(handoffFiles);
    }
  }, [onDropAccepted]);

  const onDropRejected = useCallback((rejections: FileRejection[]) => {
    const first = rejections[0];
    const name = first?.file?.name || "Selected file";
    const reason = first?.errors?.[0]?.message || "Unsupported file type";
    setIntakeError(
      `Could not load "${name}": ${reason}. Load JPG, JPEG, PNG, WEBP, GIF, BMP, or TIFF images.`
    );
  }, []);

  const removeFile = (index: number) => {
    setFiles((prev) => {
      const target = prev[index];
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        urlsToRevokeRef.current.delete(target.previewUrl);
        if (target.downloadUrl) {
          URL.revokeObjectURL(target.downloadUrl);
          urlsToRevokeRef.current.delete(target.downloadUrl);
        }
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const clearAll = () => {
    files.forEach((f) => {
      URL.revokeObjectURL(f.previewUrl);
      urlsToRevokeRef.current.delete(f.previewUrl);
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
    noKeyboard: true,
    accept: {
      "image/*": IMAGE_FORMATS.map((format) => `.${format}`),
    },
    maxFiles: 20,
  });

  const convertAll = async () => {
    const snapshot = [...files];
    const readyCount = snapshot.filter((f) => f.status === "ready").length;
    if (readyCount === 0 || converting) {
      if (readyCount === 0) {
        toast({
          title: "No images ready",
          description: "Drop or select images above before converting.",
          variant: "destructive",
        });
      }
      return;
    }

    setConverting(true);
    setSettingsNotice(null);

    setFiles((prev) =>
      prev.map((f) =>
        f.status === "ready" ? { ...f, status: "converting", progress: 0 } : f
      )
    );

    try {
      let successCount = 0;

      for (let i = 0; i < snapshot.length; i++) {
        const item = snapshot[i];
        if (item.status !== "ready") continue;

        try {
          const result = await convertFile(item.file, targetFormat, {
            quality,
            onProgress: (prog) => {
              setFiles((prev) =>
                prev.map((f) => (f.id === item.id ? { ...f, progress: prog } : f))
              );
            },
          });

          const compressionPercent =
            ((item.originalSize - result.convertedSize) / item.originalSize) * 100;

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
                    compressedSize: result.convertedSize,
                    compressionPercent,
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
          title: "Images processed locally",
          description: `Converted ${successCount} image${successCount > 1 ? "s" : ""} (0 bytes uploaded).`,
        });
      }
    } catch (error) {
      console.error("Error during conversion:", error);
      toast({
        title: "Conversion error",
        description: "Failed to convert images. Please try again.",
        variant: "destructive",
      });
    } finally {
      setConverting(false);
    }
  };

  const downloadSingle = (item: FileWithStatus) => {
    if (!item.downloadUrl) return;
    const baseName =
      item.file.name.substring(0, item.file.name.lastIndexOf(".")) || item.file.name;
    const a = document.createElement("a");
    a.href = item.downloadUrl;
    a.download = `${baseName}.${targetFormat}`;
    a.click();
  };

  const downloadAll = async () => {
    const completedFiles = files.filter((f) => f.status === "completed" && f.downloadUrl);
    if (completedFiles.length === 0) return;

    if (completedFiles.length === 1) {
      downloadSingle(completedFiles[0]);
      return;
    }

    try {
      const zipEntries = await Promise.all(
        completedFiles.map(async (f) => {
          const res = await fetch(f.downloadUrl!);
          const blob = await res.blob();
          const baseName =
            f.file.name.substring(0, f.file.name.lastIndexOf(".")) || f.file.name;
          return {
            name: `${baseName}.${targetFormat}`,
            blob,
          };
        })
      );

      const zipBlob = await createZipArchive(zipEntries);
      const zipUrl = URL.createObjectURL(zipBlob);

      const a = document.createElement("a");
      a.href = zipUrl;
      a.download = "convertzone_images.zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(zipUrl), 10000);

      toast({
        title: "ZIP Archive Created",
        description: `Downloaded ${completedFiles.length} images in convertzone_images.zip`,
      });
    } catch (err) {
      console.error("ZIP creation failed:", err);
      completedFiles.forEach((item, index) => {
        if (item.downloadUrl) {
          setTimeout(() => downloadSingle(item), index * 300);
        }
      });
    }
  };

  const completedCount = files.filter((f) => f.status === "completed").length;
  const readyCount = files.filter((f) => f.status === "ready").length;
  const matchedPreset = QUALITY_PRESETS.find((p) => p.value === quality)?.label ?? "Custom";

  return (
    <div className="space-y-5">
      {/* Compact Image Intake Bar */}
      <div
        {...getRootProps()}
        aria-label="Local image intake dropzone"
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
                  ? "Release images to load into browser RAM"
                  : "Drop JPG, PNG, WebP, GIF, BMP, or TIFF images, or click to browse"}
              </span>
            </div>
            <p className="text-xs text-[#9CA3AF]">
              Batch up to 20 images locally in browser memory with zero server uploads.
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
            <span>Load Images</span>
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

      {/* Persistent Batch Settings Console */}
      <div className="deck-chassis-elevation border border-[#2B3038] rounded-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2B3038]">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#B0B6C0]" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="text-base font-bold text-[#F1EFEA]">
              Output &amp; Compression Console
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {files.length > 0 && (
              <span className="deck-tabular text-xs text-[#10B981]">
                {files.length} IN RAM · 0 B TX
              </span>
            )}
            <span className="deck-tabular text-xs text-[#9CA3AF]">
              {targetFormat.toUpperCase()} · {quality}% ({matchedPreset})
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
          {/* Format Select */}
          <div className="lg:col-span-2">
            <label
              htmlFor="image-target-format"
              className="block text-xs font-semibold text-[#B0B6C0] mb-1.5"
            >
              Convert To
            </label>
            <select
              id="image-target-format"
              value={targetFormat}
              onChange={(e) => {
                const nextFmt = e.target.value;
                setTargetFormat(nextFmt);
                resetCompletedToReady("Output format", nextFmt);
              }}
              className="w-full px-3 py-2.5 border border-[#2B3038] rounded-sm text-sm bg-[#0E1013] text-[#F1EFEA]"
            >
              {IMAGE_FORMATS.map((format) => (
                <option key={format} value={format}>
                  {format.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          {/* Quality Presets */}
          <div className="lg:col-span-3">
            <span className="block text-xs font-semibold text-[#B0B6C0] mb-1.5">
              Compression Preset
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {QUALITY_PRESETS.map((preset) => {
                const active = quality === preset.value;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setQuality(preset.value);
                      resetCompletedToReady("Compression quality");
                    }}
                    className={`px-2 py-2.5 rounded-sm text-xs font-semibold border transition-colors min-h-[42px] ${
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

          {/* Quality Slider */}
          <div className="lg:col-span-3">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label
                htmlFor="image-quality-range"
                className="font-semibold text-[#B0B6C0]"
              >
                Quality Slider
              </label>
              <span className="deck-tabular text-[#F1EFEA] font-semibold">
                {quality}%
              </span>
            </div>
            <input
              id="image-quality-range"
              type="range"
              min="10"
              max="100"
              step="5"
              value={quality}
              onChange={(e) => {
                setQuality(Number(e.target.value));
                resetCompletedToReady("Compression quality");
              }}
              className="deck-range w-full h-2"
            />
            <div className="flex justify-between text-xs text-[#9CA3AF] mt-1 deck-tabular">
              <span>10%</span>
              <span>100%</span>
            </div>
          </div>

          {/* Convert & Download Actuators */}
          <div className="lg:col-span-4 flex flex-wrap sm:flex-nowrap items-center gap-2">
            <button
              type="button"
              onClick={convertAll}
              disabled={converting || readyCount === 0}
              aria-busy={converting}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-[#F59E0B] hover:bg-[#FBBF24] active:translate-y-px text-[#111317] px-4 py-2.5 rounded-sm text-xs sm:text-sm font-bold transition-colors min-h-[44px] disabled:bg-[#1D2127] disabled:text-[#9CA3AF] disabled:border disabled:border-[#2B3038] disabled:cursor-not-allowed"
            >
              {converting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                  <span>Converting...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  <span>Convert All</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={downloadAll}
              disabled={completedCount === 0}
              className="flex-1 inline-flex items-center justify-center gap-2 border border-[#3D4450] bg-[#16191D] hover:border-[#F59E0B] hover:text-[#F59E0B] text-[#F1EFEA] px-4 py-2.5 rounded-sm text-xs sm:text-sm font-semibold transition-colors min-h-[44px] disabled:opacity-45 disabled:hover:border-[#3D4450] disabled:hover:text-[#F1EFEA] disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {completedCount >= 2
                  ? `Download ZIP (${completedCount})`
                  : `Download (${completedCount})`}
              </span>
            </button>
          </div>
        </div>

        {(settingsNotice || files.length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#232830] text-xs">
            <span role="status" aria-live="polite" className="text-[#F59E0B]">
              {settingsNotice || ""}
            </span>
            {files.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="text-[#B0B6C0] hover:text-[#F1EFEA] font-semibold transition-colors px-2 py-2 min-h-[40px]"
              >
                Clear All ({files.length})
              </button>
            )}
          </div>
        )}
      </div>

      {/* Contact-Sheet Grid */}
      {files.length === 0 ? (
        <div className="border border-[#2B3038] bg-[#16191D] rounded-sm px-6 py-10 text-center text-sm text-[#9CA3AF]">
          No images queued yet. Drop JPG, PNG, WebP, GIF, BMP, or TIFF files above to preview thumbnails and byte savings.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {files.map((item, index) => (
            <div
              key={item.id}
              className="border border-[#2B3038] bg-[#1D2127] rounded-sm overflow-hidden flex flex-col justify-between"
            >
              {/* Thumbnail Well */}
              <div className="deck-well-inset relative aspect-square border-b border-[#232830] overflow-hidden">
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="w-full h-full object-cover"
                />

                {item.status === "converting" && (
                  <div className="absolute inset-0 bg-[#0E1013]/75 flex flex-col items-center justify-center gap-2">
                    <Loader2 className="w-6 h-6 text-[#F59E0B] animate-spin" strokeWidth={2} aria-hidden="true" />
                    <span className="deck-tabular text-xs text-[#F1EFEA]">
                      {item.progress}%
                    </span>
                  </div>
                )}

                {item.status !== "converting" && (
                  <button
                    type="button"
                    onClick={() => removeFile(index)}
                    aria-label={`Remove ${item.file.name}`}
                    className="absolute top-2 right-2 bg-[#0E1013]/90 border border-[#3D4450] hover:border-[#EF4444] text-[#F1EFEA] hover:text-[#EF4444] min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-sm transition-colors"
                  >
                    <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Telemetry & Actions */}
              <div className="p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="deck-tabular text-xs bg-[#0E1013] border border-[#2B3038] text-[#F1EFEA] px-2 py-0.5 rounded-sm">
                    {item.originalFormat} → {item.targetFormat}
                  </span>
                  {item.status === "completed" && (
                    <span className="inline-flex items-center gap-1 deck-tabular text-xs text-[#10B981]">
                      <Check className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                      <span>0 B TX</span>
                    </span>
                  )}
                  {item.status === "error" && (
                    <span className="deck-tabular text-xs text-[#EF4444]">
                      ERROR
                    </span>
                  )}
                </div>

                <p className="text-sm font-semibold text-[#F1EFEA] truncate">
                  {item.file.name}
                </p>

                {item.status === "converting" && (
                  <progress
                    className="deck-progress w-full"
                    max={100}
                    value={item.progress}
                    aria-label={`Converting ${item.file.name}`}
                  />
                )}

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#232830]">
                  <div className="deck-tabular text-xs text-[#B0B6C0]">
                    <span>{formatFileSize(item.originalSize)}</span>
                    {item.status === "completed" && item.compressedSize !== undefined && (
                      <>
                        <span className="mx-1 text-[#9CA3AF]">→</span>
                        <span className="text-[#F1EFEA] font-semibold">
                          {formatFileSize(item.compressedSize)}
                        </span>
                        {item.compressionPercent !== undefined && (
                          <span className="ml-1 text-[#9CA3AF]">
                            ({item.compressionPercent >= 0 ? "-" : "+"}
                            {Math.abs(item.compressionPercent).toFixed(0)}%)
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  {item.status === "completed" && item.downloadUrl && (
                    <button
                      type="button"
                      onClick={() => downloadSingle(item)}
                      aria-label={`Download ${item.file.name}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#F59E0B] hover:text-[#FBBF24] px-2 py-1.5 min-h-[36px]"
                    >
                      <Download className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                      <span>Save</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
