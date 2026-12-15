// Breaks two rules on purpose: a capability library outside src/native, a deep react-native import.
import { Platform } from "react-native/Libraries/Utilities/Platform";
import { createMMKV } from "react-native-mmkv";

const Avatar = (): string => `${Platform.OS}:${String(createMMKV())}`;

export default Avatar;
