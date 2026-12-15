import { save } from "@/actions/save.action";

// Breaks a type-aware rule on purpose: nobody awaits the promise.
export const useSave = (): string => {
  save();
  return "saved";
};
