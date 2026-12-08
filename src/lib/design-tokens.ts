/**
 * The colour tokens from src/app/globals.css, for code that draws on a canvas (the multiverse map,
 * the timeline) and cannot read CSS variables. Keep in step with :root in globals.css; the
 * "design tokens" unit test fails if they drift apart.
 */
export const TOKENS = {
  bg: "#090a0f",
  bgRaised: "#10121a",
  surface: "#171923",
  surfaceHover: "#202431",
  text: "#f4f2f0",
  textMuted: "#a4a8b5",
  textDim: "#7e8495",
  line: "#292d3a",
  lineStrong: "#3b4052",
  accent: "#e54855",
  accentStrong: "#f0606c",
  gold: "#f0b44d",
} as const;

/** CSS custom property behind each token, for the drift test. */
export const TOKEN_VARS: Record<keyof typeof TOKENS, string> = {
  bg: "--bg",
  bgRaised: "--bg-raised",
  surface: "--surface",
  surfaceHover: "--surface-hover",
  text: "--text",
  textMuted: "--text-muted",
  textDim: "--text-dim",
  line: "--line",
  lineStrong: "--line-strong",
  accent: "--accent",
  accentStrong: "--accent-strong",
  gold: "--gold",
};
