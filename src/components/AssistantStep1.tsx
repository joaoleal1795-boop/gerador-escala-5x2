'use client';

import { useState, useCallback, useEffect } from 'react';
import type {
  ScheduleIntake,
  Weekday,
  TrafficLevel,
  TimeWindow,
  TrafficBand,
} from '../engine/intake';
import { hhmm, weekdayName } from '../lib/format';

const WEEKDAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

interface AssistantStep1Props {
  intake: ScheduleIntake;
  onChange: (field: keyof ScheduleIntake, value: any) => void;
}

interface DayWindow {
  open: string; // HH:MM
  close: string; // HH:MM
}

interface DayBand {
  start: string;
  end: string;
  level: TrafficLevel;
}

export function AssistantStep1({ intake, onChange }: AssistantStep1Props) {
  const [windows, setWindows] = useState<Record<number, DayWindow>>({});
  const [bands, setBands] = useState<Record<number, DayBand[]>>({});

  // Inicializa a partir do intake existente, se houver.
  useEffect(() => {
    const w: Record<number, DayWindow> = {};
    const b: Record<number, DayBand[]> = {};
    for (const wd of WEEKDAYS) {
      const win = intake.operatingWindows.find((x) => x.weekday === wd);
      if (win) w[wd] = { open: hhmm(win.openMinute), close: hhmm(win.closeMinute) };
      const dayBands = intake.trafficBands.filter((x) => x.weekday === wd);
      if (dayBands.length) {
        b[wd] = dayBands.map((x) => ({
          start: hhmm(x.startMinute),
          end: hhmm(x.endMinute),
          level: x.level,
        }));
      } else {
        // padrão: um bloco médio cobrindo a janela
        if (win) b[wd] = [{ start: hhmm(win.openMinute), end: hhmm(win.closeMinute), level: 'medium' }];
      }
    }
    setWindows(w);
    setBands(b);
  }, [intake]);

  const saveWindows = useCallback(() => {
    const arr: TimeWindow[] = [];
    for (const wd of WEEKDAYS) {
      const win = windows[wd];
      if (!win || !win.open || !win.close) continue;
      const o = win.open.split(':').map(Number);
      const c = win.close.split(':').map(Number);
      arr.push({ weekday: wd as Weekday, openMinute: o[0] * 60 + o[1], closeMinute: c[0] * 60 + c[1] });
    }
    onChange('operatingWindows', arr);
  }, [windows, onChange]);

  const saveBands = useCallback(() => {
    const arr: TrafficBand[] = [];
    for (const wd of WEEKDAYS) {
      const dayBands = bands[wd] ?? [];
      for (const bd of dayBands) {
        if (!bd.start || !bd.end) continue;
        const s = bd.start.split(':').map(Number);
        const e = bd.end.split(':').map(Number);
        arr.push({
          weekday: wd as Weekday,
          startMinute: s[0] * 60 + s[1],
          endMinute: e[0] * 60 + e[1],
          level: bd.level,
        });
      }
    }
    onChange('trafficBands', arr);
  }, [bands, onChange]);

  const copyMondayToOthers = useCallback(() => {
    const monWin = windows[1];
    const monBands = bands[1] ?? [];
    const nw: Record<number, DayWindow> = { ...windows };
    const nb: Record<number, DayBand[]> = { ...bands };
    for (const wd of WEEKDAYS) {
      if (wd === 1) continue;
      if (monWin) nw[wd] = { ...monWin };
      nb[wd] = monBands.map((b) => ({ ...b }));
    }
    setWindows(nw);
    setBands(nb);
    saveWindows();
    saveBands();
  }, [windows, bands, saveWindows, saveBands]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">1. Operação e Fluxo</h2>
        <p className="text-sm text-slate-500">
          Informe a atividade do estabelecimento, os dias e horários de funcionamento e as faixas de movimento.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="input-businessActivity" className="block text-sm font-medium text-slate-700 mb-1">Tipo de comércio / atividade</label>
          <textarea
            id="input-businessActivity"
            value={intake.businessActivity}
            onChange={(e) => onChange('businessActivity', e.target.value)}
            placeholder="Ex.: mercearia, loja de roupas, padaria, clínica…"
            className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
            rows={2}
          />
        </div>
      </div>

      <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-700">Dias e horários de funcionamento</h3>
          <button
            onClick={copyMondayToOthers}
            className="text-xs bg-indigo-100 text-indigo-700 px-3 py-1.5 rounded hover:bg-indigo-200 transition"
            disabled={!windows[1]}
          >
            📋 Copiar segunda-feira para os outros dias
          </button>
        </div>

        <div className="space-y-3">
          {WEEKDAYS.map((wd) => {
            const win = windows[wd] || { open: '08:00', close: '18:00' };
            return (
              <div key={wd} className="flex items-center gap-3 p-3 bg-white rounded-lg border border-slate-200">
                <span className="w-20 text-sm font-medium text-slate-600">{weekdayName(wd)}</span>
                <input
                  type="time"
                  value={win.open}
                  onChange={(e) => setWindows({ ...windows, [wd]: { ...win, open: e.target.value } })}
                  className="flex-1 px-2 py-1.5 border border-slate-300 rounded text-sm"
                />
                <span className="text-xs text-slate-400">até</span>
                <input
                  type="time"
                  value={win.close}
                  onChange={(e) => setWindows({ ...windows, [wd]: { ...win, close: e.target.value } })}
                  className="flex-1 px-2 py-1.5 border border-slate-300 rounded text-sm"
                />
              </div>
            );
          })}
        </div>
      </div>

      <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">Faixas de fluxo de movimento (tráfego)</h3>
        <p className="text-xs text-slate-500 mb-3">
          Defina intervalos do dia com movimento baixo, médio ou alto. Isso determina quantas pessoas são necessárias em cada horário.
        </p>
        <div className="space-y-3">
          {WEEKDAYS.map((wd) => {
            const dayBands = bands[wd] ?? [{ start: '08:00', end: '18:00', level: 'medium' as TrafficLevel }];
            return (
              <div key={wd} className="p-3 bg-white rounded-lg border border-slate-200">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-bold text-slate-500 uppercase">{weekdayName(wd)}</span>
                  <button
                    onClick={() => {
                      const next = [...(dayBands ?? [])];
                      next.push({ start: '08:00', end: '12:00', level: 'medium' });
                      setBands({ ...bands, [wd]: next });
                    }}
                    className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded hover:bg-slate-200"
                  >
                    + Faixa
                  </button>
                </div>
                <div className="space-y-2">
                  {dayBands.map((bd, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="time"
                        value={bd.start}
                        onChange={(e) => {
                          const next = [...(dayBands ?? [])];
                          next[i] = { ...next[i], start: e.target.value };
                          setBands({ ...bands, [wd]: next });
                        }}
                        className="w-20 px-2 py-1.5 border border-slate-300 rounded text-sm"
                      />
                      <span className="text-xs text-slate-400">→</span>
                      <input
                        type="time"
                        value={bd.end}
                        onChange={(e) => {
                          const next = [...(dayBands ?? [])];
                          next[i] = { ...next[i], end: e.target.value };
                          setBands({ ...bands, [wd]: next });
                        }}
                        className="w-20 px-2 py-1.5 border border-slate-300 rounded text-sm"
                      />
                      <select
                        value={bd.level}
                        onChange={(e) => {
                          const next = [...(dayBands ?? [])];
                          next[i] = { ...next[i], level: e.target.value as TrafficLevel };
                          setBands({ ...bands, [wd]: next });
                        }}
                        className="px-2 py-1.5 border border-slate-300 rounded text-sm bg-white"
                      >
                        <option value="low">Baixo</option>
                        <option value="medium">Médio</option>
                        <option value="high">Alto</option>
                      </select>
                      <button
                        onClick={() => {
                          const next = [...(dayBands ?? [])];
                          next.splice(i, 1);
                          setBands({ ...bands, [wd]: next });
                        }}
                        className="text-xs text-red-500 hover:text-red-700"
                      >
                        🗑️
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="text-right">
        <button
          onClick={() => {
            saveWindows();
            saveBands();
          }}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium shadow-sm transition"
        >
          Salvar operação e fluxo
        </button>
      </div>
    </div>
  );
}
