import { describe, expect, it } from "vitest";
import { isInAppBrowser } from "./in-app-browser";

const IOS_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const IOS_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.88 Mobile/15E148 Safari/604.1";
const ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

describe("isInAppBrowser", () => {
  it("is false for ordinary browsers", () => {
    for (const ua of [IOS_SAFARI, IOS_CHROME, ANDROID_CHROME, DESKTOP]) expect(isInAppBrowser(ua)).toBe(false);
    expect(isInAppBrowser(null)).toBe(false);
    expect(isInAppBrowser(undefined)).toBe(false);
    expect(isInAppBrowser("")).toBe(false);
  });

  it("detects Instagram, Facebook, Messenger, TikTok and Telegram webviews", () => {
    const uas = [
      `${IOS_SAFARI} Instagram 330.0.0.0.0 (iPhone14,5)`,
      `${ANDROID_CHROME} Instagram 330.0.0.34.117 Android`,
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/450.0;FBBV/1;FBDV/iPhone14,5]",
      `${ANDROID_CHROME} [FB_IAB/FB4A;FBAV/450.0.0.0.0;]`,
      `${ANDROID_CHROME} [FB_IAB/MESSENGER;FBAV/450.0.0.0.0;]`,
      `${ANDROID_CHROME} musical_ly_33.0.0 BytedanceWebview/d8a21c6`,
      `${IOS_SAFARI} TikTok 33.0.0`,
      `${ANDROID_CHROME} Telegram-Android/10.9.1`,
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Telegram-iOS",
    ];
    for (const ua of uas) expect(isInAppBrowser(ua), ua).toBe(true);
  });

  it("detects generic Android and iOS webviews", () => {
    expect(isInAppBrowser("Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36")).toBe(true);
    expect(isInAppBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148")).toBe(true);
  });
});
