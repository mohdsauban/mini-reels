import type { PixabayVideoResponse, Reel } from '../types/reel';

/**
 * Hardcoded mock reels using public HTTPS .mp4 sample streams.
 * Used as fallback if the Pixabay API key is missing or a fetch fails.
 */
export const MOCK_REELS: Reel[] = [
  {
    id: 'reel-1',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    creatorHandle: '@solstice.studio',
    caption: 'Golden hour reflections through frosted glass. ✨ #minimal #design',
    likes: 1240,
    commentsCount: 48,
    isFollowing: false,
  },
  {
    id: 'reel-2',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    creatorHandle: '@nordic.frames',
    caption: 'Weekend escape above the fog line. Slow mornings hit different.',
    likes: 3820,
    commentsCount: 112,
    isFollowing: true,
  },
  {
    id: 'reel-3',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
    creatorHandle: '@kinetic.lab',
    caption: 'Testing motion transitions and tactile micro-interactions. 🎬',
    likes: 890,
    commentsCount: 27,
    isFollowing: false,
  },
  {
    id: 'reel-4',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
    creatorHandle: '@veloce.daily',
    caption: 'Late night coastal drive with clean synth ambience.',
    likes: 5140,
    commentsCount: 204,
    isFollowing: true,
  },
];

/**
 * Fetch live videos from the Pixabay Video API and map them to Reel[].
 * Throws when the API key is missing or the network request fails so the
 * caller can gracefully fall back to MOCK_REELS and show a subtle notice.
 */
export async function fetchPixabayReels(
  query = 'vertical aesthetic',
  perPage = 6,
): Promise<Reel[]> {
  const apiKey = import.meta.env.VITE_PIXABAY_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('Missing VITE_PIXABAY_API_KEY environment variable.');
  }

  const params = new URLSearchParams({
    key: apiKey,
    q: query,
    video_type: 'film',
    per_page: String(perPage),
  });

  const response = await fetch(`https://pixabay.com/api/videos/?${params.toString()}`);

  if (!response.ok) {
    throw new Error(`Pixabay API error: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as PixabayVideoResponse;

  const reels = data.hits
    .map((hit): Reel | null => {
      const videoUrl = hit.videos.medium?.url || hit.videos.small?.url;
      if (!videoUrl) return null;

      return {
        id: String(hit.id),
        videoUrl,
        creatorHandle: `@${hit.user.toLowerCase().replace(/\s+/g, '.')}`,
        caption: hit.tags || `Clip by ${hit.user}`,
        likes: hit.likes,
        commentsCount: hit.comments,
        isFollowing: false,
      };
    })
    .filter((item): item is Reel => item !== null);

  if (reels.length === 0) {
    throw new Error('Pixabay returned no playable videos for this query.');
  }

  return reels;
}
