import {
  useState,
  useCallback,
  useEffect,
} from 'react';
import type {
  ScheduleIntake,
  AccountMode,
} from '../engine/intake';

const STORAGE_KEY = 'escala5x2_companies';
const MODE_KEY = 'escala5x2_account_mode';

export type Company = {
  id: string;
  alias: string;
  cnpj?: string;
  intake?: ScheduleIntake;
  lastResult?: any;
  updatedAt: string;
};

export const DEFAULT_INTAKE: ScheduleIntake = {
  companyAlias: '',
  businessActivity: '',
  operatingWindows: [],
  trafficBands: [],
  roles: [],
  slotExceptions: [],
  contractWeeklyMinutes: 2520,
  breakMinutes: 60,
  currentSchedule: [],
  effectiveStartDate: new Date().toISOString().slice(0, 10),
  dayOffPreference: 'consecutive',
  sundayRule: 'every_sunday',
  maxOvertimeMinutesPerWeek: 0,
};

function emptyIntake(alias: string): ScheduleIntake {
  return {
    ...DEFAULT_INTAKE,
    companyAlias: alias,
  };
}

export function useCompanies() {
  const [mode, setMode] = useState<AccountMode>('business_owner');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      // Somente popula do localStorage no mount inicial (companies vazio)
      if (raw && companies.length === 0) {
        setCompanies(JSON.parse(raw));
      }
      const m = localStorage.getItem(MODE_KEY);
      if (m === 'business_owner' || m === 'accountant_partner') setMode(m);
      if (companies.length > 0 && !activeId) setActiveId(companies[0].id);
    } catch {
      // ignora erros de storage
    }
  }, []); // Execute apenas no mount para não sobrescrever companies ao mudar activeId

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(companies));
    } catch {
      // ignora
    }
  }, [companies]);

  useEffect(() => {
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // ignora
    }
  }, [mode]);

  const activeCompany = companies.find((c) => c.id === activeId) ?? null;

  const switchMode = useCallback((m: AccountMode) => {
    setMode(m);
    if (companies.length > 0) setActiveId(companies[0].id);
  }, [companies]);

  const createCompany = useCallback((alias: string, cnpj?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const newCompany: Company = {
      id,
      alias,
      cnpj,
      intake: emptyIntake(alias),
      updatedAt: new Date().toISOString(),
    };
    setCompanies((prev) => [...prev, newCompany]);
    setActiveId(id);
    return newCompany;
  }, []);

  const updateIntake = useCallback((intake: ScheduleIntake) => {
    setCompanies((prev) =>
      prev.map((c) =>
        c.id === activeId
          ? { ...c, intake, updatedAt: new Date().toISOString() }
          : c
      )
    );
  }, [activeId]);

  const saveResult = useCallback((result: any) => {
    setCompanies((prev) =>
      prev.map((c) =>
        c.id === activeId
          ? { ...c, lastResult: result, updatedAt: new Date().toISOString() }
          : c
      )
    );
  }, [activeId]);

  const deleteCompany = useCallback((id: string) => {
    setCompanies((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) {
      setActiveId(companies.length > 1 ? companies.find((c) => c.id !== id)!.id : null);
    }
  }, [activeId, companies]);

  return {
    mode,
    setMode: switchMode,
    companies,
    activeCompany,
    activeId,
    setActiveId,
    createCompany,
    updateIntake,
    saveResult,
    deleteCompany,
  };
}
