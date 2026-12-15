import { LIMITS } from "@/constants/limits.constants";

// noUncheckedIndexedAccess: an index into an array may be undefined.
export const pick = (values: number[], index: number): number =>
  values[index] ?? LIMITS[0];
