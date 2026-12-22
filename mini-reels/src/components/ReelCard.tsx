import { useEffect, useRef, useState } from 'react';
import type { MouseEvent, SyntheticEvent } from 'react';
import type { Reel } from '../types/reel';

export interface ReelCardProps {
  reel: Reel;
  isActive: boolean;
  isLiked?: boolean;
  isMuted?: boolean;
  isCommentDrawerOpen?: boolean;
  onToggleLike?: () => void;
  onDoubleTapLike?: () => void;
  onToggleFollow?: () => void;
  onToggleComments?: () => void;
}

interface HeartBurst {
  id: number;
  x: number;
  y: number;
}

export function ReelCard({
  reel,
  isActive,
  isLiked = false,
  isMuted = true,
  isCommentDrawerOpen = false,
  onToggleLike,
  onDoubleTapLike,
  onToggleFollow,
  onToggleComments,
}: ReelCardProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const lastTapRef = useRef<number>(0);
  const [heartPopKey, setHeartPopKey] = useState<number>(0);
  const [bursts, setBursts] = useState<HeartBurst[]>([]);

  const initial = reel.creatorHandle.replace('@', '').charAt(0).toUpperCase();

  // Play only the active reel and keep DOM muted/volume state synchronized
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = isActive ? isMuted : true;
    video.volume = 1;

    if (isActive) {
      console.debug(`[Reel ${reel.id}] DOM mute state:`, {
        muted: video.muted,
        volume: video.volume,
      });

      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [isActive, reel.id, reel.videoUrl, isMuted]);

  const handleVideoError = (event: SyntheticEvent<HTMLVideoElement>): void => {
    const target = event.currentTarget;
    console.error(`Failed to load video for reel "${reel.id}":`, {
      src: reel.videoUrl,
      errorCode: target.error?.code ?? null,
      errorMessage: target.error?.message ?? 'Unknown media error',
    });
  };

  const triggerHeartBurst = (clientX: number, clientY: number): void => {
    const rect = articleRef.current?.getBoundingClientRect();
    const x = rect ? clientX - rect.left : 0;
    const y = rect ? clientY - rect.top : 0;
    const id = Date.now() + Math.floor(Math.random() * 1000);

    setBursts((prev) => [...prev, { id, x, y }]);
    setHeartPopKey((prev) => prev + 1);
    onDoubleTapLike?.();

    window.setTimeout(() => {
      setBursts((prev) => prev.filter((burst) => burst.id !== id));
    }, 800);
  };

  const handleDoubleClick = (event: MouseEvent<HTMLElement>): void => {
    const target = event.target as HTMLElement;
    if (target.closest('button, aside')) return;
    triggerHeartBurst(event.clientX, event.clientY);
  };

  const handleTouchTap = (event: SyntheticEvent<HTMLElement>): void => {
    const target = event.target as HTMLElement;
    if (target.closest('button, aside')) return;

    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      const rect = articleRef.current?.getBoundingClientRect();
      if (rect) {
        triggerHeartBurst(rect.left + rect.width / 2, rect.top + rect.height / 2);
      }
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  };

  const handleLikeClick = (): void => {
    if (!isLiked) {
      setHeartPopKey((prev) => prev + 1);
    }
    onToggleLike?.();
  };

  return (
    <article
      ref={articleRef}
      onDoubleClick={handleDoubleClick}
      onTouchEnd={handleTouchTap}
      className="relative h-full w-full overflow-hidden rounded-none bg-black select-none md:rounded-[1.9rem]"
      aria-label={`Reel by ${reel.creatorHandle}`}
    >
      {/* Background video surface strictly locked inside container */}
      <video
        key={reel.id}
        ref={videoRef}
        src={reel.videoUrl}
        className="absolute inset-0 h-full w-full object-cover"
        playsInline
        loop
        muted={isActive ? isMuted : true}
        autoPlay={isActive}
        preload="auto"
        onError={handleVideoError}
      />

      {/* Double-tap / double-click floating heart bursts */}
      {bursts.map((burst) => (
        <span
          key={burst.id}
          aria-hidden="true"
          style={{ left: `${burst.x}px`, top: `${burst.y}px` }}
          className="animate-heart-burst pointer-events-none absolute z-30 text-rose-400 drop-shadow-[0_10px_28px_rgba(244,63,94,0.55)]"
        >
          <svg
            className="h-24 w-24"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
          </svg>
        </span>
      ))}

      {/* Subtle top & bottom gradient scrims for glass overlay legibility */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/50 via-black/15 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />

      {/* Right vertical action rail: Like & Comments (above stationary Up/Down arrows) */}
      <div
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 8rem)' }}
        className="absolute right-3.5 z-20 flex flex-col items-center gap-3.5"
      >
        {/* Like button with pop/bounce micro-animation */}
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={handleLikeClick}
            aria-label={isLiked ? 'Unlike reel' : 'Like reel'}
            aria-pressed={isLiked}
            className={`liquid-glass-control flex h-12 w-12 cursor-pointer items-center justify-center active:scale-90 ${
              isLiked ? 'text-rose-400' : 'text-white'
            }`}
          >
            <svg
              key={heartPopKey}
              className={`h-5 w-5 ${isLiked && heartPopKey > 0 ? 'animate-heart-pop' : ''}`}
              viewBox="0 0 24 24"
              fill={isLiked ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
            </svg>
          </button>
          <span className="text-[11px] font-medium text-white/95 drop-shadow">
            {reel.likes.toLocaleString()}
          </span>
        </div>

        {/* Comment drawer toggle */}
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={onToggleComments}
            aria-label="Toggle comments drawer"
            aria-expanded={isCommentDrawerOpen}
            className="liquid-glass-control flex h-12 w-12 cursor-pointer items-center justify-center text-white active:scale-95"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </button>
          <span className="text-[11px] font-medium text-white/95 drop-shadow">
            {reel.commentsCount}
          </span>
        </div>
      </div>

      {/* Bottom-left creator info & caption */}
      <div
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.5rem)' }}
        className="absolute right-20 left-4 z-20 space-y-2.5 text-white"
      >
        <div className="flex items-center gap-2.5">
          <div className="liquid-glass-control flex h-9 w-9 shrink-0 items-center justify-center text-xs font-semibold text-white">
            {initial}
          </div>

          <span className="truncate text-sm font-semibold tracking-tight drop-shadow">
            {reel.creatorHandle}
          </span>

          <button
            type="button"
            onClick={onToggleFollow}
            className={`liquid-glass-control shrink-0 cursor-pointer px-3.5 py-1 text-xs font-semibold active:scale-95 ${
              reel.isFollowing ? 'text-white/85' : 'text-white'
            }`}
          >
            {reel.isFollowing ? 'Following' : 'Follow'}
          </button>
        </div>

        <p className="line-clamp-2 text-[13px] leading-relaxed font-normal text-white/90 drop-shadow">
          {reel.caption}
        </p>
      </div>

      {/* Smooth slide-up / slide-down comment drawer */}
      <aside
        aria-label="Comments drawer"
        aria-hidden={!isCommentDrawerOpen}
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)' }}
        className={`liquid-glass-drawer absolute inset-x-0 bottom-0 z-30 flex h-[48%] flex-col px-4 pt-4 text-slate-900 transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] dark:text-slate-100 ${
          isCommentDrawerOpen
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-full opacity-0'
        }`}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-400/50 dark:bg-white/25" />

        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">
            Comments ({reel.commentsCount})
          </h2>
          <button
            type="button"
            onClick={onToggleComments}
            className="cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
          >
            Close
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-slate-400/40 px-4 text-center text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
          Comment drawer scaffold — add your comment list &amp; input state here.
        </div>
      </aside>
    </article>
  );
}
