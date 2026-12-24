'use client';

import { useState, useCallback, useRef } from 'react';
import type { ScheduleIntake } from '../engine/intake';
import { AssistantStep1 } from './AssistantStep1';
import { AssistantStep2 } from './AssistantStep2';
import { AssistantStep3 } from './AssistantStep3';
import { ResultScreen } from './ResultScreen';
import { FreemiumModal } from './FreemiumModal';

type Step = 1 | 2 | 3 | 'result';

interface AssistantProps {
  initialIntake: ScheduleIntake;
  onSave: (intake: ScheduleIntake) => void;
  onGenerate: (intake: ScheduleIntake) => void;
  result: any | null;
  onRegenerate: () => void;
  onExport: () => void;
}

export function Assistant({
  initialIntake,
  onSave,
  onGenerate,
  result,
  onRegenerate,
  onExport,
}: AssistantProps) {
  const [step, setStep] = useState<Step>(1);
  const [intake, setIntake] = useState<ScheduleIntake>(initialIntake);
  const [showFreemium, setShowFreemium] = useState(false);

  // Mantém uma referência ao intake mais recente para evitar problemas de fechamento
  const intakeRef = useRef(intake);
  intakeRef.current = intake;

  const goTo = useCallback((s: Step) => setStep(s), []);

  const handleChange = useCallback(
    (field: keyof ScheduleIntake, value: any) => {
      setIntake((prev) => ({ ...prev, [field]: value }));
      onSave({ ...intakeRef.current, [field]: value });
    },
    [onSave, intakeRef]
  );

  const handleGenerate = useCallback(() => {
    const totalSlots = intakeRef.current.roles.reduce((s, r) => s + (r.activeSlots || 0), 0);
    if (totalSlots > 3) {
      setShowFreemium(true);
      return;
    }
    setStep('result');
    onGenerate(intakeRef.current);
  }, [intakeRef, onGenerate]);

  const handleSaveStep = useCallback(() => {
    // As mudanças já são salvas individualmente via onChange nos passos anteriores.
    // Nada a fazer aqui além de garantir que o estado esteja sincronizado.
  }, []);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {step === 1 && (
        <AssistantStep1 intake={intake} onChange={handleChange} />
      )}
      {step === 2 && (
        <AssistantStep2
          intake={intake}
          onChange={handleChange}
          onNext={() => {
            handleSaveStep();
            goTo(3);
          }}
          onBack={() => goTo(1)}
        />
      )}
      {step === 3 && (
        <AssistantStep3 intake={intake} onChange={handleChange} onGenerate={handleGenerate} />
      )}
      {step === 'result' && result && (
        <ResultScreen
          intake={intake}
          result={result}
          onRegenerate={onRegenerate}
          onExport={onExport}
        />
      )}

      {!result && step !== 2 && (
        <div className="flex gap-3 justify-between mt-4">
          {Number(step) > 1 && (
            <button
              onClick={() => goTo((step as number) - 1 as Step)}
              className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              ← Voltar
            </button>
          )}
          {Number(step) < 3 ? (
            <button
              onClick={() => {
                handleSaveStep();
                goTo(((step as number) + 1) as Step);
              }}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium shadow-sm transition"
            >
              Próximo →
            </button>
          ) : (
            <>
              <button
                onClick={() => goTo(1)}
                className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
              >
                Recomeçar
              </button>
            </>
          )}
        </div>
      )}

      {showFreemium && (
        <FreemiumModal
          onClose={() => setShowFreemium(false)}
          onActivatePro={() => {
            setShowFreemium(false);
            (window as any).__pro_active = true;
            setStep('result');
            if (step === 'result' && result) {
              // libera exportação
            } else {
              // permite gerar mesmo acima de 3 vagas (modo pro de teste)
              onGenerate(intakeRef.current);
            }
          }}
        />
      )}
    </div>
  );
}
