import type { LiveExercise } from "../views/LiveWorkoutView";
import type { Progression } from "./progression";
import type { DropPlan } from "./setFlow";

/** Exercício da ficha; os três últimos campos são da Fatia 2 e ficam ausentes em toda ficha existente */
export interface PlannedExercise {
  id: string;
  sets: string;
  progression?: Progression;
  drop?: DropPlan;
  /** Mesmo valor em exercícios vizinhos forma um superset */
  group?: string;
}

export type HealthRoute = "resumo" | "treinos" | "live" | "dieta" | "evolucao";
export type MuscleId =
  | "CHEST"
  | "BACK"
  | "SHOULDERS"
  | "BICEPS"
  | "TRICEPS"
  | "QUADS"
  | "HAMSTRINGS"
  | "GLUTES"
  | "CALVES"
  | "CORE";

export type FatigueBand = "fatigued" | "recovering" | "ready";

export interface MuscleInfo {
  id: MuscleId;
  name: string;
  rec: number;
  sets: number;
  windowH: number;
  elapsedH: number;
  last: string;
  exercises: string[];
}

export const INITIAL_MUSCLES: Record<MuscleId, MuscleInfo> = {
  CHEST: {
    id: "CHEST",
    name: "Peito",
    rec: 25,
    sets: 12,
    windowH: 72,
    elapsedH: 18,
    last: "Ontem 18h · Push A",
    exercises: ["Supino Reto Barra (4×8)", "Supino Inclinado Halter (4×10)", "Crucifixo Cabo (4×12)"],
  },
  TRICEPS: {
    id: "TRICEPS",
    name: "Tríceps",
    rec: 38,
    sets: 4,
    windowH: 48,
    elapsedH: 18,
    last: "Ontem 18h · Push A",
    exercises: ["Supino Reto (sec. 0,5×)", "Tríceps Corda (3×12)"],
  },
  SHOULDERS: {
    id: "SHOULDERS",
    name: "Ombros",
    rec: 44,
    sets: 6,
    windowH: 54,
    elapsedH: 18,
    last: "Ontem 18h · Push A",
    exercises: ["Desenvolvimento Halter (3×10)", "Elevação Lateral (3×15)"],
  },
  BACK: {
    id: "BACK",
    name: "Costas",
    rec: 88,
    sets: 10,
    windowH: 66,
    elapsedH: 58,
    last: "23 dez · Pull A",
    exercises: ["Puxada Frontal (4×10)", "Remada Curvada (4×8)", "Face Pull (2×15)"],
  },
  BICEPS: {
    id: "BICEPS",
    name: "Bíceps",
    rec: 92,
    sets: 5,
    windowH: 51,
    elapsedH: 58,
    last: "23 dez · Pull A",
    exercises: ["Rosca Direta Barra W (3×10)", "Rosca Martelo (2×12)"],
  },
  QUADS: {
    id: "QUADS",
    name: "Quadríceps",
    rec: 100,
    sets: 10,
    windowH: 66,
    elapsedH: 96,
    last: "21 dez · Pernas A",
    exercises: ["Agachamento Livre (4×6)", "Leg Press 45° (3×12)", "Cadeira Extensora (3×12)"],
  },
  HAMSTRINGS: {
    id: "HAMSTRINGS",
    name: "Posteriores",
    rec: 100,
    sets: 8,
    windowH: 60,
    elapsedH: 96,
    last: "21 dez · Pernas A",
    exercises: ["Stiff com Barra (4×8)", "Mesa Flexora (4×12)"],
  },
  GLUTES: {
    id: "GLUTES",
    name: "Glúteos",
    rec: 100,
    sets: 6,
    windowH: 54,
    elapsedH: 96,
    last: "21 dez · Pernas A",
    exercises: ["Agachamento Livre (sec. 0,5×)", "Elevação Pélvica (3×10)"],
  },
  CALVES: {
    id: "CALVES",
    name: "Panturrilhas",
    rec: 100,
    sets: 4,
    windowH: 48,
    elapsedH: 96,
    last: "21 dez · Pernas A",
    exercises: ["Panturrilha em Pé (4×15)"],
  },
  CORE: {
    id: "CORE",
    name: "Core",
    rec: 82,
    sets: 4,
    windowH: 48,
    elapsedH: 39,
    last: "23 dez · Pull A",
    exercises: ["Abdominal Infra na Barra (2×15)", "Prancha Isométrica (2×60s)"],
  },
};

export function bandOf(rec: number): FatigueBand {
  if (rec <= 35) return "fatigued";
  if (rec <= 79) return "recovering";
  return "ready";
}

export function bandLabel(band: FatigueBand): string {
  return { fatigued: "Fatigado", recovering: "Em recuperação", ready: "Pronto" }[band];
}

export interface PulseDay {
  key: string;
  dow: WeekDay;
  date: string;
  trained: boolean;
  workout: string | null;
  kcal: number;
  prot: number;
  trend: number;
  logged: boolean;
  today?: boolean;
  water?: number;
  /** null em dia sem treino previsto */
  trainPct?: number | null;
  trainNote?: string;
}

export const PULSE_7D: PulseDay[] = [
  { key: "19", dow: "Sáb", date: "19 dez", trained: false, workout: null, kcal: 2240, prot: 148, trend: 80.32, logged: true },
  { key: "20", dow: "Dom", date: "20 dez", trained: false, workout: null, kcal: 0, prot: 0, trend: 80.28, logged: false },
  { key: "21", dow: "Seg", date: "21 dez", trained: true, workout: "Pernas A", kcal: 2180, prot: 166, trend: 80.22, logged: true },
  { key: "22", dow: "Ter", date: "22 dez", trained: false, workout: null, kcal: 2120, prot: 158, trend: 80.16, logged: true },
  { key: "23", dow: "Qua", date: "23 dez", trained: true, workout: "Pull A", kcal: 2195, prot: 172, trend: 80.06, logged: true },
  { key: "24", dow: "Qui", date: "24 dez", trained: true, workout: "Push A", kcal: 2380, prot: 164, trend: 80.0, logged: true },
  { key: "25", dow: "Sex", date: "25 dez", trained: false, workout: "Pull B (hoje)", kcal: 1538, prot: 123, trend: 80.08, logged: true, today: true },
];

export const WEEK_DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];

export interface Routine {
  id: string;
  name: string;
  mode: "SEQUENTIAL" | "FIXED_DAYS";
  modeLabel: string;
  duration: string;
  slots: { id: string; title: string; last: string; exercises: number; days?: WeekDay[]; next?: boolean }[];
}

/** Exercícios exibidos no carrossel visual ao alternar o slot ativo da ficha */
export const SLOT_EXERCISE_IDS: Record<string, PlannedExercise[]> = {
  "push-a": [
    { id: "supino-reto", sets: "4×8" },
    { id: "triceps-corda", sets: "3×12" },
    { id: "face-pull", sets: "3×15" },
  ],
  "pull-b": [
    { id: "puxada", sets: "4×8–10" },
    { id: "remada-curvada", sets: "3×8" },
    { id: "remada-unilateral", sets: "3×10" },
    { id: "rosca-w", sets: "3×10" },
  ],
  "legs-a": [
    { id: "agachamento", sets: "4×6–8" },
    { id: "stiff", sets: "4×8" },
  ],
  "up-a": [
    { id: "supino-reto", sets: "4×6" },
    { id: "remada-curvada", sets: "4×8" },
    { id: "puxada", sets: "3×10" },
  ],
  "low-a": [
    { id: "agachamento", sets: "4×6" },
    { id: "stiff", sets: "4×8" },
  ],
  "fb-a": [
    { id: "agachamento", sets: "3×8" },
    { id: "supino-reto", sets: "3×8" },
    { id: "puxada", sets: "3×10" },
  ],
};

export const ROUTINES: Routine[] = [
  {
    id: "ppl",
    name: "PPL Hipertrofia (A → B → C)",
    mode: "SEQUENTIAL",
    modeLabel: "Rotação sequencial",
    duration: "52 min",
    slots: [
      { id: "push-a", title: "Push A — Peito, Ombro e Tríceps", last: "Ontem", exercises: 3 },
      { id: "pull-b", title: "Pull B — Costas e Bíceps", last: "Há 5 dias", exercises: 4, next: true },
      { id: "legs-a", title: "Pernas A — Quadríceps e Posterior", last: "Há 4 dias", exercises: 2 },
    ],
  },
  {
    id: "ul",
    name: "Upper / Lower 4×",
    mode: "FIXED_DAYS",
    modeLabel: "Dias fixos",
    duration: "55 min",
    slots: [
      { id: "up-a", days: ["Seg", "Qui"], title: "Upper A — Força", last: "Há 9 dias", exercises: 3 },
      { id: "low-a", days: ["Ter", "Sex"], title: "Lower A — Agachamento", last: "Há 8 dias", exercises: 2 },
    ],
  },
  {
    id: "fb",
    name: "Full Body 3×",
    mode: "FIXED_DAYS",
    modeLabel: "Modelo pronto",
    duration: "45 min",
    slots: [{ id: "fb-a", days: ["Seg", "Qua", "Sex"], title: "Full Body A — Base Composta", last: "Nunca iniciado", exercises: 3 }],
  },
];

export interface SessionRecord {
  id: string;
  date: string;
  name: string;
  dur: string;
  vol: number;
  sets: number;
  prNote: string | null;
  /** Só nas sessões feitas agora, para atualizar a fadiga */
  exercises?: LiveExercise[];
}

export const SESSIONS_HISTORY: SessionRecord[] = [
  { id: "s1", date: "24 dez · 18:10", name: "Push A — Peito, Ombro e Tríceps", dur: "54 min", vol: 9420, sets: 18, prNote: "Supino Reto: 82,5 kg × 8 (1RM 104,5 kg)" },
  { id: "s2", date: "23 dez · 07:20", name: "Pull A — Costas e Bíceps", dur: "49 min", vol: 8180, sets: 15, prNote: null },
  { id: "s3", date: "21 dez · 17:45", name: "Pernas A — Quadríceps e Posterior", dur: "58 min", vol: 12640, sets: 18, prNote: "Agachamento Livre: 110 kg × 6 (1RM 132,0 kg)" },
];

export interface ExerciseItem {
  id: string;
  name: string;
  primary: MuscleId;
  secondary: MuscleId[];
  equip: string;
  pr: string;
  rm1: number;
  cue: string;
  steps: string[];
  /** Início e fim do movimento; exercício criado pela pessoa pode ter só uma foto ou nenhuma */
  frames: string[];
}

const FEDB = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises";
const dbFrames = (slug: string): [string, string] => [`${FEDB}/${slug}/0.jpg`, `${FEDB}/${slug}/1.jpg`];

export const INITIAL_EXERCISES: ExerciseItem[] = [
  {
    id: "puxada",
    name: "Puxada Frontal Aberta",
    primary: "BACK",
    secondary: ["BICEPS"],
    equip: "Cabo",
    pr: "75 kg × 10",
    rm1: 100.0,
    cue: "Peito aberto, puxe os cotovelos para baixo em direção aos bolsos sem jogar o tronco para trás.",
    steps: [
      "Ajuste o apoio de coxas e segure a barra um palmo além da largura dos ombros.",
      "Deprima as escápulas iniciando o movimento pelas costas, não pelos braços.",
      "Puxe até a linha do peito superior, segure 1s e controle o retorno.",
    ],
    frames: dbFrames("Wide-Grip_Lat_Pulldown"),
  },
  {
    id: "remada-curvada",
    name: "Remada Curvada com Barra",
    primary: "BACK",
    secondary: ["BICEPS", "CORE"],
    equip: "Barra",
    pr: "70 kg × 8",
    rm1: 88.7,
    cue: "Tronco a ~45°, coluna neutra, traga a barra até o umbigo segurando 1s na contração.",
    steps: [
      "Incline o quadril para trás mantendo a coluna neutra e joelhos levemente flexionados.",
      "Puxe a barra em direção ao abdômen fechando as escápulas no topo.",
      "Desça controladamente mantendo a tensão no dorsal.",
    ],
    frames: dbFrames("Bent_Over_Barbell_Row"),
  },
  {
    id: "remada-unilateral",
    name: "Remada Unilateral Halter",
    primary: "BACK",
    secondary: ["BICEPS"],
    equip: "Halter",
    pr: "32 kg × 10",
    rm1: 42.7,
    cue: "Apoie joelho e mão no banco; puxe o halter em arco em direção ao quadril.",
    steps: [
      "Apoie joelho e mão do mesmo lado sobre o banco com coluna alinhada.",
      "Traga o halter em arco curto em direção ao quadril, evitando girar o tronco.",
      "Alongue completamente o dorsal na descida antes da próxima repetição.",
    ],
    frames: dbFrames("One-Arm_Dumbbell_Row"),
  },
  {
    id: "barra-fixa",
    name: "Barra Fixa Pronada",
    primary: "BACK",
    secondary: ["BICEPS", "CORE"],
    equip: "Peso corporal",
    pr: "+10 kg × 8",
    rm1: 114.0,
    cue: "Inicie deprimindo as escápulas e suba o peito até encostar na barra.",
    steps: [
      "Segure a barra em pegada pronada com braços totalmente estendidos.",
      "Puxe os cotovelos para baixo elevando o peito em direção à barra.",
      "Desça com controle até a extensão completa sem balançar as pernas.",
    ],
    frames: dbFrames("Pullups"),
  },
  {
    id: "rosca-w",
    name: "Rosca Direta Barra W",
    primary: "BICEPS",
    secondary: [],
    equip: "Barra",
    pr: "34 kg × 10",
    rm1: 45.3,
    cue: "Cotovelos fixos ao lado das costelas, descida controlada em 2 segundos.",
    steps: [
      "Segure a barra W na angulação confortável com punhos neutros.",
      "Flexione os cotovelos sem projetá-los para frente nem balançar o tronco.",
      "Segure 1s no topo e desça em 2 segundos.",
    ],
    frames: dbFrames("EZ-Bar_Curl"),
  },
  {
    id: "face-pull",
    name: "Face Pull na Polia",
    primary: "SHOULDERS",
    secondary: ["BACK"],
    equip: "Cabo",
    pr: "25 kg × 15",
    rm1: 37.5,
    cue: "Puxe a corda na altura da testa rotacionando os punhos para fora no final.",
    steps: [
      "Posicione a polia na altura do rosto e segure a corda com polegares voltados para você.",
      "Puxe abrindo os cotovelos altos e fazendo rotação externa dos ombros no fim.",
      "Retorne lentamente mantendo os ombros longe das orelhas.",
    ],
    frames: dbFrames("Face_Pull"),
  },
  {
    id: "supino-reto",
    name: "Supino Reto com Barra",
    primary: "CHEST",
    secondary: ["SHOULDERS", "TRICEPS"],
    equip: "Barra",
    pr: "82,5 kg × 8",
    rm1: 104.5,
    cue: "Escápulas retraídas no banco, desça a barra tocando a linha dos mamilos com controle.",
    steps: [
      "Retraia as escápulas no banco, firme os pés no chão e alinhe os olhos sob a barra.",
      "Desça a barra em arco suave até tocar levemente o peito inferior.",
      "Empurre mantendo os cotovelos a ~45° em relação ao tronco.",
    ],
    frames: dbFrames("Barbell_Bench_Press_-_Medium_Grip"),
  },
  {
    id: "agachamento",
    name: "Agachamento Livre Barra",
    primary: "QUADS",
    secondary: ["GLUTES", "CORE"],
    equip: "Barra",
    pr: "110 kg × 6",
    rm1: 132.0,
    cue: "Pés na largura dos ombros, joelhos acompanham a ponta dos pés, desça abaixo da paralela.",
    steps: [
      "Apoie a barra sobre o trapézio superior e respire fundo travando o core (bracing).",
      "Desça flexionando quadril e joelhos simultaneamente até quebrar a paralela.",
      "Empurre o chão com o pé inteiro subindo com o tronco estável.",
    ],
    frames: dbFrames("Barbell_Full_Squat"),
  },
  {
    id: "stiff",
    name: "Stiff com Barra (RDL)",
    primary: "HAMSTRINGS",
    secondary: ["GLUTES", "BACK"],
    equip: "Barra",
    pr: "95 kg × 8",
    rm1: 120.3,
    cue: "Empurre o quadril para trás mantendo a barra raspando nas coxas com leve flexão de joelho.",
    steps: [
      "Mantenha joelhos destravados (leve flexão fixa) e barra colada às coxas.",
      "Empurre o quadril para trás até sentir o alongamento máximo dos posteriores.",
      "Contraia glúteos para retornar à postura ereta sem hiperestender a lombar.",
    ],
    frames: dbFrames("Romanian_Deadlift"),
  },
  {
    id: "triceps-corda",
    name: "Tríceps Corda na Polia",
    primary: "TRICEPS",
    secondary: [],
    equip: "Cabo",
    pr: "30 kg × 12",
    rm1: 42.0,
    cue: "Cotovelos colados ao tronco; abra as pontas da corda na extensão total.",
    steps: [
      "Trave os cotovelos ao lado das costelas com leve inclinação do tronco.",
      "Estenda os antebraços afastando as pontas da corda no final do movimento.",
      "Retorne até cerca de 90° de flexão sem mover os ombros.",
    ],
    frames: dbFrames("Triceps_Pushdown_-_Rope_Attachment"),
  },
];

export interface FoodCatalogItem {
  id: string;
  name: string;
  source: "MEUS" | "TACO" | "TBCA" | "OFF_BR";
  fav: boolean;
  recent: boolean;
  unitLabel: string;
  mult: number;
  kcal: number;
  p: number;
  c: number;
  g: number;
  fib: number;
}

export const INITIAL_FOOD_CATALOG: FoodCatalogItem[] = [
  { id: "f-tapioca", name: "Tapioca com queijo coalho", source: "MEUS", fav: true, recent: true, unitLabel: "1 unidade (140 g)", mult: 1.4, kcal: 242, p: 8.4, c: 34.2, g: 7.8, fib: 0.4 },
  { id: "f-frango", name: "Peito de frango grelhado", source: "TACO", fav: true, recent: true, unitLabel: "porção (150 g)", mult: 1.5, kcal: 159, p: 32.0, c: 0.0, g: 2.5, fib: 0 },
  { id: "f-arroz", name: "Arroz branco cozido", source: "TACO", fav: true, recent: true, unitLabel: "4 col. sopa (100 g)", mult: 1.0, kcal: 128, p: 2.5, c: 28.1, g: 0.2, fib: 1.6 },
  { id: "f-feijao", name: "Feijão carioca cozido", source: "TACO", fav: true, recent: true, unitLabel: "1 concha média (120 g)", mult: 1.2, kcal: 76, p: 4.8, c: 13.6, g: 0.5, fib: 8.5 },
  { id: "f-ovo", name: "Ovo de galinha mexido", source: "TACO", fav: true, recent: true, unitLabel: "2 unidades (100 g)", mult: 1.0, kcal: 149, p: 10.8, c: 1.5, g: 11.0, fib: 0 },
  { id: "f-pao", name: "Pão francês", source: "TACO", fav: false, recent: true, unitLabel: "1 unidade (50 g)", mult: 0.5, kcal: 300, p: 8.0, c: 58.6, g: 3.1, fib: 2.3 },
  { id: "f-cuscuz", name: "Cuscuz de milho cozido", source: "TBCA", fav: true, recent: true, unitLabel: "1 fatia média (120 g)", mult: 1.2, kcal: 113, p: 2.2, c: 25.3, g: 0.7, fib: 2.1 },
  { id: "f-banana", name: "Banana prata", source: "TACO", fav: false, recent: true, unitLabel: "1 unidade média (70 g)", mult: 0.7, kcal: 98, p: 1.3, c: 26.0, g: 0.1, fib: 2.0 },
  { id: "f-whey", name: "Whey Protein Concentrado Growth (Baunilha)", source: "OFF_BR", fav: true, recent: true, unitLabel: "1 scoop (30 g)", mult: 0.3, kcal: 400, p: 76.7, c: 10.0, g: 5.0, fib: 0 },
  { id: "f-leite", name: "Leite desnatado Piracanjuba", source: "OFF_BR", fav: false, recent: false, unitLabel: "1 copo (200 ml)", mult: 2.0, kcal: 34, p: 3.2, c: 4.9, g: 0.2, fib: 0 },
  { id: "f-azeite", name: "Azeite de oliva extravirgem", source: "TACO", fav: false, recent: false, unitLabel: "1 col. sopa (10 g)", mult: 0.1, kcal: 884, p: 0, c: 0, g: 100, fib: 0 },
];

export interface MealEntry {
  id: string;
  name: string;
  qty: string;
  kcal: number;
  p: number;
  c: number;
  g: number;
  fib: number;
  src: string;
  /** Porções lançadas; ausente equivale a 1 */
  mult?: number;
  /** Foto da refeição salva */
  photo?: string;
}

export type MealSlotKey = "cafe" | "almoco" | "lanche" | "jantar" | "ceia";
export type DayMeals = Record<MealSlotKey, MealEntry[]>;

/** Refeição sugerida ao adicionar sem escolher uma: a primeira ainda vazia do dia */
export const firstEmptySlot = (meals: DayMeals): MealSlotKey =>
  (["cafe", "almoco", "lanche", "jantar", "ceia"] as const).find((slot) => meals[slot].length === 0) ?? "ceia";

export const INITIAL_MEALS_BY_DAY: Record<string, DayMeals> = {
  "2026-12-25": {
    cafe: [
      { id: "m1", name: "Cuscuz de milho cozido", qty: "120 g (1 fatia)", kcal: 136, p: 2.6, c: 30.4, g: 0.8, fib: 2.5, src: "TBCA" },
      { id: "m2", name: "Ovo de galinha mexido", qty: "2 un. (100 g)", kcal: 149, p: 10.8, c: 1.5, g: 11.0, fib: 0, src: "TACO" },
      { id: "m3", name: "Leite desnatado Piracanjuba", qty: "200 ml", kcal: 68, p: 6.4, c: 9.8, g: 0.4, fib: 0, src: "OFF_BR" },
    ],
    almoco: [
      { id: "m4", name: "Peito de frango grelhado", qty: "180 g", kcal: 286, p: 57.6, c: 0, g: 4.5, fib: 0, src: "TACO" },
      { id: "m5", name: "Arroz branco cozido", qty: "150 g (6 col. sopa)", kcal: 192, p: 3.8, c: 42.2, g: 0.3, fib: 2.4, src: "TACO" },
      { id: "m6", name: "Feijão carioca cozido", qty: "120 g (1 concha)", kcal: 91, p: 5.8, c: 16.3, g: 0.6, fib: 10.2, src: "TACO" },
      { id: "m7", name: "Azeite de oliva extravirgem", qty: "10 g (1 col. sopa)", kcal: 88, p: 0, c: 0, g: 10.0, fib: 0, src: "TACO" },
    ],
    lanche: [
      { id: "m8", name: "Whey Protein Concentrado Growth", qty: "30 g (1 scoop)", kcal: 120, p: 23.0, c: 3.0, g: 1.5, fib: 0, src: "OFF_BR" },
      { id: "m9", name: "Banana prata", qty: "70 g (1 un.)", kcal: 69, p: 0.9, c: 18.2, g: 0.1, fib: 1.4, src: "TACO" },
      { id: "m10", name: "Tapioca com queijo coalho", qty: "140 g (1 un.)", kcal: 339, p: 11.8, c: 47.9, g: 10.9, fib: 0.6, src: "MEUS" },
    ],
    jantar: [],
    ceia: [],
  },
  "2026-12-24": {
    cafe: [
      { id: "y1", name: "Pão francês", qty: "50 g (1 un.)", kcal: 150, p: 4.0, c: 29.3, g: 1.6, fib: 1.2, src: "TACO" },
      { id: "y2", name: "Ovo de galinha mexido", qty: "3 un. (150 g)", kcal: 224, p: 16.2, c: 2.3, g: 16.5, fib: 0, src: "TACO" },
    ],
    almoco: [
      { id: "y3", name: "PF Clássico", qty: "1 refeição", kcal: 610, p: 57.5, c: 58.5, g: 14.7, fib: 12.6, src: "REFEICAO" },
    ],
    lanche: [
      { id: "y4", name: "Shake Pós-Treino", qty: "1 refeição", kcal: 257, p: 30.3, c: 31.0, g: 2.0, fib: 1.4, src: "REFEICAO" },
    ],
    jantar: [
      { id: "y5", name: "Ceia de Natal (lançamento rápido)", qty: "estimativa honesta", kcal: 1139, p: 56.0, c: 128.0, g: 44.0, fib: 7.0, src: "QUICK" },
    ],
    ceia: [],
  },
  "2026-12-23": { cafe: [], almoco: [], lanche: [], jantar: [], ceia: [] },
};

export interface WeightLog {
  id: string;
  date: string;
  label: string;
  raw: number;
  trend: number;
  note: string;
}

export const INITIAL_WEIGHTS: WeightLog[] = [
  { id: "w1", date: "2026-12-25", label: "25 dez (hoje)", raw: 80.8, trend: 80.08, note: "Jantar salgado ontem (+800g balança → +80g tendência)" },
  { id: "w2", date: "2026-12-24", label: "24 dez", raw: 79.8, trend: 80.0, note: "Em jejum" },
  { id: "w3", date: "2026-12-22", label: "22 dez", raw: 79.9, trend: 80.16, note: "Em jejum" },
  { id: "w4", date: "2026-12-20", label: "20 dez", raw: 80.4, trend: 80.28, note: "" },
  { id: "w5", date: "2026-12-18", label: "18 dez", raw: 80.1, trend: 80.36, note: "" },
];

export type EvoPeriod = "14d" | "30d" | "90d" | "6m" | "1a";

export const EVO_SERIES: Record<
  EvoPeriod,
  {
    points: { label: string; trend: number; raw: number; kcal: number | null; prot: number | null; vol: number }[];
  }
> = {
  "14d": {
    points: [
      { label: "12 dez", trend: 80.62, raw: 80.9, kcal: 2190, prot: 162, vol: 8.4 },
      { label: "14 dez", trend: 80.54, raw: 80.3, kcal: 2140, prot: 158, vol: 9.1 },
      { label: "16 dez", trend: 80.44, raw: 80.5, kcal: 2230, prot: 168, vol: 8.8 },
      { label: "18 dez", trend: 80.36, raw: 80.1, kcal: 2110, prot: 164, vol: 10.2 },
      { label: "20 dez", trend: 80.28, raw: 80.4, kcal: null, prot: null, vol: 9.8 },
      { label: "22 dez", trend: 80.16, raw: 79.9, kcal: 2120, prot: 158, vol: 11.0 },
      { label: "24 dez", trend: 80.0, raw: 79.8, kcal: 2380, prot: 164, vol: 11.6 },
      { label: "25 dez", trend: 80.08, raw: 80.8, kcal: 2160, prot: 162, vol: 11.8 },
    ],
  },
  "30d": {
    points: [
      { label: "26 nov", trend: 81.02, raw: 81.3, kcal: 2240, prot: 154, vol: 26.2 },
      { label: "01 dez", trend: 80.88, raw: 80.7, kcal: 2180, prot: 160, vol: 27.5 },
      { label: "06 dez", trend: 80.74, raw: 81.0, kcal: 2210, prot: 162, vol: 28.1 },
      { label: "11 dez", trend: 80.6, raw: 80.4, kcal: 2150, prot: 165, vol: 28.8 },
      { label: "16 dez", trend: 80.44, raw: 80.5, kcal: 2190, prot: 164, vol: 29.4 },
      { label: "21 dez", trend: 80.22, raw: 80.1, kcal: 2160, prot: 168, vol: 30.2 },
      { label: "25 dez", trend: 80.08, raw: 80.8, kcal: 2185, prot: 163, vol: 30.8 },
    ],
  },
  "90d": {
    points: [
      { label: "Out S1", trend: 82.8, raw: 83.1, kcal: 2310, prot: 148, vol: 23.0 },
      { label: "Out S3", trend: 82.35, raw: 82.1, kcal: 2260, prot: 155, vol: 24.5 },
      { label: "Nov S1", trend: 81.9, raw: 82.2, kcal: 2220, prot: 158, vol: 25.8 },
      { label: "Nov S3", trend: 81.45, raw: 81.2, kcal: 2195, prot: 162, vol: 27.0 },
      { label: "Dez S1", trend: 80.95, raw: 81.1, kcal: 2180, prot: 163, vol: 28.2 },
      { label: "Dez S3", trend: 80.42, raw: 80.2, kcal: 2190, prot: 165, vol: 29.8 },
      { label: "Hoje", trend: 80.08, raw: 80.8, kcal: 2175, prot: 164, vol: 30.8 },
    ],
  },
  "6m": {
    points: [
      { label: "Jul", trend: 84.4, raw: 84.6, kcal: 2420, prot: 140, vol: 20.4 },
      { label: "Ago", trend: 83.9, raw: 84.1, kcal: 2380, prot: 145, vol: 22.1 },
      { label: "Set", trend: 83.2, raw: 83.0, kcal: 2320, prot: 150, vol: 23.8 },
      { label: "Out", trend: 82.4, raw: 82.5, kcal: 2270, prot: 155, vol: 25.4 },
      { label: "Nov", trend: 81.45, raw: 81.2, kcal: 2205, prot: 162, vol: 27.8 },
      { label: "Dez", trend: 80.08, raw: 80.8, kcal: 2185, prot: 164, vol: 30.8 },
    ],
  },
  "1a": {
    points: [
      { label: "Jan", trend: 86.2, raw: 86.5, kcal: 2510, prot: 132, vol: 17.5 },
      { label: "Mar", trend: 85.4, raw: 85.1, kcal: 2460, prot: 138, vol: 19.0 },
      { label: "Mai", trend: 84.9, raw: 85.2, kcal: 2440, prot: 142, vol: 20.1 },
      { label: "Jul", trend: 84.4, raw: 84.6, kcal: 2420, prot: 140, vol: 20.4 },
      { label: "Set", trend: 83.2, raw: 83.0, kcal: 2320, prot: 150, vol: 23.8 },
      { label: "Nov", trend: 81.45, raw: 81.2, kcal: 2205, prot: 162, vol: 27.8 },
      { label: "Dez", trend: 80.08, raw: 80.8, kcal: 2185, prot: 164, vol: 30.8 },
    ],
  },
};

export const EXERCISE_PROGRESS = {
  "supino-reto": {
    name: "Supino Reto com Barra",
    best: "82,5 kg × 8",
    rm1: "104,5 kg",
    data: [
      { date: "15 nov", rm1: 96.0 },
      { date: "24 nov", rm1: 98.5 },
      { date: "04 dez", rm1: 100.7 },
      { date: "14 dez", rm1: 101.3 },
      { date: "24 dez", rm1: 104.5 },
    ],
  },
  agachamento: {
    name: "Agachamento Livre Barra",
    best: "110 kg × 6",
    rm1: "132,0 kg",
    data: [
      { date: "12 nov", rm1: 120.0 },
      { date: "22 nov", rm1: 123.5 },
      { date: "02 dez", rm1: 126.0 },
      { date: "11 dez", rm1: 129.0 },
      { date: "21 dez", rm1: 132.0 },
    ],
  },
  puxada: {
    name: "Puxada Frontal Aberta",
    best: "75 kg × 10",
    rm1: "100,0 kg",
    data: [
      { date: "14 nov", rm1: 92.0 },
      { date: "25 nov", rm1: 94.0 },
      { date: "05 dez", rm1: 96.7 },
      { date: "15 dez", rm1: 98.0 },
      { date: "23 dez", rm1: 100.0 },
    ],
  },
  stiff: {
    name: "Stiff com Barra (RDL)",
    best: "95 kg × 8",
    rm1: "120,3 kg",
    data: [
      { date: "13 nov", rm1: 108.0 },
      { date: "23 nov", rm1: 111.5 },
      { date: "03 dez", rm1: 114.0 },
      { date: "12 dez", rm1: 117.5 },
      { date: "21 dez", rm1: 120.3 },
    ],
  },
};

/** Variação percentual do 1RM, sempre calculada sobre a série plotada */
export function progressDelta(data: { rm1: number }[]): string {
  const pct = (data[data.length - 1].rm1 / data[0].rm1 - 1) * 100;
  return `${pct >= 0 ? "+" : ""}${fmt1(pct)}%`;
}

export type SummaryRange = "7d" | "30d" | "90d";
const RANGE_DAYS: Record<SummaryRange, number> = { "7d": 7, "30d": 30, "90d": 90 };

/** Janela exibida no Resumo: curva de peso, ritmo semanal e médias alimentares do período */
export function summaryWindow(range: SummaryRange, latest: WeightLog, pulseDays: PulseDay[], shift = 0) {
  const days = RANGE_DAYS[range];
  // 18 a 25 dez são os 5 últimos pontos da série de 14 dias
  const base = range === "7d" ? EVO_SERIES["14d"].points.slice(-5) : EVO_SERIES[range].points;
  const points = base.map((pt, i) =>
    i === base.length - 1 ? { ...pt, trend: latest.trend, raw: latest.raw } : { ...pt, trend: pt.trend + shift, raw: pt.raw + shift },
  );
  const trendDelta = points[points.length - 1].trend - points[0].trend;

  // Dias sem registro e o dia em andamento não entram na média
  const logged =
    range === "7d"
      ? pulseDays.filter((d) => d.logged && !d.today).map((d) => ({ kcal: d.kcal, prot: d.prot }))
      : base.flatMap((p) => (p.kcal !== null && p.prot !== null ? [{ kcal: p.kcal, prot: p.prot }] : []));
  const avg = (key: "kcal" | "prot") => logged.reduce((a, d) => a + d[key], 0) / Math.max(1, logged.length);

  return {
    range,
    label: `últimos ${days} dias`,
    points,
    trendDelta,
    weeklyRate: trendDelta / (days / 7),
    avgKcal: avg("kcal"),
    avgProt: avg("prot"),
  };
}
export type SummaryWindow = ReturnType<typeof summaryWindow>;

export const TODAY = "2026-12-25";

export interface LoadHistory {
  muscle: MuscleId;
  thumbnail: string;
  name: string;
  perDumbbell?: boolean;
  sessions: { date: string; kg: number; reps: number[] }[];
}

function sampleHistory(name: string, muscle: MuscleId, slug: string, kg: number, increment: number, perDumbbell = false): LoadHistory {
  return {
    name,
    muscle,
    thumbnail: dbFrames(slug)[0],
    perDumbbell,
    sessions: [
      { date: "2026-11-16", kg: kg - 2 * increment, reps: [12, 11, 10] },
      { date: "2026-11-30", kg: kg - increment, reps: [10, 9, 8] },
      { date: "2026-12-08", kg: kg - increment, reps: [12, 12, 11] },
      { date: "2026-12-15", kg, reps: [9, 8, 8] },
      { date: "2026-12-22", kg, reps: [10, 10, 9] },
    ],
  };
}

// Uma carga de trabalho por sessão, sem as séries de aquecimento.
export const LOAD_HISTORY: LoadHistory[] = [
  {
    muscle: "CHEST",
    thumbnail: dbFrames("Incline_Dumbbell_Press")[0],
    name: "Supino inclinado com halteres",
    perDumbbell: true,
    sessions: [
      { date: "2026-10-25", kg: 16, reps: [10, 9, 9, 8] },
      { date: "2026-11-03", kg: 16, reps: [12, 12, 11, 10] },
      { date: "2026-11-11", kg: 18, reps: [10, 10, 9, 8] },
      { date: "2026-11-18", kg: 18, reps: [12, 11, 10, 10] },
      { date: "2026-11-27", kg: 20, reps: [10, 10, 9, 8] },
      { date: "2026-12-02", kg: 20, reps: [12, 11, 10, 10] },
      { date: "2026-12-07", kg: 22, reps: [10, 9, 8, 8] },
      { date: "2026-12-10", kg: 22, reps: [11, 10, 9, 9] },
      { date: "2026-12-13", kg: 22, reps: [12, 11, 10, 10] },
      { date: "2026-12-19", kg: 24, reps: [10, 9, 8, 8] },
      { date: "2026-12-24", kg: 24, reps: [10, 10, 10, 10] },
    ],
  },
  {
    muscle: "CHEST",
    thumbnail: dbFrames("Barbell_Bench_Press_-_Medium_Grip")[0],
    name: EXERCISE_PROGRESS["supino-reto"].name,
    sessions: [
      { date: "2026-11-15", kg: 80, reps: [6, 6, 6] },
      { date: "2026-11-28", kg: 77.5, reps: [8, 8, 7] },
      { date: "2026-12-04", kg: 77.5, reps: [9, 8, 8] },
      { date: "2026-12-14", kg: 80, reps: [8, 8, 7] },
      { date: "2026-12-24", kg: 82.5, reps: [8, 7, 7] },
    ],
  },
  {
    muscle: "QUADS",
    thumbnail: dbFrames("Barbell_Full_Squat")[0],
    name: EXERCISE_PROGRESS.agachamento.name,
    sessions: [
      { date: "2026-11-12", kg: 100, reps: [6, 6, 5] },
      { date: "2026-12-02", kg: 105, reps: [6, 6, 5] },
      { date: "2026-12-11", kg: 107.5, reps: [6, 5, 5] },
      { date: "2026-12-16", kg: 105, reps: [6, 6, 6] },
      { date: "2026-12-21", kg: 110, reps: [6, 5, 5] },
    ],
  },
  {
    muscle: "BACK",
    thumbnail: dbFrames("Wide-Grip_Lat_Pulldown")[0],
    name: EXERCISE_PROGRESS.puxada.name,
    sessions: [
      { date: "2026-11-14", kg: 69, reps: [10, 9, 9] },
      { date: "2026-12-05", kg: 72.5, reps: [10, 9, 8] },
      { date: "2026-12-15", kg: 75, reps: [9, 9, 8] },
      { date: "2026-12-23", kg: 75, reps: [10, 9, 8] },
    ],
  },
  {
    muscle: "HAMSTRINGS",
    thumbnail: dbFrames("Romanian_Deadlift")[0],
    name: EXERCISE_PROGRESS.stiff.name,
    sessions: [
      { date: "2026-11-13", kg: 90, reps: [6, 6, 6] },
      { date: "2026-12-03", kg: 90, reps: [8, 8, 7] },
      { date: "2026-12-12", kg: 92.5, reps: [8, 8, 7] },
      { date: "2026-12-21", kg: 95, reps: [8, 7, 7] },
    ],
  },
  sampleHistory("Remada curvada com barra", "BACK", "Bent_Over_Barbell_Row", 70, 5),
  sampleHistory("Remada unilateral com halter", "BACK", "One-Arm_Dumbbell_Row", 32, 2, true),
  sampleHistory("Rosca direta com barra W", "BICEPS", "EZ-Bar_Curl", 34, 2),
  sampleHistory("Rosca alternada com halteres", "BICEPS", "Dumbbell_Alternate_Bicep_Curl", 14, 2, true),
  sampleHistory("Rosca martelo", "BICEPS", "Hammer_Curls", 16, 2, true),
  sampleHistory("Rosca Scott na máquina", "BICEPS", "Machine_Preacher_Curls", 30, 5),
  sampleHistory("Tríceps corda na polia", "TRICEPS", "Triceps_Pushdown_-_Rope_Attachment", 25, 2.5),
  sampleHistory("Tríceps francês unilateral com halter", "TRICEPS", "Dumbbell_One-Arm_Triceps_Extension", 12, 2, true),
  sampleHistory("Tríceps testa com barra W", "TRICEPS", "Lying_Triceps_Press", 24, 2),
  sampleHistory("Supino reto com halteres", "CHEST", "Dumbbell_Bench_Press", 26, 2, true),
  sampleHistory("Supino inclinado com barra", "CHEST", "Barbell_Incline_Bench_Press_-_Medium_Grip", 65, 5),
  sampleHistory("Crucifixo inclinado com halteres", "CHEST", "Incline_Dumbbell_Flyes", 14, 2, true),
  sampleHistory("Crucifixo na máquina", "CHEST", "Butterfly", 45, 5),
  sampleHistory("Desenvolvimento sentado com halteres", "SHOULDERS", "Dumbbell_Shoulder_Press", 20, 2, true),
  sampleHistory("Elevação lateral com halteres", "SHOULDERS", "Side_Lateral_Raise", 10, 1, true),
  sampleHistory("Face pull na polia", "SHOULDERS", "Face_Pull", 20, 2.5),
  sampleHistory("Puxada com triângulo", "BACK", "Close-Grip_Front_Lat_Pulldown", 65, 5),
  sampleHistory("Remada baixa com triângulo", "BACK", "Seated_Cable_Rows", 60, 5),
  sampleHistory("Levantamento terra", "BACK", "Barbell_Deadlift", 120, 5),
  sampleHistory("Agachamento búlgaro com halteres", "QUADS", "Split_Squat_with_Dumbbells", 18, 2, true),
  sampleHistory("Leg press 45°", "QUADS", "Leg_Press", 180, 10),
  sampleHistory("Cadeira extensora", "QUADS", "Leg_Extensions", 60, 5),
  sampleHistory("Mesa flexora", "HAMSTRINGS", "Lying_Leg_Curls", 45, 5),
  sampleHistory("Elevação pélvica com barra", "GLUTES", "Barbell_Hip_Thrust", 100, 5),
  sampleHistory("Panturrilha em pé na máquina", "CALVES", "Standing_Calf_Raises", 80, 5),
];

export const fmt1 = (n: number) => n.toFixed(1).replace(".", ",");
export const fmt2 = (n: number) => n.toFixed(2).replace(".", ",");
/** "+0,08" / "-0,28" */
export const fmtSigned2 = (n: number) => `${n > 0 ? "+" : ""}${fmt2(n)}`;
/** "Remada Curvada com Barra" -> "Remada Curvada" */
export const shortExerciseName = (name: string) => name.split(" ").slice(0, 2).join(" ");
/** "Pull B — Costas e Bíceps" -> "Pull B" */
export const shortSessionName = (name: string) => name.split(" — ")[0];
export const fmtInt = (n: number) => Math.round(n).toLocaleString("pt-BR");
export const fmtClock = (sec: number) =>
  `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
export const calc1RM = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30));
