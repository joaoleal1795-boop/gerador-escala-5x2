'use client';

import type { Weekday } from '../engine/intake';
import type { WorkerSchedule } from '../engine/scheduler';
import { hhmm, weekdayName } from '../lib/format';

interface WeeklyGridProps {
  workers: WorkerSchedule[];
}

const DAYS: Weekday[] = [1, 2, 3, 4, 5, 0, 6]; // Seg..Dom

export function WeeklyGrid({ workers }: WeeklyGridProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="bg-slate-100">
            <th className="px-3 py-3 text-left text-xs font-semibold text-slate-600 border-b border-slate-200">Vaga / Função</th>
            {DAYS.map((wd) => (
              <th key={wd} className="px-3 py-3 text-center text-xs font-semibold text-slate-600 border-b border-slate-200">
                {weekdayName(wd, true)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {workers.map((worker) => (
            <tr key={worker.positionCode} className="border-b border-slate-100 hover:bg-slate-50">
              <td className="px-3 py-2 text-sm font-medium text-slate-800 border-r border-slate-200">
                <div className="font-medium">{worker.positionCode}</div>
                <div className="text-xs text-slate-500">{worker.roleName}</div>
                <div className="text-xs text-slate-400 mt-1">
                  {hoursMinutes(worker.totalEffectiveMinutes)}/semana
                </div>
              </td>
              {DAYS.map((wd) => {
                const dayShifts = worker.shifts.filter((s) => s.weekday === wd);
                const isDayOff = worker.daysOff.includes(wd);
                if (isDayOff) {
                  return (
                    <td key={wd} className="px-3 py-2 text-center border-r border-slate-200 bg-slate-100">
                      <span className="text-xs text-slate-400">Folga</span>
                    </td>
                  );
                }
                if (dayShifts.length === 0) {
                  return (
                    <td key={wd} className="px-3 py-2 text-center border-r border-slate-200 text-slate-400 text-xs">
                      —
                    </td>
                  );
                }
                // Mostra o(s) turno(s) do dia (geralmente um)
                return (
                  <td key={wd} className="px-3 py-2 border-r border-slate-200">
                    {dayShifts.map((s, i) => (
                      <div key={i} className="mb-1 last:mb-0 bg-indigo-600 text-white rounded px-2 py-1 text-xs">
                        {hhmm(s.startMinute)} – {hhmm(s.endMinute)}
                        {s.breakMinutes > 0 ? ` (−${s.breakMinutes}min)` : ''}
                      </div>
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function hoursMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}
