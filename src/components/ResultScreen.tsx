'use client';

import { useState } from 'react';
import type { ScheduleIntake } from '../engine/intake';
import type { ScheduleResult } from '../engine/scheduler';
import { money, hoursMinutes, weekdayName, hhmm } from '../lib/format';
import { WeeklyGrid } from './WeeklyGrid';
import { FreemiumModal } from './FreemiumModal';

function trafficLabel(level: string): string {
  const map: Record<string, string> = { low: 'Baixo', medium: 'Médio', high: 'Alto' };
  return map[level] ?? level;
}

export function ResultScreen({ intake, result, onRegenerate, onExport }: ResultScreenProps) {
  const [showExportFreemium, setShowExportFreemium] = useState(false);
  const isPro = (window as any).__pro_active === true;

  const handlePrint = () => {
    if (!isPro) {
      setShowExportFreemium(true);
      return;
    }
    window.print();
  };

  const handleExport = () => {
    if (!isPro) {
      setShowExportFreemium(true);
      return;
    }
    onExport();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Escala 5x2 Gerada</h1>
          <p className="text-slate-500 text-sm">{intake.companyAlias} · {intake.effectiveStartDate}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onRegenerate}
            className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            Recomeçar
          </button>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h2 className="text-sm font-semibold text-blue-800 mb-2">Resumo legal da EC 141/2026</h2>
        <div className="grid md:grid-cols-4 gap-3 text-sm">
          <div>
            <div className="text-xs text-blue-600">Teto semanal</div>
            <div className="font-semibold text-slate-900">{result.rule.weeklyCapMinutes / 60}h ({result.rule.weeklyCapMinutes} min)</div>
          </div>
          <div>
            <div className="text-xs text-blue-600">Folgas semanais</div>
            <div className="font-semibold text-slate-900">{result.rule.weeklyDaysOff} x 24h</div>
          </div>
          <div>
            <div className="text-xs text-blue-600">Divisor salarial</div>
            <div className="font-semibold text-slate-900">{result.rule.divisor}</div>
          </div>
          <div>
            <div className="text-xs text-blue-600">Intervalo entre jornadas</div>
            <div className="font-semibold text-slate-900">11h (660 min)</div>
          </div>
        </div>
        <p className="mt-3 text-xs text-blue-600">
          Esta e uma estimativa gerencial. Nao substitui convencao coletiva ou parecer juridico trabalhista.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-4">Diagnistico Antes vs. Depois</h2>
        <div className="grid md:grid-cols-3 gap-4 mb-6">
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-100">
            <div className="text-xs text-slate-500 uppercase tracking-wider">Custo atual (mes)</div>
            <div className="text-lg font-bold text-slate-900">{money(result.comparison.currentMonthlyCostCents)}</div>
          </div>
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-100">
            <div className="text-xs text-slate-500 uppercase tracking-wider">Custo nova escala (mes)</div>
            <div className="text-lg font-bold text-slate-900">{money(result.comparison.newMonthlyCostCents)}</div>
          </div>
          <div className="p-4 bg-green-50 rounded-lg border border-green-100">
            <div className="text-xs text-green-700 uppercase tracking-wider">Economia estimada</div>
            <div className="text-lg font-bold text-green-700">{money(result.comparison.monthlySavingsCents)}</div>
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between items-center p-2 bg-slate-50 rounded">
            <span className="text-slate-600">Horas extras evitadas (semana)</span>
            <span className="font-mono text-slate-900">{hoursMinutes(result.comparison.overtimeAvoidedMinutes)}</span>
          </div>
          <div className="flex justify-between items-center p-2 bg-slate-50 rounded">
            <span className="text-slate-600">Diferenca de carga semanal</span>
            <span className={`font-mono text-slate-900 ${result.comparison.minutesDifference >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {result.comparison.minutesDifference >= 0 ? '+' : ''}{hoursMinutes(result.comparison.minutesDifference)}
            </span>
          </div>
        </div>

        {result.comparison.legalIrregularitiesFixed.length > 0 && (
          <div className="mt-4 p-3 bg-amber-50 border border-amber-100 rounded-lg">
            <h3 className="text-xs font-semibold text-amber-800 mb-2">Irregularidades legais corrigidas</h3>
            <ul className="text-sm text-amber-700 space-y-1 list-disc list-inside">
              {result.comparison.legalIrregularitiesFixed.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 overflow-x-hidden max-w-full">
        <h2 className="text-sm font-semibold text-slate-900 mb-4">Grade semanal por vaga</h2>
        <div className="overflow-x-auto">
          <WeeklyGrid workers={result.workers} />
        </div>
      </div>

      {result.gaps.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <h2 className="text-sm font-semibold text-amber-800 mb-3">Deficit de cobertura detectado</h2>
          <p className="text-sm text-amber-700 mb-4">
            Algumas faixas de tráfego nao estao cobertas pelo numero minimo de pessoas dentro da lei.
          </p>
          <div className="space-y-2">
            {result.gaps.map((gap, i) => (
              <div key={i} className="flex items-center justify-between p-2 bg-white rounded border border-amber-100">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    {weekdayName(gap.weekday)} {hhmm(gap.startMinute)} - {hhmm(gap.endMinute)}
                  </div>
                  <div className="text-xs text-slate-500">
                    {gap.roleName} - falta {gap.deficitHeadcount} pessoa(s)
                  </div>
                </div>
                <span className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded">{trafficLabel(gap.bandLevel)}</span>
              </div>
            ))}
          </div>

          <h3 className="mt-5 text-sm font-semibold text-amber-800">Hora Extra vs. Contratar Nova Vaga</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="text-left">
                  <th className="pb-2 text-xs text-amber-600">Funcao</th>
                  <th className="pb-2 text-xs text-amber-600">Deficit/semana</th>
                  <th className="pb-2 text-xs text-amber-600">Custo hora extra/mes</th>
                  <th className="pb-2 text-xs text-amber-600">Custo nova vaga/mes</th>
                  <th className="pb-2 text-xs text-amber-600">Recomendacao</th>
                  <th className="pb-2 text-xs text-amber-600">Economia se contratar</th>
                </tr>
              </thead>
              <tbody>
                {result.hireVsOvertime.map((opt, i) => (
                  <tr key={i} className="border-t border-amber-100">
                    <td className="py-2 text-slate-800">{opt.roleName}</td>
                    <td className="py-2">{hoursMinutes(opt.gapMinutesPerWeek)}</td>
                    <td className="py-2">{money(opt.overtimeMonthlyCostCents)}</td>
                    <td className="py-2">{money(opt.hireMonthlyCostCents)}</td>
                    <td className="py-2">
                      <span className={`px-2 py-0.5 rounded text-xs ${opt.recommendation === 'hire' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
                        {opt.recommendation === 'hire' ? 'Contratar' : 'Hora extra'}
                      </span>
                    </td>
                    <td className="py-2 text-slate-600">{money(opt.monthlySavingsIfHiredCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={handlePrint}
          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium transition"
        >
          Imprimir / Salvar PDF
        </button>
        <button
          onClick={handleExport}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium shadow-sm transition"
        >
          Copiar Resumo para WhatsApp
        </button>
        <button
          onClick={handleExport}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium shadow-sm transition"
        >
          Exportar CSV para Contabilidade/eSocial
        </button>
      </div>

      {showExportFreemium && (
        <FreemiumModal
          onClose={() => setShowExportFreemium(false)}
          onActivatePro={() => {
            setShowExportFreemium(false);
            (window as any).__pro_active = true;
          }}
        />
      )}
    </div>
  );
}

interface ResultScreenProps {
  intake: ScheduleIntake;
  result: ScheduleResult;
  onRegenerate: () => void;
  onExport: () => void;
}
