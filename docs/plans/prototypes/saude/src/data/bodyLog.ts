import { TODAY } from "./healthFixtures";

/** Cardio e medidas da Fatia 2. Regras em docs/plans/2026-12-25-health-slice2-rules.md */
const DAY_MS = 86_400_000;
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export const timeOf = (iso: string) => Date.parse(`${iso}T12:00:00Z`);
export const daysBefore = (days: number) => new Date(timeOf(TODAY) - days * DAY_MS).toISOString().slice(0, 10);

/** "22 dez"; o ano só aparece quando não é o atual */
export function dayText(iso: string) {
  const [year, month, day] = iso.split("-");
  return `${Number(day)} ${MONTHS[Number(month) - 1]}${year === TODAY.slice(0, 4) ? "" : ` ${year}`}`;
}
export const dayOrToday = (iso: string) => (iso === TODAY ? "Hoje" : dayText(iso));

export interface FieldRule {
  label: string;
  unit: string;
  min: number;
  max: number;
  decimals: number;
}

/** Vazio é ausente (undefined), nunca zero; fora da regra é null */
export function parseField(text: string, { min, max, decimals }: FieldRule): number | null | undefined {
  const clean = text.trim();
  if (!clean) return undefined;
  const match = /^\d+(?:[.,](\d+))?$/.exec(clean);
  const value = Number(clean.replace(",", "."));
  return match && (match[1]?.length ?? 0) <= decimals && value >= min && value <= max ? value : null;
}

const number = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export const fieldError = ({ min, max, unit, decimals }: FieldRule) =>
  `Use de ${number(min)} a ${number(max)} ${unit}${decimals ? `, com até ${decimals} ${decimals === 1 ? "casa" : "casas"}` : ", sem casas decimais"}.`;
export const fieldText = (value?: number) => (value === undefined ? "" : String(value).replace(".", ","));

export const CARDIO_KINDS = ["Corrida", "Caminhada", "Bicicleta", "Elíptico", "Escada", "Remo", "Natação", "Pular corda", "Outro"] as const;
export type CardioKind = (typeof CARDIO_KINDS)[number];

export interface CardioLog {
  id: string;
  date: string;
  kind: CardioKind;
  minutes: number;
  km?: number;
  kcal?: number;
}

export const CARDIO_FIELDS = {
  minutes: { label: "Duração", unit: "min", min: 1, max: 600, decimals: 0 },
  km: { label: "Distância", unit: "km", min: 0.01, max: 300, decimals: 2 },
  kcal: { label: "Calorias", unit: "kcal", min: 1, max: 5000, decimals: 0 },
} satisfies Record<string, FieldRule>;

/** Só o que foi informado */
export const cardioText = ({ minutes, km, kcal }: CardioLog) =>
  [`${minutes} min`, km !== undefined && `${number(km)} km`, kcal !== undefined && `${number(kcal)} kcal`].filter(Boolean).join(" · ");

export const SAMPLE_CARDIO: CardioLog[] = [
  { id: "c1", date: "2026-12-23", kind: "Caminhada", minutes: 25, km: 2.4 },
  { id: "c2", date: "2026-12-20", kind: "Corrida", minutes: 32, km: 5.1, kcal: 380 },
  { id: "c3", date: "2026-12-17", kind: "Pular corda", minutes: 12 },
];

export const MEASURES = {
  waist: { label: "Cintura", unit: "cm", min: 40, max: 200, decimals: 1 },
  arm: { label: "Braço", unit: "cm", min: 15, max: 80, decimals: 1 },
  chest: { label: "Peito", unit: "cm", min: 50, max: 200, decimals: 1 },
  thigh: { label: "Coxa", unit: "cm", min: 25, max: 120, decimals: 1 },
} satisfies Record<string, FieldRule>;
export type MeasureKey = keyof typeof MEASURES;
export const MEASURE_KEYS = Object.keys(MEASURES) as MeasureKey[];

/** Um registro por dia; medida que não foi tirada fica ausente */
export type MeasureLog = { date: string } & Partial<Record<MeasureKey, number>>;

export const SAMPLE_MEASURES: MeasureLog[] = [
  { date: "2026-12-22", waist: 82.5, arm: 38.4, chest: 103, thigh: 59.2 },
  { date: "2026-12-15", waist: 82.9 },
  { date: "2026-12-08", waist: 83.4, arm: 38.3, thigh: 59 },
  { date: "2026-11-30", waist: 84, arm: 38.1, chest: 102.5, thigh: 58.8 },
  { date: "2026-11-09", waist: 84.8, arm: 37.9, chest: 102.4 },
  { date: "2026-10-12", waist: 86.1, arm: 37.6, chest: 102.1, thigh: 58.1 },
  { date: "2026-07-13", waist: 89, arm: 37, chest: 101.5, thigh: 57.5 },
  { date: "2026-02-09", waist: 91.4, arm: 36.2, chest: 100.8, thigh: 56.9 },
];

/** A mesma tendência dos gráficos de Evolução, com datas */
export const SAMPLE_TREND: { date: string; kg: number }[] = [
  ["2026-01-10", 86.2], ["2026-03-10", 85.4], ["2026-05-10", 84.9], ["2026-07-10", 84.4], ["2026-08-10", 83.9], ["2026-09-10", 83.2],
  ["2026-10-05", 82.8], ["2026-10-19", 82.35], ["2026-11-03", 81.9], ["2026-11-17", 81.45], ["2026-11-26", 81.02], ["2026-12-01", 80.88],
  ["2026-12-06", 80.74], ["2026-12-11", 80.6], ["2026-12-16", 80.44], ["2026-12-21", 80.22], ["2026-12-25", 80.08],
].map(([date, kg]) => ({ date: String(date), kg: Number(kg) }));

/** Os mais novos primeiro */
export const byNewest = <T extends { date: string }>(logs: T[]) => [...logs].sort((a, b) => b.date.localeCompare(a.date));
