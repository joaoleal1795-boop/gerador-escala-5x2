/**
 * Tabela de vigência da Emenda Constitucional 141/2026 (escala 5x2).
 *
 * Fornece a regra trabalhista vigente para uma determinada data, incluindo
 * o teto semanal de minutos, número de folgas semanais de 24h, divisor para
 * cálculo salarial e o intervalo mínimo obrigatório entre jornadas (660 min = 11h).
 *
 * Suporta sobrescrita opcional de convenção coletiva de trabalho.
 */

/** Número de folgas semanais de 24h. */
export type WeeklyDaysOff = 1 | 2;

/** Regra bruta da tabela da EC 141/2026. */
export interface LaborRule {
  effectiveFrom: string; // ISO YYYY-MM-DD (inclusive)
  effectiveTo?: string;  // ISO YYYY-MM-DD (inclusive)
  weeklyCapMinutes: number; // teto semanal da jornada
  weeklyDaysOff: WeeklyDaysOff; // folgas semanais de 24h
  divisor: number; // divisor salarial mensal (220 | 210 | 200)
  minRestBetweenShiftsMinutes: number; // intervalo mínimo entre jornadas (sempre 660)
}

/** Sobrescrita opcional vinda de convenção coletiva. */
export interface LaborRuleOverride {
  weeklyCapMinutes?: number;
  weeklyDaysOff?: WeeklyDaysOff;
  divisor?: number;
  minRestBetweenShiftsMinutes?: number;
}

/** Resultado da resolução da regra para uma data. */
export interface ResolvedLaborRule {
  weeklyCapMinutes: number;
  weeklyDaysOff: number;
  divisor: number;
  minRestBetweenShiftsMinutes: number;
  effectiveFrom: string;
  effectiveTo?: string;
  overrideApplied: boolean;
}

/** Intervalo mínimo entre jornadas: 11 horas = 660 minutos. */
export const MIN_REST_BETWEEN_SHIFTS_MINUTES = 660;

/** Tabela de vigência da EC 141/2026, ordenada por data de início. */
export const LABOR_RULES_TABLE: LaborRule[] = [
  {
    effectiveFrom: '0001-01-01',
    effectiveTo: '2026-12-15',
    weeklyCapMinutes: 2640, // 44h
    weeklyDaysOff: 1,
    divisor: 220,
    minRestBetweenShiftsMinutes: MIN_REST_BETWEEN_SHIFTS_MINUTES,
  },
  {
    effectiveFrom: '2026-12-16',
    effectiveTo: '2027-12-15',
    weeklyCapMinutes: 2520, // 42h
    weeklyDaysOff: 2,
    divisor: 210,
    minRestBetweenShiftsMinutes: MIN_REST_BETWEEN_SHIFTS_MINUTES,
  },
  {
    effectiveFrom: '2027-12-16',
    weeklyCapMinutes: 2400, // 40h
    weeklyDaysOff: 2,
    divisor: 200,
    minRestBetweenShiftsMinutes: MIN_REST_BETWEEN_SHIFTS_MINUTES,
  },
];

/**
 * Normaliza uma data ISO para a chave YYYY-MM-DD (evita problemas de fuso horário).
 */
function dateKey(iso: string): string {
  return iso.slice(0, 10);
}

/**
 * Retorna a regra trabalhista vigente para a data informada.
 *
 * @param dateISO - Data no formato ISO (YYYY-MM-DD ou completo).
 * @param override - Sobrescrita opcional de convenção coletiva.
 * @returns Regra resolvida (eventualmente sobrescrita pela convenção coletiva).
 */
export function getLaborRuleForDate(
  dateISO: string,
  override?: LaborRuleOverride,
): ResolvedLaborRule {
  const key = dateKey(dateISO);

  const rule = LABOR_RULES_TABLE.find((r) => {
    const from = dateKey(r.effectiveFrom);
    const to = r.effectiveTo ? dateKey(r.effectiveTo) : undefined;
    return key >= from && (to === undefined || key <= to);
  });

  if (!rule) {
    throw new Error(`Nenhuma regra da EC 141/2026 encontrada para a data ${dateISO}.`);
  }

  let overrideApplied = false;
  let weeklyCapMinutes = rule.weeklyCapMinutes;
  let weeklyDaysOff = rule.weeklyDaysOff;
  let divisor = rule.divisor;
  let minRestBetweenShiftsMinutes = rule.minRestBetweenShiftsMinutes;

  if (override) {
    overrideApplied = true;
    if (override.weeklyCapMinutes !== undefined) {
      weeklyCapMinutes = override.weeklyCapMinutes;
    }
    if (override.weeklyDaysOff !== undefined) {
      weeklyDaysOff = override.weeklyDaysOff;
    }
    if (override.divisor !== undefined) {
      divisor = override.divisor;
    }
    if (override.minRestBetweenShiftsMinutes !== undefined) {
      minRestBetweenShiftsMinutes = override.minRestBetweenShiftsMinutes;
    }
  }

  return {
    weeklyCapMinutes,
    weeklyDaysOff,
    divisor,
    minRestBetweenShiftsMinutes,
    effectiveFrom: rule.effectiveFrom,
    effectiveTo: rule.effectiveTo,
    overrideApplied,
  };
}
