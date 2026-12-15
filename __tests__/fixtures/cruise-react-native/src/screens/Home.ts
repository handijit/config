// Breaks a rule on purpose: a screen reaches a service.
import { user } from "@/services/user.service";

export const home = (): string => user();
