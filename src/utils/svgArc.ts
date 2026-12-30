export function SvgArc_fromTop(center: number, radius: number, fraction: number): string {
  if (fraction <= 0) {
    return "";
  }
  const angle = 2 * Math.PI * Math.min(fraction, 0.999);
  const x = center + radius * Math.sin(angle);
  const y = center - radius * Math.cos(angle);
  return `M${center} ${center - radius}A${radius} ${radius} 0 ${fraction > 0.5 ? 1 : 0} 1 ${x.toFixed(3)} ${y.toFixed(3)}`;
}
