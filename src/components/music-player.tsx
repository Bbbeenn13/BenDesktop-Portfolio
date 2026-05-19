import { AnimatePresence, motion } from "framer-motion";
import {
  type ChangeEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type WheelEvent,
} from "react";

import { SYSTEM_PANEL_Z_INDEX } from "@/components/ui/panel-base";
import {
  type BgmTrack,
  fileToBgmTrack,
  loadBgmTracks,
  saveBgmTracks,
} from "@/canvas/persistence/bgm-storage";
import { tw } from "@/lib/utils";

const DEFAULT_VOLUME = 0.68;
const STATUS_TIMEOUT_MS = 2400;
const VOLUME_WHEEL_STEP = 0.0014;
const CLICK_DELAY_MS = 180;
const VOLUME_RING_RADIUS = 28;
const VOLUME_RING_CIRCUMFERENCE = 2 * Math.PI * VOLUME_RING_RADIUS;

interface HoverPoint {
  x: number;
  y: number;
}

const clampVolume = (value: number) => Math.min(1, Math.max(0, value));

function MediaPulseIcon() {
  return (
    <svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24">
      <path
        d="M4 13.5c2.25-4.1 4.5-4.1 6.75 0s4.5 4.1 6.75 0L20 9"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M4 17.5c2.25-2.6 4.5-2.6 6.75 0s4.5 2.6 6.75 0"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.42"
        strokeWidth="2"
      />
    </svg>
  );
}

export function MusicPlayer() {
  const [tracks, setTracks] = useState<BgmTrack[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isListOpen, setIsListOpen] = useState(false);
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  const [status, setStatus] = useState<string | null>(null);
  const [hoverPoint, setHoverPoint] = useState<HoverPoint | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const statusTimerRef = useRef<number | null>(null);
  const clickTimerRef = useRef<number | null>(null);

  const currentTrack = useMemo(
    () => tracks.find((track) => track.id === currentTrackId) ?? tracks[0],
    [currentTrackId, tracks]
  );

  const showStatus = useCallback((message: string) => {
    setStatus(message);

    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }

    statusTimerRef.current = window.setTimeout(() => {
      setStatus(null);
      statusTimerRef.current = null;
    }, STATUS_TIMEOUT_MS);
  }, []);

  const persistTracks = useCallback(
    async (nextTracks: BgmTrack[]) => {
      setTracks(nextTracks);

      try {
        await saveBgmTracks(nextTracks);
      } catch (_error) {
        showStatus("Music could not be saved");
      }
    },
    [showStatus]
  );

  useEffect(() => {
    let isMounted = true;

    loadBgmTracks()
      .then((storedTracks) => {
        if (!isMounted) {
          return;
        }

        setTracks(storedTracks);
        setCurrentTrackId(storedTracks[0]?.id ?? null);
      })
      .catch(() => {
        if (isMounted) {
          showStatus("Music library unavailable");
        }
      });

    return () => {
      isMounted = false;

      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }

      if (clickTimerRef.current !== null) {
        window.clearTimeout(clickTimerRef.current);
      }
    };
  }, [showStatus]);

  useEffect(() => {
    if (!currentTrack) {
      setCurrentTrackId(null);
      setIsPlaying(false);
      return;
    }

    if (currentTrack.id !== currentTrackId) {
      setCurrentTrackId(currentTrack.id);
    }
  }, [currentTrack, currentTrackId]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;

    if (!audio) {
      return;
    }

    if (!(currentTrack && isPlaying)) {
      audio.pause();
      return;
    }

    audio.play().catch(() => {
      setIsPlaying(false);
      showStatus("Playback needs a click");
    });
  }, [currentTrack, isPlaying, showStatus]);

  const handleFilesSelected = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.currentTarget.files ?? []);
      event.currentTarget.value = "";

      if (files.length === 0) {
        return;
      }

      try {
        const nextTracks = await Promise.all(files.map(fileToBgmTrack));
        const mergedTracks = [...tracks, ...nextTracks];
        await persistTracks(mergedTracks);
        setCurrentTrackId(
          (existingTrackId) => existingTrackId ?? nextTracks[0]?.id ?? null
        );
        setIsListOpen(true);
        showStatus(
          `${nextTracks.length} MP3${nextTracks.length > 1 ? "s" : ""} added`
        );
      } catch (_error) {
        showStatus("Upload failed");
      }
    },
    [persistTracks, showStatus, tracks]
  );

  const handleUploadClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const togglePlayback = useCallback(() => {
    if (!currentTrack) {
      setIsListOpen(true);
      handleUploadClick();
      return;
    }

    setIsPlaying((wasPlaying) => !wasPlaying);
  }, [currentTrack, handleUploadClick]);

  const handlePlusClick = useCallback(() => {
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
    }

    clickTimerRef.current = window.setTimeout(() => {
      setIsListOpen((wasOpen) => !wasOpen);
      clickTimerRef.current = null;
    }, CLICK_DELAY_MS);
  }, []);

  const handlePlusDoubleClick = useCallback(() => {
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }

    togglePlayback();
  }, [togglePlayback]);

  const playTrack = useCallback((trackId: string) => {
    setCurrentTrackId(trackId);
    setIsPlaying(true);
    setIsListOpen(false);
  }, []);

  const selectTrack = useCallback((trackId: string) => {
    setCurrentTrackId(trackId);
  }, []);

  const handleWheelVolume = useCallback(
    (event: WheelEvent<HTMLDivElement>) => {
      event.preventDefault();
      setVolume(clampVolume(volume - event.deltaY * VOLUME_WHEEL_STEP));
    },
    [volume]
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      setHoverPoint({
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
    },
    []
  );

  const handlePointerLeave = useCallback(() => {
    setHoverPoint(null);
  }, []);

  const handleEnded = useCallback(() => {
    const activeIndex = tracks.findIndex(
      (track) => track.id === currentTrack?.id
    );

    if (tracks.length > 1 && activeIndex >= 0) {
      const nextTrack = tracks[(activeIndex + 1) % tracks.length];
      setCurrentTrackId(nextTrack?.id ?? null);
      return;
    }

    setIsPlaying(false);
  }, [currentTrack?.id, tracks]);

  const displayName = status ?? currentTrack?.name ?? "No BGM selected";
  const volumeRingOffset = VOLUME_RING_CIRCUMFERENCE * (1 - volume);
  const volumeRingOpacity = Math.min(1, Math.max(0, volume * 1.25));
  const hoverBackground = hoverPoint
    ? `radial-gradient(circle at ${hoverPoint.x}px ${hoverPoint.y}px, rgba(255,255,255,0.9), rgba(255,255,255,0.38) 34%, transparent 70%)`
    : "linear-gradient(135deg, rgba(255,255,255,0.78), rgba(255,255,255,0.34))";

  return (
    <div
      className="fixed bottom-6 left-1/2 w-[min(90vw,18rem)] -translate-x-1/2"
      style={{ zIndex: SYSTEM_PANEL_Z_INDEX }}
    >
      <motion.div
        animate={{ opacity: 1, y: 0 }}
        className="group relative flex flex-col items-center"
        data-cursor="action"
        data-no-drag
        initial={{ opacity: 0, y: 16 }}
        onPointerLeave={handlePointerLeave}
        onPointerMove={handlePointerMove}
        onWheel={handleWheelVolume}
        role="group"
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        whileHover={{ y: -2 }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 opacity-45 blur-2xl transition-opacity duration-300 group-hover:opacity-80"
          style={{ background: hoverBackground }}
        />

        <AnimatePresence>
          {isListOpen ? (
            <motion.div
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className="relative mb-3 w-full rounded-2xl border border-white/80 bg-white/82 p-2 text-neutral-800 shadow-[0_18px_60px_rgba(15,23,42,0.16)] backdrop-blur-2xl"
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
            >
              <button
                aria-label="Add MP3"
                className="mb-2 flex h-9 w-full items-center justify-center rounded-xl border border-neutral-950/8 bg-neutral-950/[0.03] font-medium text-neutral-700 text-xs transition hover:bg-neutral-950/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20"
                data-cursor="action"
                onClick={handleUploadClick}
                type="button"
              >
                Add MP3
              </button>

              <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                {tracks.length > 0 ? (
                  tracks.map((track) => {
                    const isActive = track.id === currentTrack?.id;

                    return (
                      <button
                        aria-label={`Select ${track.name}`}
                        className={tw(
                          "block w-full truncate rounded-lg px-3 py-2 text-left text-neutral-600 text-xs transition focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20",
                          isActive
                            ? "bg-neutral-950/[0.08] font-medium text-neutral-950"
                            : "hover:bg-neutral-950/[0.05]"
                        )}
                        data-cursor="action"
                        key={track.id}
                        onClick={() => selectTrack(track.id)}
                        onDoubleClick={() => playTrack(track.id)}
                        title="Double click to play"
                        type="button"
                      >
                        {track.name}
                      </button>
                    );
                  })
                ) : (
                  <div className="px-3 py-3 text-center text-neutral-500 text-xs">
                    Add an MP3 to begin
                  </div>
                )}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="relative mb-2 max-w-full rounded-full border border-white/70 bg-white/74 px-4 py-1.5 text-center text-neutral-700 text-xs shadow-[0_12px_36px_rgba(15,23,42,0.12)] shadow-black/5 backdrop-blur-xl">
          <span className="block max-w-[15rem] truncate font-medium">
            {displayName}
          </span>
        </div>

        <div className="relative flex items-center">
          <input
            accept="audio/mpeg,audio/mp3"
            className="hidden"
            multiple
            onChange={handleFilesSelected}
            ref={fileInputRef}
            type="file"
          />

          <div className="pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-full border border-white/75 bg-white/90 px-3 py-1 text-neutral-600 text-xs shadow-[0_10px_32px_rgba(15,23,42,0.12)] backdrop-blur-xl group-hover:block">
            Double click to play, click to open list
          </div>

          <motion.button
            aria-label="Open BGM list. Double click to play or pause."
            className="relative grid size-16 place-items-center rounded-full bg-transparent text-neutral-900 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20"
            data-cursor="action"
            onClick={handlePlusClick}
            onDoubleClick={handlePlusDoubleClick}
            title="Double click to play, click to open list"
            type="button"
            whileTap={{ scale: 0.96 }}
          >
            <svg
              aria-hidden="true"
              className="absolute inset-0 size-16 -rotate-90"
              viewBox="0 0 64 64"
            >
              <circle
                className="stroke-white/35"
                cx="32"
                cy="32"
                fill="none"
                r={VOLUME_RING_RADIUS}
                strokeWidth="2"
              />
              <circle
                cx="32"
                cy="32"
                fill="none"
                r={VOLUME_RING_RADIUS}
                strokeDasharray={VOLUME_RING_CIRCUMFERENCE}
                strokeDashoffset={volumeRingOffset}
                strokeLinecap="round"
                strokeWidth="2.25"
                style={{
                  filter: "drop-shadow(0 0 5px rgba(52, 255, 135, 0.72))",
                  opacity: volumeRingOpacity,
                  stroke: "#34ff87",
                  transition:
                    "stroke-dashoffset 150ms ease, opacity 150ms ease",
                }}
              />
            </svg>
            <span className="grid size-12 place-items-center rounded-full border border-white/80 bg-white text-neutral-900 shadow-[0_10px_28px_rgba(15,23,42,0.14)] transition group-hover:bg-neutral-50">
              <MediaPulseIcon />
            </span>
          </motion.button>
        </div>

        {/* biome-ignore lint/a11y/useMediaCaption: user-uploaded BGM has no caption track. */}
        <audio onEnded={handleEnded} ref={audioRef} src={currentTrack?.src} />
      </motion.div>
    </div>
  );
}
