// Resolves the platform file, as Metro does; React Native as a type only is pure.
import type { View } from "react-native";

import { GAP } from "../constants/spacing";

export const gap = (view: typeof View): string => `${view}:${GAP}`;
