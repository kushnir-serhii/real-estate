/**
 * Google refuses OAuth inside embedded browsers (`disallowed_useragent`): the webviews of Instagram, Facebook,
 * Messenger, TikTok, Telegram and the like. `/sign-in` detects them from the User-Agent and offers «open in your
 * browser» instead of a button that would fail. A heuristic, not a guarantee: Telegram's own webview often sends a
 * plain browser UA and can't be told apart, and a visitor in it who signs in anyway just sees Google's error.
 * Pure and client-safe.
 */
const APP_MARKERS =
  /\b(Instagram|FBAN|FBAV|FB_IAB|FBIOS|FB4A|Messenger|TikTok|musical_ly|Bytedance|BytedanceWebview|Telegram|Snapchat|Line\/|LinkedInApp|Pinterest|Viber|MicroMessenger|Twitter|TwitterAndroid)\b/i;
/** Android system WebView: `; wv)` in the platform part. */
const ANDROID_WEBVIEW = /;\s*wv\)/i;
const IOS = /\b(iPhone|iPad|iPod)\b/;

export const isInAppBrowser = (userAgent: string | null | undefined): boolean => {
  if (!userAgent) return false;
  if (APP_MARKERS.test(userAgent) || ANDROID_WEBVIEW.test(userAgent)) return true;
  // An iOS WebView is WebKit without the `Safari/` token every real iOS browser (Safari, Chrome, Firefox) sends.
  return IOS.test(userAgent) && /AppleWebKit/.test(userAgent) && !/Safari\//.test(userAgent);
};
