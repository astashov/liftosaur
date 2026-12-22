export type ISetCompletionChange = "completed" | "uncompleted" | "none";

export function SetCompletion_change(prev: boolean | undefined, next: boolean): ISetCompletionChange {
  if (prev == null || prev === next) {
    return "none";
  }
  return next ? "completed" : "uncompleted";
}
