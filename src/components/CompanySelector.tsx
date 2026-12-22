'use client';

import { useState } from 'react';
import type { Company } from '../hooks/useCompanies';

interface CompanySelectorProps {
  companies: Company[];
  activeCompany: Company | null;
  activeId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete?: (id: string) => void;
  disabled?: boolean;
}

export function CompanySelector({
  companies,
  activeCompany,
  activeId,
  onSelect,
  onCreate,
  onDelete,
  disabled = false,
}: CompanySelectorProps) {
  const [deleteOpen, setDeleteOpen] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-3">
      <select
        disabled={disabled}
        value={activeId ?? ''}
        onChange={(e) => onSelect(e.target.value)}
        className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
      >
        <option value="">Selecionar empresa…</option>
        {companies.map((c) => (
          <option key={c.id} value={c.id}>
            {c.alias}{c.cnpj ? ` (${c.cnpj})` : ''}
          </option>
        ))}
      </select>
      {activeCompany && onDelete && deleteOpen === activeCompany.id && (
        <div className="flex items-center gap-2">
          <p className="text-xs text-slate-600">Excluir esta empresa?</p>
          <button
            onClick={() => {
              onDelete!(activeCompany.id);
              setDeleteOpen(null);
            }}
            className="px-2 py-1 text-xs bg-red-50 text-red-600 border border-red-200 rounded hover:bg-red-100"
          >
            Sim
          </button>
          <button
            onClick={() => setDeleteOpen(null)}
            className="px-2 py-1 text-xs text-slate-500 hover:text-slate-700"
          >
            Não
          </button>
        </div>
      )}
      {activeCompany && onDelete && deleteOpen !== activeCompany.id && (
        <button
          onClick={() => setDeleteOpen(activeCompany.id)}
          className="px-2 py-1 text-xs text-red-500 hover:bg-red-50 rounded"
          title="Excluir empresa"
        >
          🗑️
        </button>
      )}
      <button
        onClick={onCreate}
        disabled={disabled}
        className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm rounded-lg shadow-sm transition"
      >
        + Nova Empresa
      </button>
    </div>
  );
}
