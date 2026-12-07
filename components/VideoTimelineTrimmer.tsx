"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Scissors, RotateCcw, Play, Pause, Bookmark, Flag } from "lucide-react";

interface VideoTimelineTrimmerProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  duration: number;
  hasFile: boolean;
  previewUnavailable: boolean;
  trimEnabled: boolean;
  onToggleTrim: (enabled: boolean) => void;
  onTrimChange: (startTime: string, endTime: string) => void;
}

function formatTimeHHMMSS(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${hrs.toString().padStart(2, "0")}:${mins
    .toString()
    .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function formatDisplayTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 10);
  return `${mins.toString().padStart(2, "0")}:${secs
    .toString()
    .padStart(2, "0")}.${ms}`;
}

export default function VideoTimelineTrimmer({
  videoRef,
  duration,
  hasFile,
  previewUnavailable,
  trimEnabled,
  onToggleTrim,
  onTrimChange,
}: VideoTimelineTrimmerProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(duration);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [draggingHandle, setDraggingHandle] = useState<
    "start" | "end" | "playhead" | null
  >(null);

  const isInteractive = hasFile && duration > 0 && !previewUnavailable;

  useEffect(() => {
    setStartSec(0);
    setEndSec(duration);
    setCurrentTime(0);
    setIsPlaying(false);
    if (duration > 0) {
      onTrimChange(formatTimeHHMMSS(0), formatTimeHHMMSS(duration));
    }
  }, [duration]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isInteractive) return;

    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime);
      if (trimEnabled && video.currentTime >= endSec && !video.paused) {
        video.pause();
        video.currentTime = startSec;
        setIsPlaying(false);
      }
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);

    return () => {
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
    };
  }, [videoRef, startSec, endSec, trimEnabled, isInteractive]);

  const getTimeFromPointer = useCallback(
    (clientX: number): number => {
      if (!trackRef.current || duration <= 0) return 0;
      const rect = trackRef.current.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return pct * duration;
    },
    [duration]
  );

  useEffect(() => {
    if (!draggingHandle || !isInteractive) return;

    const handlePointerMove = (e: PointerEvent) => {
      const pointerSec = getTimeFromPointer(e.clientX);

      if (draggingHandle === "start") {
        const clamped = Math.max(0, Math.min(pointerSec, endSec - 0.5));
        setStartSec(clamped);
        if (videoRef.current) {
          videoRef.current.currentTime = clamped;
        }
        onToggleTrim(true);
        onTrimChange(formatTimeHHMMSS(clamped), formatTimeHHMMSS(endSec));
      } else if (draggingHandle === "end") {
        const clamped = Math.min(duration, Math.max(pointerSec, startSec + 0.5));
        setEndSec(clamped);
        if (videoRef.current) {
          videoRef.current.currentTime = clamped;
        }
        onToggleTrim(true);
        onTrimChange(formatTimeHHMMSS(startSec), formatTimeHHMMSS(clamped));
      } else if (draggingHandle === "playhead") {
        const clamped = Math.max(0, Math.min(duration, pointerSec));
        setCurrentTime(clamped);
        if (videoRef.current) {
          videoRef.current.currentTime = clamped;
        }
      }
    };

    const handlePointerUp = () => {
      setDraggingHandle(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [
    draggingHandle,
    endSec,
    startSec,
    duration,
    getTimeFromPointer,
    onTrimChange,
    onToggleTrim,
    videoRef,
    isInteractive,
  ]);

  const handleTrackClick = (e: React.MouseEvent) => {
    if (draggingHandle || !isInteractive) return;
    const clickSec = getTimeFromPointer(e.clientX);
    setCurrentTime(clickSec);
    if (videoRef.current) {
      videoRef.current.currentTime = clickSec;
    }
  };

  const setInPointToPlayhead = () => {
    const video = videoRef.current;
    if (!video || !isInteractive) return;
    const cur = video.currentTime;
    const clamped = Math.max(0, Math.min(cur, endSec - 0.5));
    setStartSec(clamped);
    onToggleTrim(true);
    onTrimChange(formatTimeHHMMSS(clamped), formatTimeHHMMSS(endSec));
  };

  const setOutPointToPlayhead = () => {
    const video = videoRef.current;
    if (!video || !isInteractive) return;
    const cur = video.currentTime;
    const clamped = Math.min(duration, Math.max(cur, startSec + 0.5));
    setEndSec(clamped);
    onToggleTrim(true);
    onTrimChange(formatTimeHHMMSS(startSec), formatTimeHHMMSS(clamped));
  };

  const handlePreset = (seconds: number) => {
    if (!isInteractive) return;
    const newEnd = Math.min(duration, seconds);
    setStartSec(0);
    setEndSec(newEnd);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
    }
    onToggleTrim(true);
    onTrimChange(formatTimeHHMMSS(0), formatTimeHHMMSS(newEnd));
  };

  const handleSliderKeyDown = (
    handle: "start" | "end",
    e: React.KeyboardEvent<HTMLDivElement>
  ) => {
    if (!isInteractive) return;
    const step = e.shiftKey ? 5 : 1;
    let nextStart = startSec;
    let nextEnd = endSec;

    if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (handle === "start") {
        nextStart = Math.max(0, startSec - step);
      } else {
        nextEnd = Math.max(startSec + 0.5, endSec - step);
      }
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (handle === "start") {
        nextStart = Math.min(endSec - 0.5, startSec + step);
      } else {
        nextEnd = Math.min(duration, endSec + step);
      }
    } else if (e.key === "Home") {
      e.preventDefault();
      if (handle === "start") {
        nextStart = 0;
      } else {
        nextEnd = Math.min(duration, startSec + 0.5);
      }
    } else if (e.key === "End") {
      e.preventDefault();
      if (handle === "start") {
        nextStart = Math.max(0, endSec - 0.5);
      } else {
        nextEnd = duration;
      }
    } else {
      return;
    }

    setStartSec(nextStart);
    setEndSec(nextEnd);
    if (videoRef.current) {
      videoRef.current.currentTime = handle === "start" ? nextStart : nextEnd;
    }
    onToggleTrim(true);
    onTrimChange(formatTimeHHMMSS(nextStart), formatTimeHHMMSS(nextEnd));
  };

  const handlePlayheadKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!isInteractive) return;
    const step = e.shiftKey ? 5 : 1;
    let nextTime = currentTime;

    if (e.key === "ArrowLeft") {
      e.preventDefault();
      nextTime = Math.max(0, currentTime - step);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      nextTime = Math.min(duration, currentTime + step);
    } else if (e.key === "Home") {
      e.preventDefault();
      nextTime = 0;
    } else if (e.key === "End") {
      e.preventDefault();
      nextTime = duration;
    } else {
      return;
    }

    setCurrentTime(nextTime);
    if (videoRef.current) {
      videoRef.current.currentTime = nextTime;
    }
  };

  const handleReset = () => {
    if (!isInteractive) return;
    setStartSec(0);
    setEndSec(duration);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
    }
    onToggleTrim(false);
    onTrimChange(formatTimeHHMMSS(0), formatTimeHHMMSS(duration));
  };

  const togglePreview = () => {
    const video = videoRef.current;
    if (!video || !isInteractive) return;
    if (isPlaying) {
      video.pause();
    } else {
      if (trimEnabled && (video.currentTime < startSec || video.currentTime >= endSec)) {
        video.currentTime = startSec;
      }
      video.play();
    }
  };

  const playheadPct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const startPct = duration > 0 ? (startSec / duration) * 100 : 0;
  const endPct = duration > 0 ? (endSec / duration) * 100 : 100;

  const tickCount = 6;
  const ticks = Array.from({ length: tickCount + 1 }).map(
    (_, i) => (i / tickCount) * (duration > 0 ? duration : 60)
  );

  return (
    <div className="deck-chassis-elevation border border-[#2B3038] rounded-sm p-5 sm:p-6 space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2B3038] pb-3.5">
        <div className="flex items-center gap-2.5">
          <Scissors className="w-4 h-4 text-[#B0B6C0]" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="text-base font-bold text-[#F1EFEA]">
            Video Timeline Trimmer
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!isInteractive}
            onClick={() => onToggleTrim(!trimEnabled)}
            aria-pressed={trimEnabled}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-sm border transition-colors min-h-[40px] sm:min-h-[36px] disabled:opacity-40 disabled:cursor-not-allowed ${
              trimEnabled && isInteractive
                ? "bg-[#F59E0B] text-[#111317] border-[#F59E0B]"
                : "bg-[#16191D] text-[#B0B6C0] border-[#2B3038] hover:border-[#525A66]"
            }`}
          >
            {trimEnabled ? "Trim Active" : "Trim Off"}
          </button>

          <button
            type="button"
            disabled={!isInteractive}
            onClick={setInPointToPlayhead}
            title="Set Start Point at Playhead"
            className="inline-flex items-center gap-1.5 bg-[#16191D] border border-[#2B3038] text-[#B0B6C0] hover:text-[#F1EFEA] hover:border-[#525A66] px-2.5 py-1.5 rounded-sm text-xs font-semibold transition-colors min-h-[40px] sm:min-h-[36px] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Bookmark className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Set Start [</span>
          </button>

          <button
            type="button"
            disabled={!isInteractive}
            onClick={setOutPointToPlayhead}
            title="Set End Point at Playhead"
            className="inline-flex items-center gap-1.5 bg-[#16191D] border border-[#2B3038] text-[#B0B6C0] hover:text-[#F1EFEA] hover:border-[#525A66] px-2.5 py-1.5 rounded-sm text-xs font-semibold transition-colors min-h-[40px] sm:min-h-[36px] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Flag className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Set End ]</span>
          </button>

          <button
            type="button"
            disabled={!isInteractive}
            onClick={() => handlePreset(15)}
            className="bg-[#16191D] border border-[#2B3038] text-[#B0B6C0] hover:text-[#F1EFEA] hover:border-[#525A66] px-2.5 py-1.5 rounded-sm text-xs font-semibold transition-colors min-h-[40px] sm:min-h-[36px] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            First 15s
          </button>

          <button
            type="button"
            disabled={!isInteractive}
            onClick={() => handlePreset(30)}
            className="bg-[#16191D] border border-[#2B3038] text-[#B0B6C0] hover:text-[#F1EFEA] hover:border-[#525A66] px-2.5 py-1.5 rounded-sm text-xs font-semibold transition-colors min-h-[40px] sm:min-h-[36px] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            First 30s
          </button>

          <button
            type="button"
            disabled={!isInteractive}
            onClick={handleReset}
            className="inline-flex items-center gap-1 bg-[#16191D] border border-[#2B3038] text-[#B0B6C0] hover:text-[#F1EFEA] hover:border-[#525A66] px-2.5 py-1.5 rounded-sm text-xs font-semibold transition-colors min-h-[40px] sm:min-h-[36px] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
            <span>Full</span>
          </button>
        </div>
      </div>

      {/* Time Ruler */}
      <div className="w-full flex justify-between px-1 deck-tabular text-xs text-[#9CA3AF]">
        {ticks.map((t, idx) => (
          <div
            key={idx}
            className={`${
              idx % 2 === 1 ? "hidden sm:flex" : "flex"
            } flex-col items-center whitespace-nowrap`}
          >
            <span className="leading-none">
              {isInteractive ? formatDisplayTime(t) : "--:--.-"}
            </span>
            <div className="w-px h-1.5 bg-[#3D4450] mt-1" />
          </div>
        ))}
      </div>

      {/* Interactive Timeline Track */}
      <div
        ref={trackRef}
        onClick={handleTrackClick}
        className={`deck-well-inset relative h-14 border border-[#232830] rounded-sm overflow-hidden ${
          isInteractive ? "cursor-pointer" : "cursor-default"
        }`}
      >
        {/* Fine Grid Pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:16px_100%]" />

        {!hasFile ? (
          <div className="absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-[#9CA3AF]">
            Load a video file above to scrub frames and drag trim boundaries.
          </div>
        ) : previewUnavailable ? (
          <div className="absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-[#9CA3AF]">
            Timeline scrubbing is unavailable for this container in browser playback—FFmpeg WASM will still convert the full video.
          </div>
        ) : (
          <>
            {/* Unselected Left Overlay */}
            <div
              className="absolute top-0 bottom-0 left-0 bg-[#090B0D]/75 pointer-events-none"
              style={{ width: `${startPct}%` }}
            />

            {/* Selected Clip Window */}
            <div
              className={`absolute top-0 bottom-0 border-t-2 border-b-2 ${
                trimEnabled
                  ? "bg-[#F59E0B]/20 border-[#F59E0B]"
                  : "bg-[#F1EFEA]/10 border-[#525A66]"
              }`}
              style={{
                left: `${startPct}%`,
                width: `${endPct - startPct}%`,
              }}
            />

            {/* Unselected Right Overlay */}
            <div
              className="absolute top-0 bottom-0 right-0 bg-[#090B0D]/75 pointer-events-none"
              style={{ width: `${100 - endPct}%` }}
            />

            {/* Left Trim Handle (24px WCAG target hit zone with centered 14px bar) */}
            <div
              role="slider"
              aria-label="Trim start handle"
              aria-valuemin={0}
              aria-valuemax={Math.round(endSec)}
              aria-valuenow={Math.round(startSec)}
              tabIndex={0}
              onKeyDown={(e) => handleSliderKeyDown("start", e)}
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingHandle("start");
              }}
              className="group absolute top-0 bottom-0 w-6 cursor-ew-resize flex items-center justify-center z-20 touch-none"
              style={{ left: `calc(${startPct}% - 12px)` }}
            >
              <div className="w-3.5 h-full bg-[#F59E0B] group-hover:bg-[#FBBF24] flex items-center justify-center transition-colors">
                <div className="w-0.5 h-5 bg-[#111317]" />
              </div>
            </div>

            {/* Right Trim Handle (24px WCAG target hit zone with centered 14px bar) */}
            <div
              role="slider"
              aria-label="Trim end handle"
              aria-valuemin={Math.round(startSec)}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(endSec)}
              tabIndex={0}
              onKeyDown={(e) => handleSliderKeyDown("end", e)}
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingHandle("end");
              }}
              className="group absolute top-0 bottom-0 w-6 cursor-ew-resize flex items-center justify-center z-20 touch-none"
              style={{ left: `calc(${endPct}% - 12px)` }}
            >
              <div className="w-3.5 h-full bg-[#F59E0B] group-hover:bg-[#FBBF24] flex items-center justify-center transition-colors">
                <div className="w-0.5 h-5 bg-[#111317]" />
              </div>
            </div>

            {/* Playhead Scrubber */}
            <div
              role="slider"
              aria-label="Playhead scrubber"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              tabIndex={isInteractive ? 0 : -1}
              onKeyDown={handlePlayheadKeyDown}
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingHandle("playhead");
              }}
              className="absolute top-0 bottom-0 w-4 -ml-2 flex justify-center z-30 cursor-ew-resize touch-none"
              style={{ left: `${playheadPct}%` }}
            >
              <div className="relative w-0.5 h-full bg-[#EF4444]">
                <div className="w-2.5 h-2.5 bg-[#EF4444] -ml-1 -mt-1 rotate-45 border border-[#F1EFEA]" />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={togglePreview}
          disabled={!isInteractive}
          className="inline-flex items-center justify-center gap-2 border border-[#3D4450] bg-[#16191D] hover:border-[#F59E0B] text-[#F1EFEA] px-4 py-2.5 rounded-sm text-xs font-semibold transition-colors min-h-[44px] sm:min-h-[40px] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isPlaying ? (
            <>
              <Pause className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={2} aria-hidden="true" />
              <span>Pause Preview</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={2} aria-hidden="true" />
              <span>{trimEnabled ? "Play Trimmed Segment" : "Play Full Video"}</span>
            </>
          )}
        </button>

        <div className="deck-well-inset border border-[#232830] rounded-sm px-3.5 py-2 flex flex-wrap items-center justify-between sm:justify-start gap-x-4 gap-y-1 deck-tabular text-xs">
          <div>
            <span className="text-[#9CA3AF] mr-1.5">START</span>
            <span className="font-semibold text-[#F1EFEA]">
              {isInteractive ? formatDisplayTime(startSec) : "00:00.0"}
            </span>
          </div>
          <span className="hidden sm:inline text-[#3D4450]" aria-hidden="true">
            |
          </span>
          <div>
            <span className="text-[#9CA3AF] mr-1.5">END</span>
            <span className="font-semibold text-[#F1EFEA]">
              {isInteractive ? formatDisplayTime(endSec) : "00:00.0"}
            </span>
          </div>
          <span className="hidden sm:inline text-[#3D4450]" aria-hidden="true">
            |
          </span>
          <div>
            <span className="text-[#9CA3AF] mr-1.5">SPAN</span>
            <span
              className={`font-semibold ${
                trimEnabled && isInteractive
                  ? "text-[#F59E0B]"
                  : isInteractive
                  ? "text-[#F1EFEA]"
                  : "text-[#9CA3AF]"
              }`}
            >
              {isInteractive
                ? formatDisplayTime(Math.max(0, endSec - startSec))
                : "00:00.0"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
