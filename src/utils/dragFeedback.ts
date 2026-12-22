export function DragFeedback_targetKey(target: unknown): string | undefined {
  return target === undefined ? undefined : JSON.stringify(target);
}

export function DragFeedback_isNewSlot(previousKey: string | undefined, nextKey: string | undefined): boolean {
  return nextKey !== undefined && nextKey !== previousKey;
}
