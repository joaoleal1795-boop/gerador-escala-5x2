'use client';

import { useState, useCallback, useEffect } from 'react';
import type { ScheduleIntake } from '../engine/intake';
import { getLaborRuleForDate } from '../engine/laborRules';

interface AssistantStep3Props {
  intake: ScheduleIntake;
  onChange: (field: keyof ScheduleIntake, value: any) => void;
  onGenerate: (intake: ScheduleIntake) => void;
}

export function AssistantStep3({ intake, onChange, onGenerate }: AssistantStep3Props) {
  const [rule, setRule] = useState<any>(null);

  useEffect(() => {
    try {
      const r = getLaborRuleForDate(intake.effectiveStartDate);
      setRule(r);
    } catch {
      setRule(null);
    }
  }, [intake.effectiveStartDate]);

  const handleDateChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange('effectiveStartDate', val);
    try {
      setRule(getLaborRuleForDate(val));
    } catch {
      setRule(null);
    }
  }, [onChange]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">3. Vigência 5×2 e Regras de Folga</h2>
        <p className="text-sm text-slate-500">
          Defina a data de início da escala, preferência de folgas e regras de domingo.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="input-effectiveStartDate" className="block text-sm font-medium text-slate-700 mb-1">Data de início da escala</label>
          <input
            id="input-effectiveStartDate"
            type="date"
            value={intake.effectiveStartDate}
            onChange={handleDateChange}
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
        <div>
          <label htmlFor="input-breakMinutes" className="block text-sm font-medium text-slate-700 mb-1">Pausa intrajornada (minutos)</label>
          <input
            id="input-breakMinutes"
            type="number"
            value={intake.breakMinutes}
            onChange={(e) => onChange('breakMinutes', Math.max(0, Number(e.target.value) || 0))}
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
      </div>

      {rule && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-4">
          <h3 className="text-xs font-semibold text-indigo-800 uppercase tracking-wider mb-3">Regra legal vigente (EC 141/2026)</h3>
          <div className="grid md:grid-cols-4 gap-2 text-sm">
            <div>
              <div className="text-xs text-indigo-500">Teto semanal</div>
              <div className="font-semibold text-slate-900">{rule.weeklyCapMinutes / 60}h ({rule.weeklyCapMinutes} min)</div>
            </div>
            <div>
              <div className="text-xs text-indigo-500">Folgas semanais</div>
              <div className="font-semibold text-slate-900">{rule.weeklyDaysOff} de 24h</div>
            </div>
            <div>
              <div className="text-xs text-indigo-500">Divisor salarial</div>
              <div className="font-semibold text-slate-900">{rule.divisor}</div>
            </div>
            <div>
              <div className="text-xs text-indigo-500">Intervalo entre jornadas</div>
              <div className="font-semibold text-slate-900">11h (660 min)</div>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            ⚠️ Este cálculo é uma estimativa gerencial e não substitui a análise de convenção coletiva de trabalho ou parecer jurídico trabalhista.
          </p>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Preferência das 2 folgas semanais</label>
          <select
            value={intake.dayOffPreference}
            onChange={(e) => onChange('dayOffPreference', e.target.value as any)}
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            <option value="consecutive">Folgas seguidas (ex: sex+sáb)</option>
            <option value="split">Folgas separadas na semana</option>
            <option value="lowest_cost">Escolher menor custo</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Regra de domingos</label>
          <select
            value={intake.sundayRule}
            onChange={(e) => onChange('sundayRule', e.target.value as any)}
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            <option value="every_sunday">Todo domingo de folga</option>
            <option value="every_2_weeks">Um domingo a cada 2 semanas</option>
            <option value="every_3_weeks">Um domingo a cada 3 semanas</option>
            <option value="union_rule">Conforme convenção coletiva</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Limite de hora extra semanal (minutos)</label>
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={intake.maxOvertimeMinutesPerWeek}
            onChange={(e) => onChange('maxOvertimeMinutesPerWeek', Math.max(0, Number(e.target.value) || 0))}
            className="w-32 px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          />
          <span className="text-xs text-slate-500">padrão 0 = sem hora extra autorizada</span>
        </div>
      </div>

      <div className="text-right">
        <button
          onClick={() => onGenerate(intake)}
          className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium shadow-sm transition"
        >
          Gerar Escala 5×2
        </button>
      </div>
    </div>
  );
}
