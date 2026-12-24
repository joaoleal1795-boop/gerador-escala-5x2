/**
 * Construtor de turnos candidatos (módulo puro).
 *
 * Gera todos os turnos viáveis para cada dia de funcionamento informado em
 * operatingWindows, sem usar qualquer molde fixo por setor. A duração efetiva
 * descontando breakMinutes é calculada por turno e nenhum turno excede o limite
 * diário derivado da regra trabalhista vigente (EC 141/2026).
 */

import type { ScheduleIntake, Weekday, TrafficLevel } from './intake';
import { getLaborRuleForDate, MIN_REST_BETWEEN_SHIFTS_MINUTES } from './laborRules';

/** Turno candidato gerado pelo motor. */
export interface CandidateShift {
  shiftId: string;
  weekday: Weekday;
  startMinute: number; // minuto do dia (0 = 00:00)
  endMinute: number;   // minuto do dia
  rawMinutes: number;  // duração bruta (fim - início)
  breakMinutes: number; // pausa aplicada neste turno
  effectiveMinutes: number; // jornada efetiva (raw - break)
  trafficBandsCovered: string[]; // identificadores das faixas de tráfego cobertas
}

/** Passo (minutos) entre horários de início candidatos. */
const START_STEP_MINUTES = 30;

/** Durações de turno testadas (minutos brutos). */
const SHIFT_DURATIONS = [240, 300, 360, 420, 480, 540, 600]; // 4h … 10h

/** Acima de quantos minutos brutos o intervalo intrajornada é obrigatório. */
const BREAK_THRESHOLD_MINUTES = 360; // 6h

/**
 * Gera turnos candidatos válidos para cada dia aberto em operatingWindows.
 *
 * @param intake - Dados do questionário de intake.
 * @returns Lista de turnos candidatos, ordenada por dia e horário de início.
 */
export function buildCandidateShifts(intake: ScheduleIntake): CandidateShift[] {
  const rule = getLaborRuleForDate(intake.effectiveStartDate);

  // Teto semanal efetivo: respeita o contrato se for mais restritivo, mais
  // eventuais horas extras autorizadas (sem ultrapassar o teto legal).
  const weeklyCap = Math.min(
    intake.contractWeeklyMinutes,
    rule.weeklyCapMinutes + intake.maxOvertimeMinutesPerWeek
  );

  // Escala 5x2: 5 dias de trabalho por semana. Limite diário aproximado.
  const dailyCapMinutes = Math.floor(weeklyCap / 5);

  const shifts: CandidateShift[] = [];
  let counter = 0;

  for (const window of intake.operatingWindows) {
    const weekday = window.weekday;
    const dayStart = window.openMinute;
    const dayEnd = window.closeMinute;

    if (dayEnd <= dayStart) continue;

    // Faixas de tráfego deste dia, ordenadas por início.
    const bandsForDay = intake.trafficBands
      .filter((b) => b.weekday === weekday)
      .sort((a, b) => a.startMinute - b.startMinute);

    // Quando não há faixas de tráfego definidas para este dia, cria faixas
    // padrão cobrindo todo o horário de funcionamento para garantir que o
    // motor sempre gere turnos quando há demanda e vagas disponíveis.
    const effectiveBands =
      bandsForDay.length > 0
        ? bandsForDay
        : [
            {
              weekday,
              startMinute: dayStart,
              endMinute: dayEnd,
              level: 'medium' as TrafficLevel,
            },
          ];

    // Horários de início possíveis: a cada 30 min dentro da janela,
    // priorizando início de janela e início de cada faixa de pico.
    const startCandidates = new Set<number>();
    for (let m = dayStart; m < dayEnd; m += START_STEP_MINUTES) {
      startCandidates.add(m);
    }
    for (const band of effectiveBands) {
      startCandidates.add(band.startMinute);
      // início um pouco antes do pico para preparação/abertura de caixa
      const prepStart = Math.max(dayStart, band.startMinute - 30);
      startCandidates.add(prepStart);
    }

    for (const start of [...startCandidates].sort((a, b) => a - b)) {
      for (const raw of SHIFT_DURATIONS) {
        const end = start + raw;
        if (end > dayEnd) continue;
        if (raw > dailyCapMinutes) continue;

        // Pausa intrajornada só se o turno bruto exceder o limite (p.ex. > 6h).
        const breakApplied = raw > BREAK_THRESHOLD_MINUTES ? intake.breakMinutes : 0;
        const effective = raw - breakApplied;
        if (effective <= 0) continue;

        // Quais faixas de tráfego este turno intersecta.
        const covered = effectiveBands
          .filter((b) => b.startMinute < end && b.endMinute > start)
          .map((b) => `${b.weekday}-${b.startMinute}-${b.endMinute}-${b.level}`);

        shifts.push({
          shiftId: `shift-${++counter}`,
          weekday,
          startMinute: start,
          endMinute: end,
          rawMinutes: raw,
          breakMinutes: breakApplied,
          effectiveMinutes: effective,
          trafficBandsCovered: covered,
        });
      }
    }
  }

  return shifts;
}

/**
 * Retorna o limite diário de minutos efetivos para uma data de vigência,
 * considerando o teto semanal e a escala 5x2 (5 dias úteis).
 */
export function getDailyCapMinutes(
  effectiveStartDate: string,
  contractWeeklyMinutes: number,
  maxOvertimeMinutesPerWeek: number
): number {
  const rule = getLaborRuleForDate(effectiveStartDate);
  const weeklyCap = Math.min(
    contractWeeklyMinutes,
    rule.weeklyCapMinutes + maxOvertimeMinutesPerWeek
  );
  return Math.floor(weeklyCap / 5);
}

/** Intervalo mínimo entre o fim de um turno e o início do próximo (11h). */
export const MIN_REST_BETWEEN_SHIFTS = MIN_REST_BETWEEN_SHIFTS_MINUTES;
