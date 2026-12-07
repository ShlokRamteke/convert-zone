"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, Scissors, AlertCircle } from "lucide-react";

interface AudioWaveformTrimmerProps {
  file: File | null;
  trimEnabled: boolean;
  onToggleTrim: (enabled: boolean) => void;
  onTrimChange: (startTime: string, endTime: string, durationSec: number) => void;
}

function formatTime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 10);
  if (hrs > 0) {
    return `${hrs.toString().padStart(2, "0")}:${mins
      .toString()
      .padStart(2, "0")}:${secs.toString().padStart(2, "0")}.${ms}`;
  }
  return `${mins.toString().padStart(2, "0")}:${secs
    .toString()
    .padStart(2, "0")}.${ms}`;
}

function formatTimeHHMMSS(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${hrs.toString().padStart(2, "0")}:${mins
    .toString()
    .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export default function AudioWaveformTrimmer({
  file,
  trimEnabled,
  onToggleTrim,
  onTrimChange,
}: AudioWaveformTrimmerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wavesurferRef = useRef<any>(null);
  const regionRef = useRef<any>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const [totalDuration, setTotalDuration] = useState(0);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(0);

  useEffect(() => {
    setIsPlaying(false);
    setIsLoaded(false);
    setDecodeError(null);
    setTotalDuration(0);
    setStartSec(0);
    setEndSec(0);
    regionRef.current = null;

    if (!containerRef.current || !file) return;

    let isMounted = true;
    let wsInstance: any = null;
    const objectUrl = URL.createObjectURL(file);

    const initWaveSurfer = async () => {
      try {
        const WaveSurfer = (await import("wavesurfer.js")).default;
        const RegionsPlugin = (await import("wavesurfer.js/dist/plugins/regions.js")).default;

        if (!isMounted || !containerRef.current) return;

        if (wavesurferRef.current) {
          wavesurferRef.current.destroy();
        }

        const ws = WaveSurfer.create({
          container: containerRef.current,
          waveColor: "#4B5563",
          progressColor: "#F59E0B",
          cursorColor: "#F1EFEA",
          barWidth: 2,
          barGap: 2,
          height: 112,
          url: objectUrl,
        });

        const wsRegions = ws.registerPlugin(RegionsPlugin.create());
        wsInstance = ws;
        wavesurferRef.current = ws;

        ws.on("ready", () => {
          if (!isMounted) return;
          const duration = ws.getDuration();
          setTotalDuration(duration);
          setIsLoaded(true);

          const initialEnd = duration;
          setStartSec(0);
          setEndSec(initialEnd);

          const region = wsRegions.addRegion({
            start: 0,
            end: initialEnd,
            color: "rgba(245, 158, 11, 0.24)",
            drag: true,
            resize: true,
          });

          regionRef.current = region;
          onTrimChange(formatTimeHHMMSS(0), formatTimeHHMMSS(initialEnd), initialEnd);

          region.on("update-end", () => {
            if (!isMounted) return;
            setStartSec(region.start);
            setEndSec(region.end);
            onToggleTrim(true);
            onTrimChange(
              formatTimeHHMMSS(region.start),
              formatTimeHHMMSS(region.end),
              region.end - region.start
            );
          });
        });

        ws.on("error", () => {
          if (!isMounted) return;
          setDecodeError(
            "Waveform preview is unavailable for this container in browser audio, but FFmpeg WASM can still convert the full track locally."
          );
          onToggleTrim(false);
        });

        ws.on("play", () => setIsPlaying(true));
        ws.on("pause", () => setIsPlaying(false));
        ws.on("finish", () => setIsPlaying(false));
      } catch (err) {
        console.error("Failed to load WaveSurfer:", err);
        if (isMounted) {
          setDecodeError(
            "Waveform preview could not initialize for this file. Full-track conversion remains ready."
          );
          onToggleTrim(false);
        }
      }
    };

    initWaveSurfer();

    return () => {
      isMounted = false;
      URL.revokeObjectURL(objectUrl);
      if (wsInstance) {
        try {
          wsInstance.destroy();
        } catch {}
      }
    };
  }, [file]);

  const togglePlayPause = () => {
    if (!wavesurferRef.current || !isLoaded) return;
    if (isPlaying) {
      wavesurferRef.current.pause();
      return;
    }
    if (regionRef.current && trimEnabled) {
      regionRef.current.play();
    } else {
      wavesurferRef.current.playPause();
    }
  };

  const handlePreset = (seconds: number) => {
    if (!regionRef.current || !totalDuration) return;
    const newEnd = Math.min(totalDuration, seconds);
    regionRef.current.setOptions({
      start: 0,
      end: newEnd,
    });
    setStartSec(0);
    setEndSec(newEnd);
    onToggleTrim(true);
    onTrimChange(formatTimeHHMMSS(0), formatTimeHHMMSS(newEnd), newEnd);
  };

  const handleReset = () => {
    if (!regionRef.current || !totalDuration) return;
    regionRef.current.setOptions({
      start: 0,
      end: totalDuration,
    });
    setStartSec(0);
    setEndSec(totalDuration);
    onToggleTrim(false);
    onTrimChange(formatTimeHHMMSS(0), formatTimeHHMMSS(totalDuration), totalDuration);
  };

  const applyNumericBounds = (nextStart: number, nextEnd: number) => {
    if (!regionRef.current || !totalDuration) return;
    const clampedStart = Math.max(0, Math.min(nextStart, Math.max(0, totalDuration - 0.5)));
    const clampedEnd = Math.min(totalDuration, Math.max(nextEnd, clampedStart + 0.5));
    regionRef.current.setOptions({
      start: clampedStart,
      end: clampedEnd,
    });
    setStartSec(clampedStart);
    setEndSec(clampedEnd);
    onToggleTrim(true);
    onTrimChange(
      formatTimeHHMMSS(clampedStart),
      formatTimeHHMMSS(clampedEnd),
      clampedEnd - clampedStart
    );
  };

  return (
    <div className="deck-chassis-elevation border border-[#2B3038] rounded-sm p-5 sm:p-6 flex flex-col justify-between gap-4 h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Scissors className="w-4 h-4 text-[#B0B6C0]" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="text-base font-bold text-[#F1EFEA]">
            Waveform Region Trimmer
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!file || !isLoaded}
            onClick={() => onToggleTrim(!trimEnabled)}
            aria-pressed={trimEnabled}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-sm border transition-colors min-h-[40px] sm:min-h-[36px] disabled:opacity-40 disabled:cursor-not-allowed ${
              trimEnabled && file && isLoaded
                ? "bg-[#F59E0B] text-[#111317] border-[#F59E0B]"
                : "bg-[#16191D] text-[#B0B6C0] border-[#2B3038] hover:border-[#525A66]"
            }`}
          >
            {trimEnabled ? "Trim Active" : "Trim Off"}
          </button>
          <button
            type="button"
            disabled={!file || !isLoaded}
            onClick={() => handlePreset(15)}
            className="text-xs bg-[#16191D] border border-[#2B3038] text-[#B0B6C0] hover:text-[#F1EFEA] hover:border-[#525A66] px-2.5 py-1.5 rounded-sm transition-colors min-h-[40px] sm:min-h-[36px] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            First 15s
          </button>
          <button
            type="button"
            disabled={!file || !isLoaded}
            onClick={() => handlePreset(30)}
            className="text-xs bg-[#16191D] border border-[#2B3038] text-[#B0B6C0] hover:text-[#F1EFEA] hover:border-[#525A66] px-2.5 py-1.5 rounded-sm transition-colors min-h-[40px] sm:min-h-[36px] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            First 30s
          </button>
          <button
            type="button"
            disabled={!file || !isLoaded}
            onClick={handleReset}
            className="text-xs inline-flex items-center gap-1 bg-[#16191D] border border-[#2B3038] text-[#B0B6C0] hover:text-[#F1EFEA] hover:border-[#525A66] px-2.5 py-1.5 rounded-sm transition-colors min-h-[40px] sm:min-h-[36px] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
            <span>Full</span>
          </button>
        </div>
      </div>

      {/* Recessed Waveform Well */}
      <div className="deck-well-inset flex-1 relative border border-[#232830] rounded-sm p-4 min-h-[156px] flex flex-col justify-center">
        {!file ? (
          <div className="text-center py-6 space-y-1.5">
            <p className="text-sm font-semibold text-[#F1EFEA]">
              No audio track loaded in trimmer
            </p>
            <p className="text-xs text-[#9CA3AF] max-w-[44ch] mx-auto">
              Drop an audio or video file above to render its waveform and drag
              start/end handles.
            </p>
          </div>
        ) : decodeError ? (
          <div className="flex items-start gap-2.5 text-xs text-[#E5E7EB] py-4 px-2">
            <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
            <p className="leading-relaxed">{decodeError}</p>
          </div>
        ) : (
          <>
            {!isLoaded && (
              <div className="h-28 flex items-center justify-center text-xs text-[#9CA3AF]">
                Decoding audio waveform in local memory...
              </div>
            )}
            <div ref={containerRef} className={`w-full ${!isLoaded ? "hidden" : ""}`} />
          </>
        )}
      </div>

      {/* Transport & Timecode Readout */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={togglePlayPause}
          disabled={!file || !isLoaded || Boolean(decodeError)}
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
              <span>{trimEnabled ? "Play Trimmed Region" : "Play Full Track"}</span>
            </>
          )}
        </button>

        <div className="deck-well-inset border border-[#232830] rounded-sm px-3.5 py-2 flex flex-wrap items-center justify-between sm:justify-start gap-x-4 gap-y-1 deck-tabular text-xs">
          <div>
            <span className="text-[#9CA3AF] mr-1.5">START</span>
            <span className="font-semibold text-[#F1EFEA]">
              {formatTime(startSec)}
            </span>
          </div>
          <span className="hidden sm:inline text-[#3D4450]" aria-hidden="true">
            |
          </span>
          <div>
            <span className="text-[#9CA3AF] mr-1.5">END</span>
            <span className="font-semibold text-[#F1EFEA]">
              {formatTime(endSec)}
            </span>
          </div>
          <span className="hidden sm:inline text-[#3D4450]" aria-hidden="true">
            |
          </span>
          <div>
            <span className="text-[#9CA3AF] mr-1.5">SPAN</span>
            <span className="font-semibold text-[#F59E0B]">
              {formatTime(Math.max(0, endSec - startSec))}
            </span>
          </div>
        </div>
      </div>

      {/* Keyboard-Accessible Trim Range Inputs (Dragging Alternative) */}
      {file && isLoaded && !decodeError && totalDuration > 0 && (
        <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[#232830]">
          <div className="flex items-center justify-between gap-2 bg-[#0E1013] border border-[#2B3038] rounded-sm px-3 py-1.5">
            <label htmlFor="audio-trim-start-sec" className="text-xs text-[#9CA3AF] shrink-0">
              Start (s)
            </label>
            <input
              id="audio-trim-start-sec"
              type="number"
              min={0}
              max={Math.max(0, Number((endSec - 0.5).toFixed(1)))}
              step={0.5}
              value={Number(startSec.toFixed(1))}
              onChange={(e) => applyNumericBounds(Number(e.target.value) || 0, endSec)}
              className="deck-tabular w-20 bg-transparent text-right text-xs font-semibold text-[#F1EFEA] focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-between gap-2 bg-[#0E1013] border border-[#2B3038] rounded-sm px-3 py-1.5">
            <label htmlFor="audio-trim-end-sec" className="text-xs text-[#9CA3AF] shrink-0">
              End (s)
            </label>
            <input
              id="audio-trim-end-sec"
              type="number"
              min={Number((startSec + 0.5).toFixed(1))}
              max={Number(totalDuration.toFixed(1))}
              step={0.5}
              value={Number(endSec.toFixed(1))}
              onChange={(e) => applyNumericBounds(startSec, Number(e.target.value) || totalDuration)}
              className="deck-tabular w-20 bg-transparent text-right text-xs font-semibold text-[#F1EFEA] focus:outline-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}
