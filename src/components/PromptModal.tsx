'use client';

import { useEffect, useState } from 'react';

interface PromptField {
  label: string;
  placeholder?: string;
  type?: 'text' | 'number' | 'tel' | 'email';
  initialValue?: string;
}

interface PromptModalProps {
  open: boolean;
  title: string;
  fields: PromptField[];
  onSubmit: (values: Record<string, string>) => void;
  onCancel: () => void;
  submitLabel?: string;
}

export function PromptModal({
  open,
  title,
  fields,
  onSubmit,
  onCancel,
  submitLabel = 'Salvar',
}: PromptModalProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [activeField, setActiveField] = useState<string | null>(null);

  useEffect(() => {
    if (open && fields.length > 0) {
      setActiveField(fields[0].label);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(values);
  };

  return (
    <>
      {open && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
            onClick={onCancel}
          />
          <div
            className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md p-6 bg-white rounded-2xl shadow-2xl border border-slate-200 text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-slate-900 mb-4">{title}</h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              {fields.map((field) => (
                <div key={field.label} className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 block">
                    {field.label}
                  </label>
                  <input
                    type={field.type ?? 'text'}
                    value={values[field.label] ?? ''}
                    onChange={(e) =>
                      setValues({ ...values, [field.label]: e.target.value })
                    }
                    onFocus={() => setActiveField(field.label)}
                    placeholder={field.placeholder ?? ''}
                    autoFocus={activeField === field.label}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none placeholder-slate-400"
                  />
                </div>
              ))}
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium shadow-sm transition"
                >
                  {submitLabel}
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </>
  );
}
