// Breaks a rule on purpose: a service reaches a provider.
import Theme from "@/providers/Theme";

export type User = string;

export const user = (): User => Theme();
