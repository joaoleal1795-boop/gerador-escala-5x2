/**
 * Entrada de dados do Gerador de Escala 5x2.
 *
 * Estão aqui apenas interfaces de domínio: sem dados pessoais e sem moldes
 * por setor de atividade. Os valores concretos são preenchidos pelo usuário
 * através do formulário de intake (11 perguntas).
 */

/** Modo de conta: 1 empresa (MEI/empresário) ou escritório de contabilidade (vários CNPJs). */
export type AccountMode = 'business_owner' | 'accountant_partner';

/** Dia da semana: 0 = Domingo ... 6 = Sábado. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Nível de tráfego esperado em uma faixa horária. */
export type TrafficLevel = 'low' | 'medium' | 'high';

/** Preferência de concessão de folgas semanais. */
export type DayOffPreference = 'consecutive' | 'split' | 'lowest_cost';

/** Regra de folga aos domingos. */
export type SundayRule = 'every_sunday' | 'every_2_weeks' | 'every_3_weeks' | 'union_rule';

/** Janela de funcionamento em um dia da semana (minutos desde 00:00). */
export interface TimeWindow {
  weekday: Weekday;
  /** Minuto de abertura (0 = 00:00). */
  openMinute: number;
  /** Minuto de fechamento (0 = 00:00). */
  closeMinute: number;
}

/** Faixa de tráfego em um dia da semana. */
export interface TrafficBand {
  weekday: Weekday;
  startMinute: number;
  endMinute: number;
  level: TrafficLevel;
}

/** Configuração de uma função/cargo na escala. */
export interface RoleConfig {
  id: string;
  name: string;
  activeSlots: number;
  headcountByTraffic: Record<TrafficLevel, number>;
  avgMonthlyBaseSalaryCents: number;
}

/** Exceção de um slot (código de turno) da escala. */
export interface SlotException {
  slotCode: string;
  extraRoleIds?: string[];
  fixedStartMinute?: number;
  fixedEndMinute?: number;
  unavailableRanges?: Array<{
    startMinute: number;
    endMinute: number;
  }>;
}

/** Escala atual de um slot (estado inicial antes da regeneração). */
export interface CurrentSlotSchedule {
  slotCode: string;
  roleId: string;
  workedWeekdays: Weekday[];
  startMinute: number;
  endMinute: number;
  daysOff: Weekday[];
}

/**
 * Resposta do questionário de intake (11 perguntas).
 * Serve de entrada para o algoritmo de geração de escala.
 */
export interface ScheduleIntake {
  /** Apelido/fantasia da empresa ou escritório. */
  companyAlias: string;
  /** Atividade econômica (descritiva, sem molde por setor). */
  businessActivity: string;
  /** Janelas de funcionamento por dia da semana. */
  operatingWindows: TimeWindow[];
  /** Faixas de tráfego por dia da semana. */
  trafficBands: TrafficBand[];
  /** Cargos/funções envolvidos. */
  roles: RoleConfig[];
  /** Exceções de slots. */
  slotExceptions: SlotException[];
  /** Minutos contratuais semanais (teto da jornada CLT/EC 141). */
  contractWeeklyMinutes: number;
  /** Minutos de intervalo intrajornada. */
  breakMinutes: number;
  /** Escala atual por slot (ponto de partida). */
  currentSchedule: CurrentSlotSchedule[];
  /** Data de início de vigência da nova escala (ISO). */
  effectiveStartDate: string;
  /** Preferência de concessão de folgas. */
  dayOffPreference: DayOffPreference;
  /** Regra de folga aos domingos. */
  sundayRule: SundayRule;
  /** Limite de horas extras semanais em minutos. */
  maxOvertimeMinutesPerWeek: number;
}
