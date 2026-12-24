'use client';

import { useState, useCallback } from 'react';
import type { ScheduleIntake } from './engine/intake';
import { generateOptimalSchedule } from './engine/scheduler';
import { useCompanies, DEFAULT_INTAKE } from './hooks/useCompanies';
import { ModeSelector } from './components/ModeSelector';
import { CompanySelector } from './components/CompanySelector';
import { Assistant } from './components/Assistant';
import { PromptModal } from './components/PromptModal';

export default function App() {
  const {
    mode,
    setMode,
    companies,
    activeCompany,
    activeId,
    setActiveId,
    createCompany,
    updateIntake,
    saveResult,
    deleteCompany,
  } = useCompanies();

  const [result, setResult] = useState<any>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const handleSaveIntake = useCallback(
    (intake: ScheduleIntake) => {
      if (activeId) updateIntake(intake);
      setResult(null);
    },
    [activeId, updateIntake]
  );

  const handleGenerate = useCallback((intake: ScheduleIntake) => {
    try {
      const res = generateOptimalSchedule(intake);
      if (activeId) saveResult(res);
      setResult(res);
    } catch (e) {
      alert('Erro ao gerar escala: ' + (e as Error).message);
    }
  }, [activeId, saveResult]);

  const handleCreateCompany = useCallback(() => {
    setShowCreateModal(true);
  }, [createCompany]);

  const handleCreateModalSubmit = useCallback(
    (values: Record<string, string>) => {
      const alias = values['Nome/apelido da empresa']?.trim();
      if (!alias) return;
      const cnpj = values['CNPJ (opcional)']?.trim() || undefined;
      createCompany(alias, cnpj);
      setResult(null);
      setShowCreateModal(false);
    },
    [createCompany]
  );

  if (!activeId || companies.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 p-8 overflow-x-hidden max-w-full">
        <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
          <ModeSelector mode={mode} onChange={setMode} />
          <div className="mt-8">
            <h1 className="text-2xl font-bold text-slate-900 mb-2">Gerador de Escala 5×2</h1>
            <p className="text-slate-500 mb-6">
              Cadastre sua empresa para começar. No modo contabilidade, você pode gerenciar vários CNPJs.
            </p>
            <button
              onClick={handleCreateCompany}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-lg font-medium shadow-sm transition"
            >
            + Cadastrar primeira empresa
            </button>
          </div>
        </div>

        <PromptModal
          open={showCreateModal}
          title="Nova empresa"
          fields={[
            { label: 'Nome/apelido da empresa', placeholder: 'Ex.: Minha Loja LTDA', initialValue: '' },
            { label: 'CNPJ (opcional)', placeholder: '00.000.000/0000-00', type: 'text', initialValue: '' },
          ]}
          onSubmit={handleCreateModalSubmit}
          onCancel={() => setShowCreateModal(false)}
          submitLabel="Cadastrar"
        />
      </div>
    );
  }

  const activeIntake = activeCompany?.intake ?? DEFAULT_INTAKE;

  return (
    <div className="min-h-screen bg-slate-50 overflow-x-hidden max-w-full">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white text-lg font-bold">
              5×2
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900">Gerador de Escala 5×2</h1>
              <p className="text-xs text-slate-500">
                {activeCompany?.alias} {activeCompany?.cnpj ? `· ${activeCompany.cnpj}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <ModeSelector mode={mode} onChange={setMode} />
            <CompanySelector
              companies={companies}
              activeCompany={activeCompany}
              activeId={activeId}
              onSelect={setActiveId}
              onCreate={handleCreateCompany}
              onDelete={deleteCompany}
            />
            <button
              onClick={() => {
                setResult(null);
                if (activeId) updateIntake({ ...activeIntake, companyAlias: activeCompany!.alias });
              }}
              className="px-3 py-2 text-xs bg-indigo-100 text-indigo-700 rounded hover:bg-indigo-200 transition"
            >
              Novo intake
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        <Assistant
          initialIntake={activeIntake}
          onSave={handleSaveIntake}
          onGenerate={handleGenerate}
          result={result}
          onRegenerate={() => setResult(null)}
          onExport={() => {
            alert('Exportação liberada no modo Pro de teste. (simulação local sem backend)');
          }}
        />
      </main>

      <PromptModal
        open={showCreateModal}
        title="Nova empresa"
        fields={[
          { label: 'Nome/apelido da empresa', placeholder: 'Ex.: Minha Loja LTDA', initialValue: '' },
          { label: 'CNPJ (opcional)', placeholder: '00.000.000/0000-00', type: 'text', initialValue: '' },
        ]}
        onSubmit={handleCreateModalSubmit}
        onCancel={() => setShowCreateModal(false)}
        submitLabel="Cadastrar"
      />
    </div>
  );
}
