import { IRecapMotion } from "./recapMotion";

export interface IRecapConfettiPiece {
  dx: number;
  dy: number;
  rotate: number;
  delayMs: number;
  color: string;
}

const COLORS = ["#8356F6", "#FB923C", "#FFF8EC", "#A48BFA", "#FFFFFF", "#FF543E"];
const PIECES = 60;

function random(seed: number): () => number {
  const modulus = 2147483647;
  let s = (Math.abs(Math.round(seed)) % (modulus - 1)) + 1;
  return () => {
    s = (s * 16807) % modulus;
    return (s - 1) / (modulus - 1);
  };
}

export function RecapEgg_confetti(seed: number): IRecapConfettiPiece[] {
  const next = random(seed);
  return Array.from({ length: PIECES }, (_, i) => {
    const angle = next() * Math.PI * 2;
    const speed = 140 + next() * 260;
    return {
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed + 200,
      rotate: next() * 720,
      delayMs: next() * 150,
      color: COLORS[i % COLORS.length],
    };
  });
}

export type IRecapEggState = "closed" | "opening" | "open";

export function RecapEgg_initial(motion: IRecapMotion): IRecapEggState {
  return motion === "final" ? "open" : "closed";
}

export function RecapEgg_onMotion(motion: IRecapMotion, egg: IRecapEggState): IRecapEggState {
  if (motion === "rest") {
    return "closed";
  }
  return motion === "final" ? "open" : egg;
}

export function RecapEgg_cardMotion(motion: IRecapMotion, egg: IRecapEggState): IRecapMotion {
  if (motion !== "play") {
    return motion;
  }
  return egg === "open" ? "play" : "rest";
}
