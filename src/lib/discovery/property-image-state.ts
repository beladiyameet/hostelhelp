export type PropertyImageLoadStatus =
  | "pending"
  | "slow"
  | "loaded"
  | "failed";

export interface PropertyImageLoadState {
  source: string;
  status: PropertyImageLoadStatus;
}

export type PropertyImageLoadEvent = {
  source: string;
  type: "slow" | "loaded" | "failed";
};

export function createPropertyImageLoadState(
  source: string
): PropertyImageLoadState;
export function createPropertyImageLoadState(
  source: string | null | undefined
): PropertyImageLoadState | { source: null; status: "missing" };
export function createPropertyImageLoadState(
  source: string | null | undefined
): PropertyImageLoadState | { source: null; status: "missing" } {
  return source
    ? { source, status: "pending" }
    : { source: null, status: "missing" };
}

export function reducePropertyImageLoadState(
  state: PropertyImageLoadState,
  event: PropertyImageLoadEvent
): PropertyImageLoadState {
  if (event.source !== state.source) return state;

  switch (event.type) {
    case "slow":
      return state.status === "pending"
        ? { ...state, status: "slow" }
        : state;
    case "loaded":
      return { ...state, status: "loaded" };
    case "failed":
      return state.status === "loaded"
        ? state
        : { ...state, status: "failed" };
  }
}
