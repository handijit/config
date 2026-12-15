// Breaks two rules on purpose: a pure helper reaches Node and React Native at run time.
import { join } from "node:path";

import { View } from "react-native";

export const path = (): string => join(View, "a");
