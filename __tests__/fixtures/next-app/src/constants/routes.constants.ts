// Breaks a rule on purpose: a constant reaches the store.
import { session } from "@/store/session";

export const HOME = `/${session}`;
