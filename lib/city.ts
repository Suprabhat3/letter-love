// The four signs along the Christmas drive, shared by the editor and the scene.

export interface CitySign {
  field: "signCinema" | "signBakery" | "signBus" | "signBillboard";
  /** Longest text that is still easy to read on a phone. */
  max: number;
  /** Shown when the sender leaves the sign empty. */
  fallback: (to: string) => string;
}

export const CITY_SIGNS: readonly CitySign[] = [
  { field: "signCinema", max: 44, fallback: (to) => (to ? `Tonight only: ${to}` : "Tonight only: you") },
  { field: "signBakery", max: 32, fallback: () => "We kept you the last slice" },
  { field: "signBus", max: 60, fallback: () => "It has never snowed here before" },
  { field: "signBillboard", max: 52, fallback: (to) => (to ? `Merry Christmas, ${to}` : "Merry Christmas") },
];

export function citySigns(content: Record<string, string | undefined>, to: string): string[] {
  return CITY_SIGNS.map(({ field, max, fallback }) => {
    const text = [...(content[field] ?? "").replace(/\s+/g, " ").trim()].slice(0, max).join("").trim();
    return text || fallback(to);
  });
}
