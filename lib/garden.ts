export const seeds = [
  { wish: "Happiness", flower: "Sunflower", petal: "#ffc447", light: "#fff0a2", center: "#7b371a" },
  { wish: "Love", flower: "Rose", petal: "#ef3e70", light: "#ff9c98", center: "#ab124b" },
  { wish: "Peace", flower: "Daisy", petal: "#fffbdf", light: "#ffffff", center: "#ffb139" },
  { wish: "New beginnings", flower: "Tulip", petal: "#ff8462", light: "#ffd6ae", center: "#ef4764" },
  { wish: "Success", flower: "Starflower", petal: "#59cfff", light: "#adfff5", center: "#ffdd65" },
  { wish: "Healing", flower: "Lavender", petal: "#aa83fa", light: "#ead2ff", center: "#7855c1" },
] as const;

export const bedSize = 20;
export type Flower = { slot: number; seed: number; name: string };
export type GardenState = { bed: number; count: number; mine: number | null; flowers: Flower[] };

export function validSeed(seed: unknown): seed is number {
  return typeof seed === "number" && Number.isInteger(seed) && seed >= 0 && seed < seeds.length;
}

export function visitorName(input: unknown) {
  if (typeof input !== "string") return null;
  const name = input.trim().normalize("NFC");
  if (!name) return "";
  return name.length <= 24 && /^[\p{L}][\p{L}\p{M} '’-]*$/u.test(name) ? name : null;
}
