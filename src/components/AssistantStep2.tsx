'use client';

import { useState, useCallback, useEffect } from 'react';
import type {
  ScheduleIntake,
  Weekday,
  RoleConfig,
  CurrentSlotSchedule,
} from '../engine/intake';
import { hhmm, weekdayName } from '../lib/format';

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5]; // dias úteis para grade atual

interface AssistantStep2Props {
  intake: ScheduleIntake;
  onChange: (field: keyof ScheduleIntake, value: any) => void;
}

interface RoleForm {
  id: string;
  name: string;
  activeSlots: number;
  headcountByTraffic: { low: number; medium: number; high: number };
  avgMonthlyBaseSalaryCents: number;
}

interface CurrentShiftForm {
  slotCode: string;
  roleId: string;
  workedWeekdays: Weekday[];
  startMinute: number;
  endMinute: number;
  daysOff: Weekday[];
}

export function AssistantStep2({ intake, onChange }: AssistantStep2Props) {
  const [roles, setRoles] = useState<RoleForm[]>([]);
  const [currentSchedule, setCurrentSchedule] = useState<CurrentShiftForm[]>([]);
  const [showExceptions, setShowExceptions] = useState(false);

  useEffect(() => {
    const rs: RoleForm[] = intake.roles.map((r) => ({
      id: r.id,
      name: r.name,
      activeSlots: r.activeSlots,
      headcountByTraffic: {
        low: r.headcountByTraffic.low,
        medium: r.headcountByTraffic.medium,
        high: r.headcountByTraffic.high,
      },
      avgMonthlyBaseSalaryCents: r.avgMonthlyBaseSalaryCents,
    }));
    setRoles(rs);

    const cs: CurrentShiftForm[] = intake.currentSchedule.map((s) => ({
      slotCode: s.slotCode,
      roleId: s.roleId,
      workedWeekdays: [...s.workedWeekdays],
      startMinute: s.startMinute,
      endMinute: s.endMinute,
      daysOff: [...s.daysOff],
    }));
    setCurrentSchedule(cs);
  }, [intake]);

  /** Atualiza o estado local de roles e propaga para o pai via onChange. */
  const updateRoles = useCallback((next: RoleForm[]) => {
    setRoles(next);
    const arr: RoleConfig[] = next.map((r) => ({
      id: r.id,
      name: r.name,
      activeSlots: r.activeSlots,
      headcountByTraffic: r.headcountByTraffic,
      avgMonthlyBaseSalaryCents: r.avgMonthlyBaseSalaryCents,
    }));
    onChange('roles', arr);
  }, [onChange]);

  /** Atualiza o estado local de currentSchedule e propaga para o pai via onChange. */
  const updateCurrent = useCallback((next: CurrentShiftForm[]) => {
    setCurrentSchedule(next);
    const arr: CurrentSlotSchedule[] = next.map((s) => ({
      slotCode: s.slotCode,
      roleId: s.roleId,
      workedWeekdays: s.workedWeekdays,
      startMinute: s.startMinute,
      endMinute: s.endMinute,
      daysOff: s.daysOff,
    }));
    onChange('currentSchedule', arr);
  }, [onChange]);

  const addRole = useCallback(() => {
    const next = [...roles];
    next.push({
      id: `role-${Date.now()}`,
      name: 'Nova função',
      activeSlots: 1,
      headcountByTraffic: { low: 1, medium: 1, high: 1 },
      avgMonthlyBaseSalaryCents: 200000,
    });
    updateRoles(next);
  }, [roles, updateRoles]);

  const removeRole = useCallback((id: string) => {
    const next = roles.filter((r) => r.id !== id);
    updateRoles(next);
  }, [roles, updateRoles]);

  const addCurrentShift = useCallback(() => {
    const next = [...currentSchedule];
    next.push({
      slotCode: `slot-${Date.now()}`,
      roleId: roles[0]?.id ?? '',
      workedWeekdays: [1, 2, 3, 4, 5] as Weekday[],
      startMinute: 480,
      endMinute: 1020,
      daysOff: [0, 6] as Weekday[],
    });
    updateCurrent(next);
  }, [currentSchedule, roles, updateCurrent]);

  const removeCurrent = useCallback((idx: number) => {
    const next = currentSchedule.filter((_, i) => i !== idx);
    updateCurrent(next);
  }, [currentSchedule, updateCurrent]);

  // Códigos de vaga gerados automaticamente
  const positionCodes: string[] = [];
  for (const r of roles) {
    for (let i = 0; i < r.activeSlots; i++) {
      positionCodes.push(`${r.name} ${i + 1}`);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">2. Equipe e Grade Atual</h2>
        <p className="text-sm text-slate-500">
          Cadastre as funções, quantas vagas ativas cada uma tem e quantas pessoas são necessárias por nível de fluxo.
        </p>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Funções e vagas</h3>
        <div className="space-y-3">
          {roles.map((r, idx) => (
            <div key={r.id} className="bg-white p-4 rounded-lg border border-slate-200">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-xs font-bold text-slate-400 uppercase">Função #{idx + 1}</span>
                <button
                  onClick={() => removeRole(r.id)}
                  className="text-xs text-red-500 hover:text-red-700 ml-auto"
                >
                  Excluir
                </button>
              </div>
              <div className="grid md:grid-cols-4 gap-3">
                <div>
                  <label htmlFor={`input-roleName-${idx}`} className="block text-xs font-medium text-slate-500 mb-1">Nome da função</label>
                  <input
                    id={`input-roleName-${idx}`}
                    value={r.name}
                    onChange={(e) => {
                      const next = [...roles];
                      next[idx] = { ...next[idx], name: e.target.value };
                      updateRoles(next);
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm"
                  />
                </div>
                <div>
                  <label htmlFor={`input-activeSlots-${idx}`} className="block text-xs font-medium text-slate-500 mb-1">Vagas ativas</label>
                  <input
                    id={`input-activeSlots-${idx}`}
                    type="number"
                    value={r.activeSlots}
                    onChange={(e) => {
                      const next = [...roles];
                      next[idx] = { ...next[idx], activeSlots: Math.max(1, Number(e.target.value) || 1) };
                      updateRoles(next);
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm"
                  />
                </div>
                <div>
                  <label htmlFor={`input-salary-${idx}`} className="block text-xs font-medium text-slate-500 mb-1">Salário base médio (R$/mês)</label>
                  <input
                    id={`input-salary-${idx}`}
                    type="number"
                    value={r.avgMonthlyBaseSalaryCents / 100}
                    onChange={(e) => {
                      const next = [...roles];
                      next[idx] = { ...next[idx], avgMonthlyBaseSalaryCents: Math.round((Number(e.target.value) || 0) * 100) };
                      updateRoles(next);
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm"
                  />
                </div>
              </div>

              <div className="mt-3">
                <label className="block text-xs font-medium text-slate-500 mb-2">Equipe mínima por nível de fluxo</label>
                <div className="flex gap-3">
                  {['low', 'medium', 'high'].map((level) => {
                    const label = level === 'low' ? 'Baixo' : level === 'medium' ? 'Médio' : 'Alto';
                    return (
                      <div key={level} className="flex-1">
                        <div className="text-xs text-slate-400 mb-1">{label}</div>
                        <input
                          type="number"
                          value={(r.headcountByTraffic as Record<string, number>)[level]}
                          onChange={(e) => {
                            const next = [...roles];
                            next[idx] = {
                              ...next[idx],
                              headcountByTraffic: { ...next[idx].headcountByTraffic, [level]: Math.max(0, Number(e.target.value) || 0) },
                            };
                            updateRoles(next);
                          }}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
        <button
          onClick={addRole}
          className="mt-3 text-xs bg-indigo-100 text-indigo-700 px-3 py-1.5 rounded hover:bg-indigo-200 transition"
        >
          + Adicionar função
        </button>
      </div>

      <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-3 mb-4">
        <h4 className="text-xs font-semibold text-indigo-800 mb-1 uppercase tracking-wide">Códigos de vaga gerados</h4>
        <p className="text-sm text-slate-700">
          {positionCodes.length > 0 ? positionCodes.join(' · ') : 'Nenhuma vaga cadastrada ainda.'}
        </p>
      </div>

      <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-700">Grade atual de trabalho e folgas</h3>
          <button
            onClick={addCurrentShift}
            className="text-xs bg-indigo-100 text-indigo-700 px-3 py-1.5 rounded hover:bg-indigo-200"
          >
            + Turno atual
          </button>
        </div>
        <div className="space-y-2">
          {currentSchedule.map((s, idx) => {
            return (
              <div key={s.slotCode || idx} className="flex items-center gap-2 p-2 bg-white rounded border border-slate-200">
                <input
                  value={s.slotCode}
                  onChange={(e) => {
                    const next = [...currentSchedule];
                    next[idx] = { ...next[idx], slotCode: e.target.value };
                    updateCurrent(next);
                  }}
                  className="flex-1 px-2 py-1 border border-slate-300 rounded text-sm"
                  placeholder="Código do turno"
                />
                <select
                  value={s.roleId}
                  onChange={(e) => {
                    const next = [...currentSchedule];
                    next[idx] = { ...next[idx], roleId: e.target.value };
                    updateCurrent(next);
                  }}
                  className="px-2 py-1 border border-slate-300 rounded text-sm bg-white"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
                <div className="flex gap-1">
                  {WEEKDAYS.map((wd) => {
                    const isWorked = s.workedWeekdays.includes(wd);
                    return (
                      <button
                        key={wd}
                        onClick={() => {
                          const next = [...currentSchedule];
                          const days = new Set(next[idx]!.workedWeekdays);
                          if (days.has(wd)) days.delete(wd); else days.add(wd);
                          next[idx] = { ...next[idx], workedWeekdays: [...days] as Weekday[] };
                          updateCurrent(next);
                        }}
                        className={`w-5 h-5 rounded text-xs ${isWorked ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'}`}
                      >
                        {weekdayName(wd, true)}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="time"
                  value={hhmm(s.startMinute)}
                  onChange={(e) => {
                    const next = [...currentSchedule];
                    const parts = e.target.value.split(':').map(Number);
                    next[idx] = { ...next[idx], startMinute: parts[0] * 60 + parts[1] };
                    updateCurrent(next);
                  }}
                  className="w-16 px-1.5 py-1 border border-slate-300 rounded text-xs"
                />
                <span className="text-xs text-slate-400 mx-1">–</span>
                <input
                  type="time"
                  value={hhmm(s.endMinute)}
                  onChange={(e) => {
                    const next = [...currentSchedule];
                    const parts = e.target.value.split(':').map(Number);
                    next[idx] = { ...next[idx], endMinute: parts[0] * 60 + parts[1] };
                    updateCurrent(next);
                  }}
                  className="w-16 px-1.5 py-1 border border-slate-300 rounded text-xs"
                />
                <button
                  onClick={() => removeCurrent(idx)}
                  className="text-xs text-red-500 hover:text-red-700"
                >
                  🗑️
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={() => setShowExceptions(!showExceptions)}
            className="flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-indigo-600"
          >
            {showExceptions ? '▲' : '▼'} Exceções de slot (polivalência, turno fixo, ausência)
          </button>
        </div>
        {showExceptions && (
          <div className="space-y-3 pt-3">
            <p className="text-xs text-slate-500 mb-2">
              Opcional: informe exceções para turnos específicos da grade atual (ex.: um caixa que só trabalha fixo das 12h às 20h, ou está indisponível某 horario).
            </p>
            <div className="text-xs text-slate-400 italic">
              Funcionalidade de exceções avançada será aplicada automaticamente na geração da escala.
            </div>
          </div>
        )}
      </div>

      <div className="text-right">
        <button
          onClick={() => {
            // Salvar já é feito imediatamente via updateRoles/updateCurrent.
            // Este botão mantém compatibilidade com fluxos existentes.
          }}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium shadow-sm transition"
        >
          Salvar equipe e grade
        </button>
      </div>
    </div>
  );
}
