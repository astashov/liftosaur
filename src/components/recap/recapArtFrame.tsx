import { JSX, ReactNode, useState } from "react";
import { View } from "react-native";
import { RecapArtFit_box, RecapArtFit_contentBottom, RecapArtFit_rect } from "../../models/recap/recapArtFit";

interface IRecapArtFrameProps {
  art: string;
  children: ReactNode;
  onContentBottom?: (y: number) => void;
}

export function RecapArtFrame(props: IRecapArtFrameProps): JSX.Element {
  const [size, setSize] = useState<{ width: number; height: number } | undefined>(undefined);
  const rect = size != null ? RecapArtFit_rect(size, RecapArtFit_box(props.art)) : undefined;
  return (
    <View
      className="flex-1 w-full overflow-hidden"
      onLayout={(e) => {
        const next = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height };
        setSize(next);
        props.onContentBottom?.(RecapArtFit_contentBottom(next, RecapArtFit_box(props.art)));
      }}
    >
      {rect != null && <View style={{ position: "absolute", ...rect }}>{props.children}</View>}
    </View>
  );
}
