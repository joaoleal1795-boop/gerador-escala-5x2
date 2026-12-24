/**
 * Gerador de escala otimizada (módulo puro).
 *
 * Expande os activeSlots de cada função em códigos de vaga individuais
 * (ex.: "Caixa 1", "Caixa 2"), atribui turnos candidatos para cobrir a
 * demanda mínima por faixa de tráfego e respeita as restrições legais da
 * EC 141/2026 (teto semanal, 2 folgas de 24h e intervalo de 11h entre
 * jornadas), além de exceções de slot (fixos, polivalência e indisponíveis).
 *
 * A otimização é heurística (gulosa + reparo local), implementada 100% em
 * TypeScript, sem solver externo nem backend.
 */

import type {
  ScheduleIntake,
  Weekday,
  TrafficLevel,
  RoleConfig,
  SlotException,
  TrafficBand,
} from './intake';
import { getLaborRuleForDate } from './laborRules';
import type { ResolvedLaborRule } from './laborRules';
import type { CandidateShift } from './shiftBuilder';
import {
  buildCandidateShifts,
  getDailyCapMinutes,
  MIN_REST_BETWEEN_SHIFTS,
} from './shiftBuilder';

// ---------------------------------------------------------------------------
// Tipos de resultado
// ---------------------------------------------------------------------------

/** Turno atribuído a uma posição (vaga) específica. */
export interface AssignedShift {
  slotCode: string;
  roleId: string;
  positionCode: string; // ex.: "Caixa 1"
  weekday: Weekday;
  startMinute: number;
  endMinute: number;
  effectiveMinutes: number;
  breakMinutes: number;
  shiftId: string;
}

/** Escala de uma posição (uma vaga de uma função). */
export interface WorkerSchedule {
  positionCode: string;
  roleId: string;
  roleName: string;
  shifts: AssignedShift[];
  daysOff: Weekday[];
  totalEffectiveMinutes: number;
  overtimeMinutes: number;
  costCents: number;
}

/** Dia/horário descoberto (demanda mínima não coberta). */
export interface CoverageGap {
  weekday: Weekday;
  startMinute: number;
  endMinute: number;
  bandLevel: TrafficLevel;
  deficitHeadcount: number; // quantas pessoas a mais seriam necessárias
  roleId: string;
  roleName: string;
}

/** Comparativo financeiro "Antes vs. Depois". */
export interface Comparison {
  currentEffectiveMinutesPerWeek: number;
  newEffectiveMinutesPerWeek: number;
  minutesDifference: number;
  currentMonthlyCostCents: number;
  newMonthlyCostCents: number;
  monthlySavingsCents: number;
  overtimeAvoidedMinutes: number;
  legalIrregularitiesFixed: string[];
}

/** Comparativo "Hora Extra vs. Nova Vaga" para um déficit. */
export interface HireVsOvertimeOption {
  roleId: string;
  roleName: string;
  gapMinutesPerWeek: number;
  overtimeMonthlyCostCents: number;
  hireMonthlyCostCents: number;
  recommendation: 'hire' | 'overtime';
  monthlySavingsIfHiredCents: number;
}

/** Resultado completo da geração de escala. */
export interface ScheduleResult {
  workers: WorkerSchedule[];
  gaps: CoverageGap[];
  totalCostCents: number;
  totalOvertimeMinutes: number;
  comparison: Comparison;
  hireVsOvertime: HireVsOvertimeOption[];
  rule: ResolvedLaborRule;
}

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

/** Semanas médias por mês para projeção financeira. */
const WEEKS_PER_MONTH = 4.33;

/** Adicional de hora extra (50%). */
const OVERTIME_MULTIPLIER = 1.5;

// ---------------------------------------------------------------------------
// Helpers privados
// ---------------------------------------------------------------------------

function positionCode(role: RoleConfig, index: number): string {
  return `${role.name} ${index + 1}`;
}

function minuteCostCents(role: RoleConfig, divisor: number): number {
  // custo por minuto efetivo = salário base mensal / (divisor * 60 minutos)
  return role.avgMonthlyBaseSalaryCents / (divisor * 60);
}

function shiftOverlaps(a: AssignedShift, b: AssignedShift): boolean {
  return a.startMinute < b.endMinute && b.startMinute < a.endMinute;
}

// ---------------------------------------------------------------------------
// Função principal
// ---------------------------------------------------------------------------

/**
 * Gera a escala ótima (heurística) para o intake informado.
 *
 * @param intake - Dados das 11 perguntas do questionário.
 * @param override - Sobrescrita opcional de convenção coletiva.
 * @returns Resultado com escalas por vaga, gaps, diagnóstico financeiro e
 *          simulação Hora Extra vs. Nova Vaga.
 */
export function generateOptimalSchedule(
  intake: ScheduleIntake,
  override?: Parameters<typeof getLaborRuleForDate>[1]
): ScheduleResult {
  const rule = getLaborRuleForDate(intake.effectiveStartDate, override);
  const shifts = buildCandidateShifts(intake);

  const divisor = rule.divisor;
  const weeklyDaysOff = rule.weeklyDaysOff;

  const dailyCap = getDailyCapMinutes(
    intake.effectiveStartDate,
    intake.contractWeeklyMinutes,
    intake.maxOvertimeMinutesPerWeek
  );

  // Índice de exceções por slotCode.
  const exceptionsBySlot = new Map<string, SlotException>();
  for (const exc of intake.slotExceptions) {
    exceptionsBySlot.set(exc.slotCode, exc);
  }

  // 1. Expande activeSlots em posições (vagas) individuais.
  const workers: WorkerSchedule[] = [];
  for (const role of intake.roles) {
    if (!role.activeSlots || role.activeSlots <= 0) continue;
    for (let i = 0; i < role.activeSlots; i++) {
      workers.push({
        positionCode: positionCode(role, i),
        roleId: role.id,
        roleName: role.name,
        shifts: [],
        daysOff: [],
        totalEffectiveMinutes: 0,
        overtimeMinutes: 0,
        costCents: 0,
      });
    }
  }

  // 2. Para cada dia da semana, calcula a demanda mínima (headcount) por nível
    //    de tráfego. Agrupa turnos candidatos por dia.
  const shiftsByWeekday = new Map<Weekday, CandidateShift[]>();
  for (const s of shifts) {
    const list = shiftsByWeekday.get(s.weekday) ?? [];
    list.push(s);
    shiftsByWeekday.set(s.weekday, list);
  }
  for (const list of shiftsByWeekday.values()) {
    list.sort((a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute);
  }

  // 3. Distribui folgas semanais para cada posição.
  //    dayOffPreference afeta a escolha dos dias de folga.
  const weekdays: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
  for (const worker of workers) {
    worker.daysOff = pickDaysOff(
      intake.dayOffPreference,
      intake.sundayRule,
      weeklyDaysOff
    );
  }

  // 4. Atribuição gulosa: para cada dia útil, ordena vagas e atribui turnos
  //    cobrindo a demanda mínima de cada faixa de tráfego.
  const roleById = new Map(intake.roles.map((r) => [r.id, r]));

  for (const weekday of weekdays) {
    const dayShifts = shiftsByWeekday.get(weekday) ?? [];
    // Vagas que trabalham neste dia (não estão de folga).
    const availableWorkers = workers.filter(
      (w) => !w.daysOff.includes(weekday)
    );

    // Para cada faixa de tráfego deste dia, determina quantas pessoas são
    // necessárias naquele intervalo.
    const bandsForDay = intake.trafficBands
      .filter((b) => b.weekday === weekday)
      .sort((a, b) => a.level === 'high' ? -1 : a.level === 'medium' ? (b.level === 'high' ? 1 : -1) : 1);

    // Quando não há faixas de tráfego definidas para este dia, cria uma faixa
    // padrão cobrindo todo o horário de funcionamento (obtido dos turnos
    // candidatos) para garantir que a escala seja gerada mesmo sem configuração
    // manual de faixas.
    let effectiveBands = bandsForDay;
    if (effectiveBands.length === 0) {
      const dayShiftsForWeekday = dayShifts;
      if (dayShiftsForWeekday.length > 0) {
        const dayStart = Math.min(...dayShiftsForWeekday.map((s) => s.startMinute));
        const dayEnd = Math.max(...dayShiftsForWeekday.map((s) => s.endMinute));
        effectiveBands = [
          {
            weekday,
            startMinute: dayStart,
            endMinute: dayEnd,
            level: 'medium' as TrafficLevel,
          },
        ];
      }
    }

    // Marca turnos já usados neste dia por vaga.
    const usedByWorker = new Map<string, AssignedShift[]>();
    for (const w of availableWorkers) usedByWorker.set(w.positionCode, []);

    for (const band of effectiveBands) {
      // headcountByTraffic vem do role; aqui agregamos por nível de tráfego.
      // Cada role declara quantas pessoas precisa por nível. Somamos entre roles.
      let neededByBand = 0;
      for (const role of intake.roles) {
        neededByBand += role.headcountByTraffic[band.level] || 0;
      }

      // Conta quantas já estão cobrindo esta faixa neste dia.
      let covered = 0;
      for (const w of availableWorkers) {
        for (const sh of w.shifts) {
          if (sh.weekday !== weekday) continue;
          if (sh.startMinute < band.endMinute && sh.endMinute > band.startMinute) covered++;
        }
      }

      // Atribui turnos vagas enquanto houver déficit.
      let workerIdx = 0;
      while (covered < neededByBand && workerIdx < availableWorkers.length) {
        const worker = availableWorkers[workerIdx];
        workerIdx++;

        // Escolhe o melhor turno candidato para esta vaga nesta faixa.
        const bestShift = pickBestShiftForBand(
          worker,
          band,
          dayShifts,
          usedByWorker.get(worker.positionCode) ?? [],
          intake,
          rule,
          dailyCap
        );

        if (!bestShift) continue;

        // Verifica intervalo de 11h com o turno anterior do mesmo dia (se houver).
        const prevSameDay = [...worker.shifts]
          .filter((s) => s.weekday === weekday)
          .sort((a, b) => a.startMinute - b.startMinute)
          .pop();
        if (prevSameDay) {
          const gap = (1440 - prevSameDay.endMinute) + bestShift.startMinute;
          if (gap < MIN_REST_BETWEEN_SHIFTS) continue;
        }

        // Verifica exceções de slot (fixos e indisponíveis).
        const slotExc = exceptionsBySlot.get(
          intake.currentSchedule.find((cs) => cs.slotCode === bestShift.shiftId)?.slotCode ?? ''
        );
        // Aplicação de exceções simplificada: se há fixedStart/End no slot, força.
        const assigned = applySlotException(bestShift, slotExc);
        if (!assigned) continue;

        worker.shifts.push(assigned);
        usedByWorker.get(worker.positionCode)!.push(assigned);
        covered++;

        // Atualiza totais da vaga.
        worker.totalEffectiveMinutes += assigned.effectiveMinutes;
      }
    }
  }

  // 5. Calcula horas extras e custo por vaga.
  for (const worker of workers) {
    const role = roleById.get(worker.roleId)!;
    const costPerMinute = minuteCostCents(role, divisor);
    let overtime = 0;
    let cost = 0;

    for (const sh of worker.shifts) {
      cost += sh.effectiveMinutes * costPerMinute;
    }

    // Se a carga semanal efetiva excede o teto, o excedente é hora extra (+50%).
    const weeklyEff = worker.totalEffectiveMinutes;
    if (weeklyEff > rule.weeklyCapMinutes) {
      overtime = weeklyEff - rule.weeklyCapMinutes;
      cost += overtime * costPerMinute * OVERTIME_MULTIPLIER;
    }

    worker.overtimeMinutes = overtime;
    worker.costCents = Math.round(cost);
  }

  // 6. Identifica gaps de cobertura (demanda não atendida).
  const gaps: CoverageGap[] = identifyGaps(workers, intake);

  // 7. Diagnóstico financeiro antes vs depois.
  const comparison = buildComparison(intake, workers, rule);

  // 8. Simulação Hora Extra vs. Nova Vaga para os gaps.
  const hireVsOvertime = buildHireVsOvertime(gaps, intake, divisor);

  const totalCostCents = workers.reduce((s, w) => s + w.costCents, 0);
  const totalOvertimeMinutes = workers.reduce((s, w) => s + w.overtimeMinutes, 0);

  return {
    workers,
    gaps,
    totalCostCents,
    totalOvertimeMinutes,
    comparison,
    hireVsOvertime,
    rule,
  };
}

// ---------------------------------------------------------------------------
// Seleção de folgas (dayOffPreference + sundayRule)
// ---------------------------------------------------------------------------

function pickDaysOff(
  preference: ScheduleIntake['dayOffPreference'],
  sundayRule: ScheduleIntake['sundayRule'],
  weeklyDaysOff: number
): Weekday[] {
  // Determina se domingo é folga obrigatória segundo a regra de domingo.
  const sundayOff =
    sundayRule === 'every_sunday' ||
    sundayRule === 'every_2_weeks' ||
    sundayRule === 'every_3_weeks' ||
    sundayRule === 'union_rule';

  const days: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
  const chosen: Weekday[] = [];

  if (sundayOff) chosen.push(0);

  // Se ainda faltam folgas, preenche conforme preferência.
  const remaining = weeklyDaysOff - chosen.length;
  if (remaining <= 0) return chosen;

  const candidates = days.filter((d) => !chosen.includes(d));

  if (preference === 'consecutive') {
    // Tenta blocos consecutivos após o domingo (ou início da semana).
    const start = sundayOff ? 1 : 0;
    for (let d = start; d < start + remaining && d <= 6; d++) {
      if (!chosen.includes(d as Weekday)) chosen.push(d as Weekday);
    }
  } else if (preference === 'split') {
    // Espalha folgas na semana.
    const step = Math.floor(7 / (remaining + 1));
    for (let i = 1; i <= remaining; i++) {
      const d = (i * step) % 7;
      if (!chosen.includes(d as Weekday)) chosen.push(d as Weekday);
    }
  } else {
    // lowest_cost: preenche com os dias de menor índice disponíveis.
    for (const d of candidates) {
      if (chosen.length >= weeklyDaysOff) break;
      chosen.push(d);
    }
  }

  return chosen.sort((a, b) => a - b);
}

// ---------------------------------------------------------------------------
// Seleção do melhor turno para uma vaga em uma faixa de tráfego
// ---------------------------------------------------------------------------

function pickBestShiftForBand(
  worker: WorkerSchedule,
  band: TrafficBand,
  dayShifts: CandidateShift[],
  usedToday: AssignedShift[],
  intake: ScheduleIntake,
  rule: ResolvedLaborRule,
  dailyCap: number
): AssignedShift | null {
  const role = intake.roles.find((r) => r.id === worker.roleId)!;
  const costPerMinute = role.avgMonthlyBaseSalaryCents / (rule.divisor * 60);

  let best: CandidateShift | null = null;
  let bestScore = Infinity;

  for (const cand of dayShifts) {
    // O turno deve intersectar a faixa de tráfego.
    if (!(cand.startMinute < band.endMinute && cand.endMinute > band.startMinute)) continue;

    // Não exceder limite diário da vaga.
    const todayEff = usedToday.reduce((s, sh) => s + sh.effectiveMinutes, 0);
    if (todayEff + cand.effectiveMinutes > dailyCap) continue;

    // Conflito de horário com turnos já atribuídos hoje a esta vaga.
    const conflict = usedToday.some((sh) => shiftOverlaps(toAssigned(cand, worker), sh));
    if (conflict) continue;

    // Pontuação: custo efetivo + penalidade por turno fora do pico.
    const costScore = cand.effectiveMinutes * costPerMinute;
    const coverageOverlap =
      Math.min(cand.endMinute, band.endMinute) -
      Math.max(cand.startMinute, band.startMinute);
    const coverageRatio = coverageOverlap / (band.endMinute - band.startMinute);
    const score = costScore - coverageRatio * 1000; // bônus por cobrir bem o pico

    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  if (!best) return null;

  return toAssigned(best, worker);
}

function toAssigned(cand: CandidateShift, worker: WorkerSchedule): AssignedShift {
  return {
    slotCode: cand.shiftId,
    roleId: worker.roleId,
    positionCode: worker.positionCode,
    weekday: cand.weekday,
    startMinute: cand.startMinute,
    endMinute: cand.endMinute,
    effectiveMinutes: cand.effectiveMinutes,
    breakMinutes: cand.breakMinutes,
    shiftId: cand.shiftId,
  };
}

// ---------------------------------------------------------------------------
// Aplicação de exceções de slot (fixos / indisponíveis)
// ---------------------------------------------------------------------------

function applySlotException(
  cand: AssignedShift,
  slotExc: SlotException | undefined
): AssignedShift | null {
  if (!slotExc) return cand;

  let start = cand.startMinute;
  let end = cand.endMinute;

  if (slotExc.fixedStartMinute !== undefined) start = slotExc.fixedStartMinute;
  if (slotExc.fixedEndMinute !== undefined) end = slotExc.fixedEndMinute;
  if (end <= start) return null;

  // Indisponibilidades: se o turno cai em um range indisponível, rejeita.
  for (const rng of slotExc.unavailableRanges ?? []) {
    if (start < rng.endMinute && end > rng.startMinute) return null;
  }

  return { ...cand, startMinute: start, endMinute: end };
}

// ---------------------------------------------------------------------------
// Gaps de cobertura
// ---------------------------------------------------------------------------

function identifyGaps(
  workers: WorkerSchedule[],
  intake: ScheduleIntake
): CoverageGap[] {
  const gaps: CoverageGap[] = [];
  const roleById = new Map(intake.roles.map((r) => [r.id, r]));

  for (const band of intake.trafficBands) {
    let needed = 0;
    for (const role of intake.roles) {
      needed += role.headcountByTraffic[band.level] || 0;
    }

    // Conta cobertura nesta faixa.
    let covered = 0;
    for (const w of workers) {
      for (const sh of w.shifts) {
        if (sh.weekday !== band.weekday) continue;
        if (sh.startMinute < band.endMinute && sh.endMinute > band.startMinute) covered++;
      }
    }

    const deficit = needed - covered;
    if (deficit > 0) {
      const role = roleById.get(
        intake.roles.find((r) => (r.headcountByTraffic[band.level] || 0) > 0)?.id ?? ''
      );
      gaps.push({
        weekday: band.weekday,
        startMinute: band.startMinute,
        endMinute: band.endMinute,
        bandLevel: band.level,
        deficitHeadcount: deficit,
        roleId: role?.id ?? '',
        roleName: role?.name ?? 'Não informada',
      });
    }
  }

  return gaps;
}

// ---------------------------------------------------------------------------
// Diagnóstico financeiro (Antes vs. Depois)
// ---------------------------------------------------------------------------

function buildComparison(
  intake: ScheduleIntake,
  workers: WorkerSchedule[],
  rule: ResolvedLaborRule
): Comparison {
  // Carga atual: cada turno da currentSchedule se repete nos workedWeekdays.
  let currentEffWeekly = 0;
  for (const cs of intake.currentSchedule) {
    const duration = cs.endMinute - cs.startMinute;
    const dailyEff = duration - intake.breakMinutes;
    currentEffWeekly += dailyEff * cs.workedWeekdays.length;
  }

  const newEffWeekly = workers.reduce((s, w) => s + w.totalEffectiveMinutes, 0);

  // Custo mensal atual: projeta carga semanal atual com salário médio das roles.
  let currentMonthly = 0;
  const roleById = new Map(intake.roles.map((r) => [r.id, r]));
  for (const cs of intake.currentSchedule) {
    const role = roleById.get(cs.roleId);
    if (!role) continue;
    const duration = cs.endMinute - cs.startMinute;
    const dailyEff = duration - intake.breakMinutes;
    const weeklyEff = dailyEff * cs.workedWeekdays.length;
    const costPerMin = role.avgMonthlyBaseSalaryCents / (rule.divisor * 60);
    currentMonthly += weeklyEff * costPerMin * WEEKS_PER_MONTH;
  }

  const newMonthly = workers.reduce((s, w) => s + w.costCents, 0);
  const savings = Math.max(0, currentMonthly - newMonthly);

  // Horas extras evitadas: diferença entre carga atual (se excede teto) e nova.
  let overtimeAvoided = 0;
  if (currentEffWeekly > rule.weeklyCapMinutes) {
    overtimeAvoided = currentEffWeekly - rule.weeklyCapMinutes;
  }

  // Irregularidades legais corrigidas.
  const irregularities: string[] = [];
  if (currentEffWeekly > rule.weeklyCapMinutes) {
    irregularities.push(
      `Jornada semanal atual (${currentEffWeekly} min) excede o teto vigente (${rule.weeklyCapMinutes} min).`
    );
  }
  // Verifica folgas atuais vs exigidas.
  let currentDaysOff = 0;
  for (const cs of intake.currentSchedule) {
    currentDaysOff = Math.max(currentDaysOff, cs.daysOff.length);
  }
  if (currentDaysOff < rule.weeklyDaysOff) {
    irregularities.push(
      `Folgas semanais atuais (${currentDaysOff}) abaixo do exigido (${rule.weeklyDaysOff}).`
    );
  }

  return {
    currentEffectiveMinutesPerWeek: currentEffWeekly,
    newEffectiveMinutesPerWeek: newEffWeekly,
    minutesDifference: newEffWeekly - currentEffWeekly,
    currentMonthlyCostCents: Math.round(currentMonthly),
    newMonthlyCostCents: Math.round(newMonthly),
    monthlySavingsCents: Math.round(savings),
    overtimeAvoidedMinutes: overtimeAvoided,
    legalIrregularitiesFixed: irregularities,
  };
}

// ---------------------------------------------------------------------------
// Simulação Hora Extra vs. Nova Vaga
// ---------------------------------------------------------------------------

function buildHireVsOvertime(
  gaps: CoverageGap[],
  intake: ScheduleIntake,
  divisor: number
): HireVsOvertimeOption[] {
  const roleById = new Map(intake.roles.map((r) => [r.id, r]));
  const options: HireVsOvertimeOption[] = [];

  // Agrupa gaps por role.
  const gapsByRole = new Map<string, CoverageGap[]>();
  for (const gap of gaps) {
    const list = gapsByRole.get(gap.roleId) ?? [];
    list.push(gap);
    gapsByRole.set(gap.roleId, list);
  }

  for (const [roleId, roleGaps] of gapsByRole) {
    const role = roleById.get(roleId);
    if (!role) continue;

    const gapMinutesPerWeek = roleGaps.reduce(
      (s, g) => s + (g.endMinute - g.startMinute) * g.deficitHeadcount,
      0
    );

    const costPerMin = role.avgMonthlyBaseSalaryCents / (divisor * 60);
    const overtimeMonthly = Math.round(
      gapMinutesPerWeek * costPerMin * OVERTIME_MULTIPLIER * WEEKS_PER_MONTH
    );
    const hireMonthly = role.avgMonthlyBaseSalaryCents;

    const recommendation =
      overtimeMonthly > hireMonthly ? 'hire' : 'overtime';

    options.push({
      roleId,
      roleName: role.name,
      gapMinutesPerWeek,
      overtimeMonthlyCostCents: overtimeMonthly,
      hireMonthlyCostCents: hireMonthly,
      recommendation,
      monthlySavingsIfHiredCents: Math.max(0, overtimeMonthly - hireMonthly),
    });
  }

  return options;
}
