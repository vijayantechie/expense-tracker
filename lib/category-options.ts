// Shared by the server (validation) and the client (pickers). No React imports here.

export const ICON_NAMES = [
  "utensils",
  "car",
  "shopping-bag",
  "zap",
  "house",
  "ticket",
  "heart-pulse",
  "book-open",
  "dumbbell",
  "plane",
  "smartphone",
  "paw-print",
  "gift",
  "briefcase",
  "laptop",
  "coins",
  "wallet",
  "circle-plus",
  "circle-ellipsis",
] as const;

export const CATEGORY_COLORS = [
  { name: "Purple", value: "#650086" },
  { name: "Teal", value: "#0f766e" },
  { name: "Orange", value: "#c2410c" },
  { name: "Blue", value: "#0369a1" },
  { name: "Pink", value: "#be185d" },
  { name: "Green", value: "#15803d" },
  { name: "Yellow", value: "#a16207" },
  { name: "Grey", value: "#525252" },
] as const;
