export const STARTER_MISSION = { key: "founder-plan-v1", title: "План на первую неделю", xp: 100 } as const;

export const SECTORS = {
  commerce: "Торговля",
  media: "Медиа",
  automation: "Автоматизация",
} as const;

export const OBJECTIVES = {
  "first-clients": "Найти первых клиентов",
  "first-offer": "Подготовить первое предложение",
  "first-workflow": "Настроить первый рабочий процесс",
} as const;

export type Sector = keyof typeof SECTORS;
export type Objective = keyof typeof OBJECTIVES;
export type OfficePlayState = {
  company: { name: string; sector: Sector } | null;
  mission: { claimed: boolean; objective: Objective | null; reward: number };
  xp: number;
  leaderboard: { position: number; company: string; xp: number; mine: boolean }[];
};
