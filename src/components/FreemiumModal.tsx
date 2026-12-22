'use client';

import { useState } from 'react';

interface FreemiumModalProps {
  onClose: () => void;
  onActivatePro: () => void;
}

export function FreemiumModal({ onClose, onActivatePro }: FreemiumModalProps) {
  const [selected, setSelected] = useState<'monthly' | 'yearly'>('monthly');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
      />
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 mx-4"
        role="dialog"
        aria-modal="true"
      >
        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-3">
            💎
          </div>
          <h2 className="text-xl font-bold text-slate-900">Recurso Pro</h2>
          <p className="text-slate-600 text-sm mt-1">
            Exportação e escala acima de 3 vagas exigem plano Pro.
          </p>
        </div>

        <div className="space-y-3 mb-6">
          {['monthly', 'yearly'].map((plan) => {
            const isMonthly = plan === 'monthly';
            const price = isMonthly ? '79' : '699';
            const label = isMonthly ? 'Mensal' : 'Anual';
            const sub = isMonthly ? '/mês' : '/ano';
            const popular = plan === 'yearly';
            return (
              <button
                key={plan}
                onClick={() => setSelected(plan as 'monthly' | 'yearly')}
                className={`w-full py-3 rounded-xl border flex items-center justify-between ${
                  selected === plan
                    ? 'border-indigo-600 bg-indigo-50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                } transition`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`font-semibold ${selected === plan ? 'text-indigo-700' : 'text-slate-900'}`}>
                      R$ {price},{isMonthly ? '00' : '00'}
                    </span>
                    <span className="text-xs text-slate-500">{label}{sub}</span>
                    {popular && (
                      <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">Mais popular</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {isMonthly ? 'Ideal para testar o gerador' : 'Melhor custo-benefício para o ano todo'}
                  </div>
                </div>
                {selected === plan && (
                  <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>

        <div className="space-y-3">
          <button
            onClick={onActivatePro}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-md transition"
          >
            Ativar modo Pro de teste
          </button>
          <button
            onClick={onClose}
            className="w-full py-3 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            Continuar no plano grátis
          </button>
        </div>

        <p className="mt-5 text-center text-xs text-slate-400">
          O modo Pro de teste libera exportação localmente durante os testes comerciais. Sem cobrança automática.
        </p>
      </div>
    </div>
  );
}
