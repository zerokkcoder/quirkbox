import "server-only";

import enMessages from "../../messages/en.json";
import zhHantMessages from "../../messages/zh-Hant.json";
import { isPrefixedLocale } from "@/i18n/routing";
import type { Locale } from "@/config/site";

export type Messages = typeof enMessages;

export function getMessages(locale: Locale): Messages {
  return locale === "zh-Hant" ? zhHantMessages : enMessages;
}

export function assertPrefixedLocale(locale: string) {
  return isPrefixedLocale(locale) ? locale : null;
}
