import { JSX, useState } from "react";
import {
  IProgramVideo,
  ProgramVideo_playerUrl,
  ProgramVideo_posterPath,
  ProgramVideo_watchUrl,
} from "../../../models/programVideo";
import { IconYoutube } from "../../../components/icons/iconYoutube";
import { Tailwind_colors } from "../../../utils/tailwindConfig";

interface IProgramDetailsVideoProps {
  programId: string;
  video: IProgramVideo;
}

export function ProgramDetailsVideo(props: IProgramDetailsVideoProps): JSX.Element {
  const { programId, video } = props;
  const [isPlaying, setIsPlaying] = useState(false);

  return (
    <div
      className="relative mx-auto mb-4 overflow-hidden rounded-lg sm:float-right sm:ml-6"
      style={{ width: "14rem", aspectRatio: "9 / 16" }}
    >
      {isPlaying ? (
        <iframe
          className="absolute inset-0 w-full h-full border-0"
          src={ProgramVideo_playerUrl(video)}
          title={video.title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <a
          href={ProgramVideo_watchUrl(video)}
          target="_blank"
          aria-label={`Play video: ${video.title}`}
          className="absolute inset-0 block"
          onClick={(e) => {
            e.preventDefault();
            setIsPlaying(true);
          }}
        >
          <img
            src={ProgramVideo_posterPath(programId)}
            alt={video.title}
            width={540}
            height={960}
            className="object-cover w-full h-full"
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <IconYoutube size={64} color={Tailwind_colors().red[600]} secondaryColor={Tailwind_colors().white} />
          </span>
        </a>
      )}
    </div>
  );
}
