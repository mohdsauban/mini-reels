import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { ReelCard } from './components/ReelCard';
import { fetchPixabayReels, MOCK_REELS } from './data/mockReels';
import type { FeedTab, Reel } from './types/reel';

const DRAG_THRESHOLD_PX = 80;

export function App() {
  // Light / Dark theme toggle (default: light pearl glass)
  const [isDark, setIsDark] = useState<boolean>(false);

  // Feed & interactive state
  const [reels, setReels] = useState<Reel[]>(MOCK_REELS);
  const [activeTab, setActiveTab] = useState<FeedTab>('forYou');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set());
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [isCommentDrawerOpen, setIsCommentDrawerOpen] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Pointer drag state for vertical reel swiping
  const [dragOffsetY, setDragOffsetY] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartYRef = useRef<number | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Load live reels from Pixabay on mount; fall back to MOCK_REELS on error or missing key
  useEffect(() => {
    let isCancelled = false;

    fetchPixabayReels()
      .then((liveReels) => {
        if (isCancelled) return;
        setReels(liveReels);
        setCurrentIndex(0);
        setFetchError(null);
      })
      .catch((error: unknown) => {
        if (isCancelled) return;
        const message =
          error instanceof Error ? error.message : 'Unable to load Pixabay videos.';
        console.warn('Pixabay fetch failed, using mock reels fallback:', message);
        setReels(MOCK_REELS);
        setFetchError('Using sample reels — live Pixabay fetch failed.');
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  const visibleReels =
    activeTab === 'following' ? reels.filter((reel) => reel.isFollowing) : reels;

  const safeIndex =
    visibleReels.length > 0 ? currentIndex % visibleReels.length : 0;

  const handlePrev = useCallback((): void => {
    if (visibleReels.length === 0) return;
    setCurrentIndex((prev) => (prev - 1 + visibleReels.length) % visibleReels.length);
    setIsCommentDrawerOpen(false);
  }, [visibleReels.length]);

  const handleNext = useCallback((): void => {
    if (visibleReels.length === 0) return;
    setCurrentIndex((prev) => (prev + 1) % visibleReels.length);
    setIsCommentDrawerOpen(false);
  }, [visibleReels.length]);

  // Keyboard ArrowUp / ArrowDown navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        handlePrev();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        handleNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePrev, handleNext]);

  const handleTabChange = (tab: FeedTab): void => {
    setActiveTab(tab);
    setCurrentIndex(0);
    setIsCommentDrawerOpen(false);
    setDragOffsetY(0);
    setIsDragging(false);
  };

  const setReelLiked = (reelId: string, shouldLike: boolean): void => {
    const alreadyLiked = likedIds.has(reelId);
    if (alreadyLiked === shouldLike) return;

    setLikedIds((prev) => {
      const next = new Set(prev);
      if (shouldLike) {
        next.add(reelId);
      } else {
        next.delete(reelId);
      }
      return next;
    });

    setReels((prev) =>
      prev.map((item) =>
        item.id === reelId
          ? { ...item, likes: Math.max(0, item.likes + (shouldLike ? 1 : -1)) }
          : item,
      ),
    );
  };

  const handleToggleLike = (reelId: string): void => {
    setReelLiked(reelId, !likedIds.has(reelId));
  };

  const handleDoubleTapLike = (reelId: string): void => {
    setReelLiked(reelId, true);
  };

  const handleToggleFollow = (reelId: string): void => {
    setReels((prev) =>
      prev.map((item) =>
        item.id === reelId
          ? { ...item, isFollowing: !item.isFollowing }
          : item,
      ),
    );
  };

  // Pointer Events drag handlers (mouse + touch)
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (visibleReels.length <= 1) return;
    if (event.button !== 0 && event.pointerType === 'mouse') return;

    const target = event.target as HTMLElement;
    if (target.closest('button, aside, a, input, textarea')) return;

    dragStartYRef.current = event.clientY;
    activePointerIdRef.current = event.pointerId;
    setIsDragging(true);
    setDragOffsetY(0);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (
      !isDragging ||
      dragStartYRef.current === null ||
      activePointerIdRef.current !== event.pointerId
    ) {
      return;
    }

    const rawDelta = event.clientY - dragStartYRef.current;
    const isPullingPastStart = safeIndex === 0 && rawDelta > 0;
    const isPullingPastEnd = safeIndex === visibleReels.length - 1 && rawDelta < 0;

    // Gentle rubber-band resistance at edges
    const delta = isPullingPastStart || isPullingPastEnd ? rawDelta * 0.28 : rawDelta;
    setDragOffsetY(delta);
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>): void => {
    if (activePointerIdRef.current !== event.pointerId) return;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const delta = dragOffsetY;
    dragStartYRef.current = null;
    activePointerIdRef.current = null;
    setIsDragging(false);
    setDragOffsetY(0);

    if (delta <= -DRAG_THRESHOLD_PX && safeIndex < visibleReels.length - 1) {
      handleNext();
    } else if (delta >= DRAG_THRESHOLD_PX && safeIndex > 0) {
      handlePrev();
    }
  };

  return (
    <main className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden p-0 md:p-6">
      {/* Subtle ambient light orbs behind the phone frame on desktop */}
      <div className="pointer-events-none fixed -top-24 -left-24 hidden h-80 w-80 rounded-full bg-white/75 blur-3xl md:block dark:bg-white/[0.025]" />
      <div className="pointer-events-none fixed -right-24 -bottom-24 hidden h-96 w-96 rounded-full bg-sky-200/45 blur-3xl md:block dark:bg-zinc-900/40" />

      {/* Full-screen on mobile; strictly locked phone frame on desktop (md+) */}
      <section
        aria-label="Mini Reels phone frame"
        className="liquid-glass relative h-full w-full shrink-0 overflow-hidden rounded-none border-0 p-0 shadow-none md:h-[min(86vh,780px)] md:w-auto md:aspect-[9/16] md:rounded-[2.25rem] md:border md:p-2 md:shadow-2xl"
      >
        {/* Inner viewport clipping the sliding track and stationary overlays */}
        <div className="relative h-full w-full overflow-hidden rounded-none md:rounded-[1.9rem]">
          {/* Top glassmorphic overlay bar: Feed tab pill + Light/Dark theme toggle */}
          <header
            style={{ top: 'calc(env(safe-area-inset-top, 0px) + 0.875rem)' }}
            className="absolute inset-x-3.5 z-30 flex items-center justify-between gap-2"
          >
            {/* "For You" / "Following" glass tab pill */}
            <nav
              aria-label="Feed tabs"
              className="liquid-glass-pill flex items-center p-1 text-xs font-semibold"
            >
              <button
                type="button"
                onClick={() => handleTabChange('forYou')}
                aria-pressed={activeTab === 'forYou'}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 transition-all duration-200 ${
                  activeTab === 'forYou'
                    ? 'bg-white/90 text-slate-900 shadow-sm dark:bg-white/22 dark:text-white'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                For You
              </button>
              <button
                type="button"
                onClick={() => handleTabChange('following')}
                aria-pressed={activeTab === 'following'}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 transition-all duration-200 ${
                  activeTab === 'following'
                    ? 'bg-white/90 text-slate-900 shadow-sm dark:bg-white/22 dark:text-white'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                Following
              </button>
            </nav>

            {/* Light / Dark theme toggle button */}
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDark}
              className="liquid-glass-control flex h-9 w-9 cursor-pointer items-center justify-center text-white active:scale-95"
            >
              {isDark ? (
                <svg
                  className="h-4.5 w-4.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2" />
                  <path d="M12 20v2" />
                  <path d="m4.93 4.93 1.41 1.41" />
                  <path d="m17.66 17.66 1.41 1.41" />
                  <path d="M2 12h2" />
                  <path d="M20 12h2" />
                  <path d="m6.34 17.66-1.41 1.41" />
                  <path d="m19.07 4.93-1.41 1.41" />
                </svg>
              ) : (
                <svg
                  className="h-4.5 w-4.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              )}
            </button>
          </header>

          {/* Subtle fetch error fallback notice */}
          {fetchError && (
            <div
              role="status"
              style={{ top: 'calc(env(safe-area-inset-top, 0px) + 4rem)' }}
              className="liquid-glass-control absolute left-3.5 right-16 z-30 truncate px-3 py-1 text-[11px] font-medium text-white/95"
            >
              {fetchError}
            </div>
          )}

          {/* Stationary Mute/Unmute button & reel counter badge (stay fixed while cards slide) */}
          {visibleReels.length > 0 && (
            <div
              style={{ top: 'calc(env(safe-area-inset-top, 0px) + 4rem)' }}
              className="absolute right-3.5 z-30 flex flex-col items-center gap-2"
            >
              <button
                type="button"
                onClick={() => setIsMuted((prev) => !prev)}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                aria-pressed={!isMuted}
                className="liquid-glass-control flex h-10 w-10 cursor-pointer items-center justify-center text-white active:scale-95"
              >
                {isMuted ? (
                  <svg
                    className="h-4.5 w-4.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                ) : (
                  <svg
                    className="h-4.5 w-4.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                )}
              </button>

              <span
                aria-live="polite"
                className="liquid-glass-control pointer-events-none px-2.5 py-1 text-[11px] font-medium tracking-wide text-white/95"
              >
                {safeIndex + 1}/{visibleReels.length}
              </span>
            </div>
          )}

          {/* Stationary Up / Down navigation buttons (stay fixed while cards slide) */}
          {visibleReels.length > 0 && (
            <div
              style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.5rem)' }}
              className="absolute right-3.5 z-30 flex flex-col items-center gap-2"
            >
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous reel"
                className="liquid-glass-control flex h-10 w-10 cursor-pointer items-center justify-center text-white active:scale-95"
              >
                <svg
                  className="h-4.5 w-4.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m18 15-6-6-6 6" />
                </svg>
              </button>

              <button
                type="button"
                onClick={handleNext}
                aria-label="Next reel"
                className="liquid-glass-control flex h-10 w-10 cursor-pointer items-center justify-center text-white active:scale-95"
              >
                <svg
                  className="h-4.5 w-4.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            </div>
          )}

          {/* Pointer-draggable vertical sliding reel track */}
          {visibleReels.length > 0 ? (
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              className={`absolute inset-0 touch-none ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <div
                style={{
                  transform: `translateY(calc(-${safeIndex * 100}% + ${dragOffsetY}px))`,
                }}
                className={`h-full w-full ${
                  isDragging
                    ? ''
                    : 'transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
                }`}
              >
                {visibleReels.map((reel, idx) => (
                  <div
                    key={reel.id}
                    className="relative h-full w-full shrink-0 overflow-hidden"
                  >
                    <ReelCard
                      reel={reel}
                      isActive={idx === safeIndex}
                      isLiked={likedIds.has(reel.id)}
                      isMuted={isMuted}
                      isCommentDrawerOpen={
                        idx === safeIndex && isCommentDrawerOpen
                      }
                      onToggleLike={() => handleToggleLike(reel.id)}
                      onDoubleTapLike={() => handleDoubleTapLike(reel.id)}
                      onToggleFollow={() => handleToggleFollow(reel.id)}
                      onToggleComments={() =>
                        setIsCommentDrawerOpen((prev) => !prev)
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-none px-6 text-center text-sm text-slate-600 md:rounded-[1.9rem] dark:text-slate-300">
              <p className="font-medium">No followed creators yet.</p>
              <button
                type="button"
                onClick={() => handleTabChange('forYou')}
                className="liquid-glass-control cursor-pointer px-4 py-1.5 text-xs font-semibold text-slate-800 dark:text-white"
              >
                Browse For You
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default App;
