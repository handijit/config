// Breaks a rule on purpose: a provider, which runs in the browser, reaches a service.
import { api } from "@/services/api.service";

const Theme = (): string => api;

export default Theme;
