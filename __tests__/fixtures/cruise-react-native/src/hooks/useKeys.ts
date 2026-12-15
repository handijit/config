import { storage } from "@/native/storage";

export const useKeys = (): string[] => Object.keys(storage);
