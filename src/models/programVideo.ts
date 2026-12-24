import type { IJsonLdVideoObject } from "../components/page";

export interface IProgramVideo {
  youtubeId: string;
  title: string;
  uploadDate: string;
  duration: string;
}

const host = "https://www.liftosaur.com";

export function ProgramVideo_fromFrontmatter(frontmatter: Record<string, unknown>): IProgramVideo | undefined {
  const { videoId, videoTitle, videoDate, videoDuration } = frontmatter;
  if (!videoId || !videoTitle || !videoDate || !videoDuration) {
    return undefined;
  }
  return {
    youtubeId: String(videoId),
    title: String(videoTitle),
    uploadDate: String(videoDate),
    duration: String(videoDuration),
  };
}

export function ProgramVideo_posterPath(programId: string): string {
  return `/images/programvideos/${programId}.jpg`;
}

export function ProgramVideo_watchUrl(video: IProgramVideo): string {
  return `https://www.youtube.com/watch?v=${video.youtubeId}`;
}

export function ProgramVideo_playerUrl(video: IProgramVideo): string {
  return `https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&playsinline=1&rel=0`;
}

export function ProgramVideo_jsonLd(programId: string, video: IProgramVideo, description: string): IJsonLdVideoObject {
  return {
    type: "VideoObject",
    name: video.title,
    description,
    thumbnailUrl: `${host}${ProgramVideo_posterPath(programId)}`,
    uploadDate: video.uploadDate,
    duration: video.duration,
    embedUrl: `https://www.youtube.com/embed/${video.youtubeId}`,
  };
}
