import { JSX, useEffect, useRef } from "react";
import Video, { VideoRef } from "react-native-video";
import { IRecapVideoProps } from "./recapVideoProps";

export function RecapVideoPlayer(props: IRecapVideoProps): JSX.Element {
  const ref = useRef<VideoRef>(null);
  useEffect(() => {
    if (props.rewind) {
      ref.current?.seek(0);
    }
  }, [props.rewind]);
  return (
    <Video
      ref={ref}
      source={{ uri: props.uri }}
      paused={props.paused}
      repeat={props.repeat}
      muted={!props.isMusic}
      disableFocus={!props.isMusic}
      playInBackground={false}
      resizeMode="contain"
      hideShutterView={true}
      shutterColor="transparent"
      style={props.style}
    />
  );
}
