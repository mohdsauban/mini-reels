/**
 * Core domain types for Mini Reels.
 */

// Feed tab union for the top pill switcher ("For You" / "Following")
export type FeedTab = 'forYou' | 'following';

// Single vertical reel item contract
export interface Reel {
  id: string;
  videoUrl: string;
  creatorHandle: string;
  caption: string;
  likes: number;
  commentsCount: number;
  isFollowing: boolean;
}

/**
 * Pixabay Video API response types
 */
export interface PixabayVideoFile {
  url: string;
  width: number;
  height: number;
  size: number;
  thumbnail: string;
}

export interface PixabayVideoHit {
  id: number;
  pageURL: string;
  tags: string;
  duration: number;
  likes: number;
  comments: number;
  user: string;
  videos: {
    large?: PixabayVideoFile;
    medium?: PixabayVideoFile;
    small?: PixabayVideoFile;
    tiny?: PixabayVideoFile;
  };
}

export interface PixabayVideoResponse {
  total: number;
  totalHits: number;
  hits: PixabayVideoHit[];
}
