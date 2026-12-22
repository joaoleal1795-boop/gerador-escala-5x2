import { useState } from 'react';
import { getLaborRuleForDate } from '../engine/laborRules';

export default function Home() {
  const [demoDate, setDemoDate] = useState('2026-12-15');
  const rule = getLaborRuleForDate(demoDate);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">
      <div className="max-w-2xl w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-indigo-600 flex items-center justify-center text-white text-xl">
            🗓️
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Gerador de Escala 5×2
          </h1>
        </div>

        <p className="text-slate-600 mb-8">
          Projeto web/PWA em TypeScript + Vite + React + Tailwind CSS.
          Motor de regras trabalhistas da EC 141/2026 carregado com sucesso.
        </p>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100">
            <h2 className="text-sm font-semibold text-indigo-700 uppercase tracking-wider mb-3">
              Stack carregada
            </h2>
            <ul className="text-sm text-slate-700 space-y-1 list-disc list-inside">
              <li>Vite + React 19 + TypeScript</li>
              <li>Tailwind CSS</li>
              <li>PWA-ready (manifest)</li>
              <li>Vitest + jsdom (testes)</li>
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-3">
              Motor de regras (EC 141/2026)
            </h2>
            <ul className="text-sm text-slate-700 space-y-1 list-disc list-inside">
              <li>
                Vigência{' '}
                <span className="font-mono">{rule.effectiveFrom}</span>{' '}
                {rule.effectiveTo ? ` até ${rule.effectiveTo}` : ' em diante'}
              </li>
              <li>Teto semanal: <span className="font-mono">{rule.weeklyCapMinutes} min</span></li>
              <li>Folgas semanais: <span className="font-mono">{rule.weeklyDaysOff}</span></li>
              <li>Divisor salarial: <span className="font-mono">{rule.divisor}</span></li>
              <li>Intervalo entre jornadas: <span className="font-mono">{rule.minRestBetweenShiftsMinutes} min</span></li>
            </ul>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-blue-50 border border-blue-100">
          <h2 className="text-sm font-semibold text-blue-800 uppercase tracking-wider mb-3">
            Demonstração do motor
          </h2>
          <p className="text-xs text-blue-600 mb-3">
            Escolha uma data para consultar a regra trabalhista vigente:
          </p>
          <div className="flex items-center gap-3">
            <input
              type="date"
              value={demoDate}
              onChange={(e) => setDemoDate(e.target.value)}
              className="px-3 py-2 text-sm border rounded-md bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
            />
            <span className="text-sm text-slate-600">
              → Teto: <span className="font-mono font-semibold">{rule.weeklyCapMinutes} min</span> |
              Folgas: <span className="font-mono font-semibold">{rule.weeklyDaysOff}</span> |
              Divisor: <span className="font-mono font-semibold">{rule.divisor}</span>
            </span>
          </div>
        </div>

        <p className="mt-8 text-xs text-slate-400 text-center">
          Primeira etapa: estrutura de pastas, src/engine/ e testes unitários.
          Telas do formulário e algoritmo de escala vem nas próximas etapas.
        </p>
      </div>
    </div>
  );
}
