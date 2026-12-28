/** Trimmed string form field, empty string when missing. */
export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
