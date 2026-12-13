export function LiftoscriptSetWrites_canWrite(
  key: string,
  isCompleted: boolean,
  setNumber: number,
  tappedSetNumber: number
): boolean {
  return !isCompleted || (key === "timers" && setNumber === tappedSetNumber);
}
