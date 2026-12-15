// Breaks a rule on purpose: a pure helper reaches React at run time; Next's types are fine.
import { version } from "react";

import type { Metadata } from "next";

import { HOME } from "@/constants/routes.constants";

export const format = (metadata?: Metadata): string =>
  `${HOME}${version}${String(metadata)}`;
