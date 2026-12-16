export const BUSINESS_TYPES = [
  ["fitness", "Фитнес-центр"], ["cafe", "Кафе / ресторан"], ["pub", "Паб"],
  ["dropshipping", "Дропшиппинг"], ["services", "Услуги"], ["other", "Другой бизнес"]
] as const;

export const OFFICE_MISSIONS = [
  { id: "audit", title: "Первый аудит", description: "Выбери, с чего начать оцифровку новой компании.", xp: 40, coins: 80, choices: [
    ["measure", "Провести инвентаризацию процессов и измерить текущие показатели"],
    ["guess", "Сразу автоматизировать всё, не выясняя проблемы"]
  ], correct: "measure", prerequisite: null },
  { id: "team", title: "AI-команда", description: "Определи порядок распределения задач в первом проекте.", xp: 55, coins: 100, choices: [
    ["all", "Раздать одну задачу всем сотрудникам без ответственного"],
    ["delegate", "Директор уточняет цель, назначает ответственного и критерий результата"]
  ], correct: "delegate", prerequisite: "audit" },
  { id: "integration", title: "Первый коннектор", description: "Как безопасно проверить интеграцию с бизнесом?", xp: 75, coins: 150, choices: [
    ["sandbox", "Начать с тестовых данных и минимальных разрешений"],
    ["admin", "Дать агенту полный доступ к боевой системе без проверки"]
  ], correct: "sandbox", prerequisite: "team" },
  { id: "pilot", title: "Пилотный проект", description: "Как решить, готова ли автоматизация к запуску?", xp: 100, coins: 200, choices: [
    ["deploy", "Развернуть сразу без контроля"],
    ["verify", "Сравнить метрики пилота с исходными и согласовать запуск"]
  ], correct: "verify", prerequisite: "integration" }
] as const;

export function levelFor(xp: number) { return Math.floor(Math.max(0, xp) / 250) + 1; }

export function checkMission(id: string, choice: string, completed: string[], hasCompany: boolean) {
  const mission = OFFICE_MISSIONS.find(m => m.id === id);
  if (!mission) return { ok: false as const, reason: "unknown_mission" };
  if (completed.includes(id)) return { ok: true as const, already: true as const, mission };
  if (!hasCompany || (mission.prerequisite && !completed.includes(mission.prerequisite))) {
    return { ok: false as const, reason: "mission_locked" };
  }
  if (choice !== mission.correct) return { ok: false as const, reason: "try_again" };
  return { ok: true as const, already: false as const, mission };
}

export function publicMissions(completed: string[], hasCompany: boolean) {
  return OFFICE_MISSIONS.map(({ correct: _correct, prerequisite, ...m }) => ({
    ...m, done: completed.includes(m.id),
    locked: !hasCompany || Boolean(prerequisite && !completed.includes(prerequisite))
  }));
}
