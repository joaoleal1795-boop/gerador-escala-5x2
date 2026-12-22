import { describe, it, expect } from 'vitest';
import { getLaborRuleForDate, LABOR_RULES_TABLE, MIN_REST_BETWEEN_SHIFTS_MINUTES } from './laborRules';

describe('getLaborRuleForDate - tabela de vigência da EC 141/2026', () => {
  it('retorna a regra de 44h (teto 2640 min, 1 folga, divisor 220) até 2026-12-15', () => {
    const rule = getLaborRuleForDate('2026-12-15');
    expect(rule.weeklyCapMinutes).toBe(2640);
    expect(rule.weeklyDaysOff).toBe(1);
    expect(rule.divisor).toBe(220);
    expect(rule.effectiveTo).toBe('2026-12-15');
    expect(rule.overrideApplied).toBe(false);
  });

  it('aplica regra de 44h em datas anteriores à emenda', () => {
    const rule = getLaborRuleForDate('2026-01-10');
    expect(rule.weeklyCapMinutes).toBe(2640);
    expect(rule.weeklyDaysOff).toBe(1);
    expect(rule.divisor).toBe(220);
  });

  it('retorna a regra de 42h (teto 2520 min, 2 folgas, divisor 210) de 2026-12-16 a 2027-12-15', () => {
    const rule = getLaborRuleForDate('2027-06-01');
    expect(rule.weeklyCapMinutes).toBe(2520);
    expect(rule.weeklyDaysOff).toBe(2);
    expect(rule.divisor).toBe(210);
    expect(rule.effectiveFrom).toBe('2026-12-16');
    expect(rule.effectiveTo).toBe('2027-12-15');
  });

  it('aplica regra de 42h no primeiro dia do segundo biênio', () => {
    const rule = getLaborRuleForDate('2026-12-16');
    expect(rule.weeklyCapMinutes).toBe(2520);
    expect(rule.weeklyDaysOff).toBe(2);
  });

  it('retorna a regra de 40h (teto 2400 min, 2 folgas, divisor 200) a partir de 2027-12-16', () => {
    const rule = getLaborRuleForDate('2027-12-16');
    expect(rule.weeklyCapMinutes).toBe(2400);
    expect(rule.weeklyDaysOff).toBe(2);
    expect(rule.divisor).toBe(200);
    expect(rule.effectiveFrom).toBe('2027-12-16');
    expect(rule.effectiveTo).toBeUndefined();
  });

  it('aplica regra de 40h em data posterior', () => {
    const rule = getLaborRuleForDate('2028-03-01');
    expect(rule.weeklyCapMinutes).toBe(2400);
    expect(rule.weeklyDaysOff).toBe(2);
    expect(rule.divisor).toBe(200);
  });

  it('o intervalo mínimo entre jornadas é sempre 660 minutos (11h)', () => {
    expect(MIN_REST_BETWEEN_SHIFTS_MINUTES).toBe(660);
    const rule = getLaborRuleForDate('2026-12-15');
    expect(rule.minRestBetweenShiftsMinutes).toBe(660);
    const rule2 = getLaborRuleForDate('2028-01-01');
    expect(rule2.minRestBetweenShiftsMinutes).toBe(660);
  });

  it('suporta sobrescrita opcional de convenção coletiva', () => {
    const base = getLaborRuleForDate('2026-12-15');
    expect(base.overrideApplied).toBe(false);

    const overridden = getLaborRuleForDate('2026-12-15', {
      weeklyCapMinutes: 2400,
      weeklyDaysOff: 2,
    });
    expect(overridden.overrideApplied).toBe(true);
    expect(overridden.weeklyCapMinutes).toBe(2400);
    expect(overridden.weeklyDaysOff).toBe(2);
    // campos não sobrescritos mantêm o valor da regra base
    expect(overridden.divisor).toBe(base.divisor);
    expect(overridden.minRestBetweenShiftsMinutes).toBe(660);
  });

  it('lança erro para data fora da tabela', () => {
    expect(() => getLaborRuleForDate('0000-01-01')).toThrow();
  });

  it('a tabela contém exatamente 3 vigências ordenadas', () => {
    expect(LABOR_RULES_TABLE).toHaveLength(3);
    expect(LABOR_RULES_TABLE[0].effectiveFrom).toBe('0001-01-01');
    expect(LABOR_RULES_TABLE[1].effectiveFrom).toBe('2026-12-16');
    expect(LABOR_RULES_TABLE[2].effectiveFrom).toBe('2027-12-16');
  });
});
