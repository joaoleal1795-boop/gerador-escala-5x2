/** Formata centavos para Real brasileiro. */
export function money(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
}

/** Formata minutos em "Xh Ym". */
export function hoursMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

/** Nome amigável do dia da semana (0 = Domingo). */
export function weekdayName(wd: number, short = false): string {
  const names = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const full = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  return short ? names[wd] : full[wd];
}

/** Formata minuto do dia (0-1440) para HH:MM. */
export function hhmm(minute: number): string {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Formata tráfego. */
export function trafficLabel(level: string): string {
  const map: Record<string, string> = {
    low: 'Baixo',
    medium: 'Médio',
    high: 'Alto',
  };
  return map[level] ?? level;
}

/** Formata regra de domingo. */
export function sundayRuleLabel(rule: string): string {
  const map: Record<string, string> = {
    every_sunday: 'Todo domingo',
    every_2_weeks: 'A cada 2 semanas',
    every_3_weeks: 'A cada 3 semanas',
    union_rule: 'Convenção coletiva',
  };
  return map[rule] ?? rule;
}

/** Formata preferência de folga. */
export function dayOffPrefLabel(pref: string): string {
  const map: Record<string, string> = {
    consecutive: 'Seguidas',
    split: 'Separadas',
    lowest_cost: 'Menor custo',
  };
  return map[pref] ?? pref;
}

/** Formata nível de conta. */
export function accountModeLabel(mode: string): string {
  return mode === 'business_owner' ? 'Empresário (Minha Empresa)' : 'Escritório de Contabilidade (Múltiplos CNPJs)';
}

/** Capitaliza primeira letra. */
export function capitalize(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}
