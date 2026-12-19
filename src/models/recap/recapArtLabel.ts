export interface IRecapArtLabel {
  text: string;
  box: [number, number, number, number];
  size: number;
  aspect: number;
}

export interface IRecapArtLabelRect {
  left: number;
  top: number;
  width: number;
  height: number;
  fontSize: number;
}

export function RecapArtLabel_rect(
  container: { width: number; height: number },
  label: IRecapArtLabel
): IRecapArtLabelRect {
  const imageWidth = Math.min(container.width, container.height * label.aspect);
  const imageHeight = imageWidth / label.aspect;
  const x = (container.width - imageWidth) / 2;
  const y = (container.height - imageHeight) / 2;
  const [x0, y0, x1, y1] = label.box;
  return {
    left: x + x0 * imageWidth,
    top: y + y0 * imageHeight,
    width: (x1 - x0) * imageWidth,
    height: (y1 - y0) * imageHeight,
    fontSize: label.size * imageWidth,
  };
}
