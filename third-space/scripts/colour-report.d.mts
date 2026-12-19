export interface ContrastRow { group: string; label: string; fg: string; bg: string; ratio: number; min: number; ok: boolean }
export function report(): { rows: ContrastRow[]; failures: string[] };
