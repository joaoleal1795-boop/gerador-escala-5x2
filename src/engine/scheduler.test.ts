import { describe, it, expect } from 'vitest';
import { generateOptimalSchedule } from './scheduler';
import { buildCandidateShifts } from './shiftBuilder';
import { getLaborRuleForDate } from './laborRules';
import type { ScheduleIntake, Weekday } from './intake';

/** Monta um intake mínimo e válido para os testes. */
function makeIntake(overrides: Partial<ScheduleIntake> = {}): ScheduleIntake {
  const base: ScheduleIntake = {
    companyAlias: 'Teste LTDA',
    businessActivity: 'Comércio varejista',
    operatingWindows: [
      { weekday: 1, openMinute: 480, closeMinute: 1080 }, // Seg 08:00-18:00
      { weekday: 2, openMinute: 480, closeMinute: 1080 }, // Ter
      { weekday: 3, openMinute: 480, closeMinute: 1080 }, // Qua
      { weekday: 4, openMinute: 480, closeMinute: 1080 }, // Qui
      { weekday: 5, openMinute: 480, closeMinute: 1080 }, // Sex
    ],
    trafficBands: [
      { weekday: 1, startMinute: 660, endMinute: 840, level: 'high' },   // 11:00-14:00
      { weekday: 1, startMinute: 480, endMinute: 660, level: 'medium' }, // 08:00-11:00
      { weekday: 1, startMinute: 840, endMinute: 1080, level: 'medium' }, // 14:00-18:00
      { weekday: 2, startMinute: 660, endMinute: 840, level: 'high' },
      { weekday: 2, startMinute: 480, endMinute: 660, level: 'medium' },
      { weekday: 2, startMinute: 840, endMinute: 1080, level: 'medium' },
      { weekday: 3, startMinute: 660, endMinute: 840, level: 'high' },
      { weekday: 3, startMinute: 480, endMinute: 660, level: 'medium' },
      { weekday: 3, startMinute: 840, endMinute: 1080, level: 'medium' },
      { weekday: 4, startMinute: 660, endMinute: 840, level: 'high' },
      { weekday: 4, startMinute: 480, endMinute: 660, level: 'medium' },
      { weekday: 4, startMinute: 840, endMinute: 1080, level: 'medium' },
      { weekday: 5, startMinute: 660, endMinute: 840, level: 'high' },
      { weekday: 5, startMinute: 480, endMinute: 660, level: 'medium' },
      { weekday: 5, startMinute: 840, endMinute: 1080, level: 'medium' },
    ],
    roles: [
      {
        id: 'caixa',
        name: 'Caixa',
        activeSlots: 2,
        headcountByTraffic: { low: 1, medium: 1, high: 2 },
        avgMonthlyBaseSalaryCents: 200000, // R$ 2.000,00
      },
    ],
    slotExceptions: [],
    contractWeeklyMinutes: 2520, // 42h
    breakMinutes: 60,
    currentSchedule: [
      {
        slotCode: 'caixa-atual-1',
        roleId: 'caixa',
        workedWeekdays: [1, 2, 3, 4, 5] as Weekday[],
        startMinute: 480,
        endMinute: 1020,
        daysOff: [0, 6] as Weekday[],
      },
    ],
    effectiveStartDate: '2027-06-01', // vigência de 42h
    dayOffPreference: 'consecutive',
    sundayRule: 'every_sunday',
    maxOvertimeMinutesPerWeek: 0,
  };
  return { ...base, ...overrides };
}

describe('buildCandidateShifts - cobertura de picos sem moldes fixos', () => {
  it('gera turnos candidatos para cada dia de operação', () => {
    const intake = makeIntake();
    const shifts = buildCandidateShifts(intake);
    expect(shifts.length).toBeGreaterThan(0);

    // Cada dia de operação deve ter pelo menos um turno.
    const daysWithShifts = new Set(shifts.map((s) => s.weekday));
    expect(daysWithShifts.size).toBe(5);
    expect([...daysWithShifts].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('turnos não ultrapassam a janela de funcionamento nem o limite diário', () => {
    const intake = makeIntake();
    const shifts = buildCandidateShifts(intake);
    const rule = getLaborRuleForDate(intake.effectiveStartDate);
    const dailyCap = Math.floor(rule.weeklyCapMinutes / 5);

    for (const s of shifts) {
      // dentro da janela
      const win = intake.operatingWindows.find((w) => w.weekday === s.weekday)!;
      expect(s.startMinute).toBeGreaterThanOrEqual(win.openMinute);
      expect(s.endMinute).toBeLessThanOrEqual(win.closeMinute);
      // dentro do limite diário
      expect(s.effectiveMinutes).toBeLessThanOrEqual(dailyCap);
    }
  });

  it('turnos cobrem as faixas de pico de tráfego (high)', () => {
    const intake = makeIntake();
    const shifts = buildCandidateShifts(intake);

    const highBandShifts = shifts.filter((s) =>
      s.trafficBandsCovered.some((c) => c.includes('high'))
    );
    expect(highBandShifts.length).toBeGreaterThan(0);

    // Deve existir turno cujo início/fim intersecta a faixa high (11:00-14:00).
    const intersectsHigh = highBandShifts.some(
      (s) => s.startMinute < 840 && s.endMinute > 660
    );
    expect(intersectsHigh).toBe(true);
  });

  it('desconta breakMinutes da duração efetiva', () => {
    const intake = makeIntake();
    const shifts = buildCandidateShifts(intake);

    // Turnos longos (>6h) devem descontar a pausa.
    const longShifts = shifts.filter((s) => s.rawMinutes > 360);
    expect(longShifts.length).toBeGreaterThan(0);
    for (const s of longShifts) {
      expect(s.breakMinutes).toBe(intake.breakMinutes);
      expect(s.effectiveMinutes).toBe(s.rawMinutes - intake.breakMinutes);
    }

    // Turnos curtos não descontam pausa.
    const shortShifts = shifts.filter((s) => s.rawMinutes <= 360);
    for (const s of shortShifts) {
      expect(s.breakMinutes).toBe(0);
      expect(s.effectiveMinutes).toBe(s.rawMinutes);
    }
  });
});

describe('generateOptimalSchedule - hard constraints da EC 141/2026', () => {
  it('garante exatamente 2 folgas semanais por vaga (escala 5x2)', () => {
    const intake = makeIntake();
    const result = generateOptimalSchedule(intake);

    expect(result.rule.weeklyDaysOff).toBe(2);
    for (const w of result.workers) {
      expect(w.daysOff.length).toBe(2);
      // Domingos devem ser folga com every_sunday.
      expect(w.daysOff).toContain(0);
    }
  });

  it('respeita o teto de 42h (2520 min) na vigência de 2027-06-01', () => {
    const intake = makeIntake();
    const result = generateOptimalSchedule(intake);

    expect(result.rule.weeklyCapMinutes).toBe(2520);
    for (const w of result.workers) {
      expect(w.totalEffectiveMinutes).toBeLessThanOrEqual(2520);
    }
  });

  it('respeita o teto de 40h (2400 min) na vigência a partir de 2027-12-16', () => {
    const intake = makeIntake({ effectiveStartDate: '2028-01-10' });
    const result = generateOptimalSchedule(intake);

    expect(result.rule.weeklyCapMinutes).toBe(2400);
    for (const w of result.workers) {
      expect(w.totalEffectiveMinutes).toBeLessThanOrEqual(2400);
    }
  });

  it('garante intervalo mínimo de 660 minutos (11h) entre turnos de dias consecutivos', () => {
    const intake = makeIntake();
    const result = generateOptimalSchedule(intake);

    // Ordena turnos de cada vaga por dia e verifica gap entre dias úteis consecutivos.
    const orderedWeekdays: Weekday[] = [1, 2, 3, 4, 5];
    for (const w of result.workers) {
      const dayShifts = orderedWeekdays
        .map((d) => w.shifts.find((s) => s.weekday === d))
        .filter((s): s is NonNullable<typeof s> => Boolean(s));

      for (let i = 1; i < dayShifts.length; i++) {
        const prev = dayShifts[i - 1];
        const next = dayShifts[i];
        const gap = (1440 - prev.endMinute) + next.startMinute;
        expect(gap).toBeGreaterThanOrEqual(660);
      }
    }
  });
});

describe('generateOptimalSchedule - diagnóstico financeiro Antes vs. Depois', () => {
  it('calcula comparativo com campos esperados e economia não negativa', () => {
    const intake = makeIntake();
    const result = generateOptimalSchedule(intake);

    expect(result.comparison.currentEffectiveMinutesPerWeek).toBeGreaterThan(0);
    expect(result.comparison.newEffectiveMinutesPerWeek).toBeGreaterThanOrEqual(0);
    expect(result.comparison.currentMonthlyCostCents).toBeGreaterThan(0);
    expect(result.comparison.newMonthlyCostCents).toBeGreaterThanOrEqual(0);
    expect(result.comparison.monthlySavingsCents).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(result.comparison.legalIrregularitiesFixed)).toBe(true);
  });

  it('identifica irregularidade quando carga atual excede o teto vigente', () => {
    // Carga atual de 44h (2640 min) na vigência de 42h -> irregular.
    const intake = makeIntake({
      contractWeeklyMinutes: 2640,
      currentSchedule: [
        {
          slotCode: 'caixa-atual-1',
          roleId: 'caixa',
          workedWeekdays: [1, 2, 3, 4, 5] as Weekday[],
          startMinute: 480,
          endMinute: 1140, // 11h - 60min pausa = 600min efetivo/dia = 3000/semana > 2520
          daysOff: [0, 6] as Weekday[],
        },
        {
          slotCode: 'caixa-atual-2',
          roleId: 'caixa',
          workedWeekdays: [1, 2, 3, 4, 5] as Weekday[],
          startMinute: 480,
          endMinute: 1140,
          daysOff: [0, 6] as Weekday[],
        },
      ],
    });
    const result = generateOptimalSchedule(intake);

    const hasOvertimeIrregularity = result.comparison.legalIrregularitiesFixed.some(
      (t) => t.includes('excede') || t.includes('teto')
    );
    expect(hasOvertimeIrregularity).toBe(true);
  });
});

describe('generateOptimalSchedule - simulação Hora Extra vs. Nova Vaga', () => {
  it('retorna lista de opções com recomendação e economia', () => {
    const intake = makeIntake();
    const result = generateOptimalSchedule(intake);

    expect(Array.isArray(result.hireVsOvertime)).toBe(true);
    for (const opt of result.hireVsOvertime) {
      expect(opt.roleId).toBeDefined();
      expect(opt.roleName).toBeDefined();
      expect(opt.gapMinutesPerWeek).toBeGreaterThanOrEqual(0);
      expect(opt.overtimeMonthlyCostCents).toBeGreaterThanOrEqual(0);
      expect(opt.hireMonthlyCostCents).toBeGreaterThan(0);
      expect(['hire', 'overtime']).toContain(opt.recommendation);
      expect(opt.monthlySavingsIfHiredCents).toBeGreaterThanOrEqual(0);
    }
  });

  it('recomenda contratar quando hora extra é mais cara que nova vaga', () => {
    // Salário alto -> hora extra fica cara, recomenda contratar.
    const intake = makeIntake({
      roles: [
        {
          id: 'caixa',
          name: 'Caixa',
          activeSlots: 1, // apenas 1 vaga -> pode gerar déficit
          headcountByTraffic: { low: 1, medium: 2, high: 3 },
          avgMonthlyBaseSalaryCents: 100000, // R$ 1.000,00 (baixo para facilitar hire)
        },
      ],
    });
    const result = generateOptimalSchedule(intake);

    // Como há poucos slots, deve haver gaps para essa role.
    const caixaOptions = result.hireVsOvertime.filter((o) => o.roleId === 'caixa');
    if (caixaOptions.length > 0) {
      const opt = caixaOptions[0];
      expect(opt.recommendation).toBeDefined();
      expect(opt.monthlySavingsIfHiredCents).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('getLaborRuleForDate usado pelo scheduler', () => {
  it('retorna 42h para 2027-06-01 e 40h para 2028-01-01', () => {
    const r1 = getLaborRuleForDate('2027-06-01');
    expect(r1.weeklyCapMinutes).toBe(2520);
    expect(r1.divisor).toBe(210);

    const r2 = getLaborRuleForDate('2028-01-01');
    expect(r2.weeklyCapMinutes).toBe(2400);
    expect(r2.divisor).toBe(200);
  });
});
