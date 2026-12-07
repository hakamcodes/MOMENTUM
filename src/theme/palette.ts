export const light = {
  bg: "#f5f6f1",
  panel: "#ffffff",
  text: "#172b23",
  muted: "#56675d",
  line: "#d6dfd6",
  accent: "#216448",
  soft: "#deeee0",
  danger: "#a33b35",
  amber: "#945b15",
  hero: "#173f32",
  dark: false,
};
export const dark = {
  bg: "#111b17",
  panel: "#1a2922",
  text: "#eef5eb",
  muted: "#abbcb0",
  line: "#35473b",
  accent: "#9bd4ab",
  soft: "#294637",
  danger: "#ffaaa2",
  amber: "#f4c27e",
  hero: "#204735",
  dark: true,
};
export function palette(pref: string, system: string | null | undefined) {
  return (pref === "system" ? system : pref) === "dark" ? dark : light;
}
