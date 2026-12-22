'use client';

import { useState } from 'react';
import type { AccountMode } from '../engine/intake';
import { accountModeLabel } from '../lib/format';

interface ModeSelectorProps {
  mode: AccountMode;
  onChange: (m: AccountMode) => void;
}

export function ModeSelector({ mode, onChange }: ModeSelectorProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition"
      >
        <span className="w-5 h-5 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs">
          {mode === 'business_owner' ? '1' : 'M'}
        </span>
        <span>{accountModeLabel(mode)}</span>
        <svg
          className="w-4 h-4 ml-1 text-slate-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 mt-2 w-56 bg-white border border-slate-200 rounded-lg shadow-lg py-2">
          <button
            onClick={() => {
              onChange('business_owner');
              setOpen(false);
            }}
            className={`w-full text-left px-4 py-2 text-sm ${mode === 'business_owner' ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            🏢 Empresário (Minha Empresa)
          </button>
          <button
            onClick={() => {
              onChange('accountant_partner');
              setOpen(false);
            }}
            className={`w-full text-left px-4 py-2 text-sm ${mode === 'accountant_partner' ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            📊 Escritório de Contabilidade (Múltiplos CNPJs)
          </button>
        </div>
      )}
    </div>
  );
}
