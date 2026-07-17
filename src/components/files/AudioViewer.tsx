import { useEffect, useRef, useState, useCallback } from "react";
import { Play, Pause, SkipBack, SkipForward, SpeakerHigh, SpeakerX } from "@phosphor-icons/react";

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function AudioViewer({ src, filename }: { src: string; filename: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [seeking, setSeeking] = useState(false);

  const togglePlay = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play();
    else a.pause();
  }, []);

  const seek = useCallback((time: number) => {
    const a = audioRef.current;
    if (a) a.currentTime = time;
  }, []);

  const skip = useCallback((offset: number) => {
    const a = audioRef.current;
    if (a) a.currentTime = Math.min(Math.max(a.currentTime + offset, 0), a.duration || 0);
  }, []);

  const toggleMute = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    a.muted = !a.muted;
    setMuted(a.muted);
  }, []);

  const setAudioVolume = useCallback((v: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.volume = v;
    setVolume(v);
    if (v > 0 && a.muted) {
      a.muted = false;
      setMuted(false);
    }
  }, []);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => setPlaying(false);
    const onTimeUpdate = () => { if (!seeking) setCurrentTime(a.currentTime); };
    const onLoadedMetadata = () => setDuration(a.duration);
    const onVolumeChange = () => { setVolume(a.volume); setMuted(a.muted); };

    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    a.addEventListener("ended", onEnded);
    a.addEventListener("timeupdate", onTimeUpdate);
    a.addEventListener("loadedmetadata", onLoadedMetadata);
    a.addEventListener("volumechange", onVolumeChange);

    return () => {
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
      a.removeEventListener("ended", onEnded);
      a.removeEventListener("timeupdate", onTimeUpdate);
      a.removeEventListener("loadedmetadata", onLoadedMetadata);
      a.removeEventListener("volumechange", onVolumeChange);
    };
  }, [seeking]);

  return (
    <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-secondary">
        <span className="text-xs text-muted-foreground/85 font-mono truncate">{filename}</span>
        <a
          href={src}
          download
          className="ml-auto text-xs text-muted-foreground/65 hover:text-muted-foreground transition-colors shrink-0"
        >
          Download
        </a>
      </div>
      <div className="p-5">
        <audio ref={audioRef} src={src} preload="metadata" className="hidden" />

        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-1">
            <div className="text-xs text-muted-foreground/65 font-mono w-10 text-right shrink-0 tabular-nums">
              {formatTime(currentTime)}
            </div>
            <div className="flex-1 mx-2">
              <input
                type="range"
                min={0}
                max={duration || 0}
                value={currentTime}
                onChange={(e) => {
                  const t = Number(e.target.value);
                  setCurrentTime(t);
                  seek(t);
                }}
                onMouseDown={() => setSeeking(true)}
                onMouseUp={() => setSeeking(false)}
                onTouchStart={() => setSeeking(true)}
                onTouchEnd={() => setSeeking(false)}
                className="w-full h-1.5 appearance-none bg-muted rounded-full cursor-pointer
                  [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
                  [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-foreground [&::-webkit-slider-thumb]:cursor-pointer
                  [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:rounded-full
                  [&::-moz-range-thumb]:bg-foreground [&::-moz-range-thumb]:border-none [&::-moz-range-thumb]:cursor-pointer"
              />
            </div>
            <div className="text-xs text-muted-foreground/65 font-mono w-10 text-left shrink-0 tabular-nums">
              {formatTime(duration)}
            </div>
          </div>

          <div className="flex items-center justify-center gap-1">
            <button
              onClick={() => skip(-10)}
              className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground/70 hover:text-foreground/80"
              title="Rewind 10s"
            >
              <SkipBack weight="bold" className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={togglePlay}
              className="p-2 rounded-full bg-foreground/10 hover:bg-foreground/15 transition-colors text-foreground/80"
              title={playing ? "Pause" : "Play"}
            >
              {playing ? (
                <Pause weight="fill" className="w-4 h-4" />
              ) : (
                <Play weight="fill" className="w-4 h-4 ml-0.5" />
              )}
            </button>
            <button
              onClick={() => skip(10)}
              className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground/70 hover:text-foreground/80"
              title="Forward 10s"
            >
              <SkipForward weight="bold" className="w-3.5 h-3.5" />
            </button>

            <div className="flex items-center gap-1 ml-4">
              <button
                onClick={toggleMute}
                className="p-1 rounded-md hover:bg-muted transition-colors text-muted-foreground/70 hover:text-foreground/80"
                title={muted ? "Unmute" : "Mute"}
              >
                {muted ? (
                  <SpeakerX weight="bold" className="w-3.5 h-3.5" />
                ) : (
                  <SpeakerHigh weight="bold" className="w-3.5 h-3.5" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => setAudioVolume(Number(e.target.value))}
                className="w-16 h-1 appearance-none bg-muted rounded-full cursor-pointer
                  [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5
                  [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-foreground [&::-webkit-slider-thumb]:cursor-pointer
                  [&::-moz-range-thumb]:w-2.5 [&::-moz-range-thumb]:h-2.5 [&::-moz-range-thumb]:rounded-full
                  [&::-moz-range-thumb]:bg-foreground [&::-moz-range-thumb]:border-none [&::-moz-range-thumb]:cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
