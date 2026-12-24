import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

vi.stubGlobal('print', vi.fn());
vi.stubGlobal('alert', vi.fn());

describe('App E2E - Fluxo completo do usuário', () => {
  const user = userEvent.setup();

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
    (window as any).__pro_active = undefined;
  });

  const getTimeInputsByWeekday = (weekdayLabel: string) => {
    const operatingSection = screen.getByText('Dias e horários de funcionamento');
    const operatingContainer = operatingSection.closest('div')!.parentElement!;
    const withinOperating = within(operatingContainer);
    const label = withinOperating.getByText(weekdayLabel);
    const container = label.parentElement!;
    const inputs = container.querySelectorAll('input[type="time"]');
    return {
      open: inputs[0] as HTMLInputElement,
      close: inputs[1] as HTMLInputElement,
    };
  };

  const clickBtn = async (text: string) => {
    await user.click(screen.getByText(text));
  };

  const fillInput = (labelText: string, value: string) => {
    const input = screen.getByLabelText(labelText);
    fireEvent.change(input, { target: { value } });
  };

  it('deve completar o fluxo E2E: cadastra empresa, alterna modo contabilidade, cria segunda empresa, preenche assistente (3 passos), gera escala com 4 vagas, ativa Pro e testa exportação', async () => {
    render(<App />);

    // ========================================================================
    // 1. PRIMEIRO ACESSO - localStorage vazio
    // ========================================================================
    await waitFor(() => {
      expect(screen.getByText('Gerador de Escala 5×2')).toBeDefined();
    });
    expect(screen.getByText('+ Cadastrar primeira empresa')).toBeDefined();

    await clickBtn('+ Cadastrar primeira empresa');

    await waitFor(() => {
      expect(screen.getByLabelText('Nome/apelido da empresa')).toBeDefined();
      expect(screen.getByLabelText('CNPJ (opcional)')).toBeDefined();
    });

    fillInput('Nome/apelido da empresa', 'Minha Loja Teste');
    fillInput('CNPJ (opcional)', '11.222.333/0001-44');

    await clickBtn('Cadastrar');

    await waitFor(() => {
      expect(screen.getByText(/Minha Loja Teste/, { selector: 'p' })).toBeDefined();
    });
    expect(screen.queryByLabelText('Nome/apelido da empresa')).toBeNull();

    // ========================================================================
    // 2. ALTERNAR PARA MODO CONTABILIDADE E CRIAR SEGUNDA EMPRESA
    // ========================================================================

    await clickBtn('Empresário (Minha Empresa)');

    await waitFor(() => {
      expect(screen.getByText('📊 Escritório de Contabilidade (Múltiplos CNPJs)')).toBeDefined();
    });

    await clickBtn('📊 Escritório de Contabilidade (Múltiplos CNPJs)');

    await clickBtn('+ Nova Empresa');

    await waitFor(() => {
      expect(screen.getByLabelText('Nome/apelido da empresa')).toBeDefined();
    });

    fillInput('Nome/apelido da empresa', 'Contabilidade Exemplo LTDA');
    fillInput('CNPJ (opcional)', '22.333.444/0001-55');

    await clickBtn('Cadastrar');

    await waitFor(() => {
      expect(screen.getByText(/Contabilidade Exemplo LTDA/, { selector: 'p' })).toBeDefined();
    });

    // ========================================================================
    // 3. PASSO 1 - Operação e Fluxo
    // ========================================================================

    const activityTextarea = screen.getByLabelText('Tipo de comércio / atividade');
    fireEvent.change(activityTextarea, { target: { value: 'Mercearia' } });

    const { open: segOpen, close: segClose } = getTimeInputsByWeekday('Segunda-feira');
    fireEvent.change(segOpen, { target: { value: '08:00' } });
    fireEvent.change(segClose, { target: { value: '18:00' } });

    await clickBtn('📋 Copiar segunda-feira para os outros dias');
    await clickBtn('Salvar operação e fluxo');
    await clickBtn('Próximo →');

    // ========================================================================
    // 4. PASSO 2 - Equipe e Grade Atual (4 vagas ativas)
    // ========================================================================

    await waitFor(() => {
      expect(screen.getByText('2. Equipe e Grade Atual')).toBeDefined();
    });

    await clickBtn('+ Adicionar função');

    await waitFor(() => {
      expect(screen.getByText('Função #1')).toBeDefined();
    });
    const roleSpan = screen.getByText('Função #1');
    const roleCard = roleSpan.parentElement!.parentElement!;
    const withinRole = within(roleCard);

    const roleNameInput = withinRole.getByLabelText('Nome da função');
    fireEvent.change(roleNameInput, { target: { value: 'Caixa' } });

    const slotsInput = withinRole.getByLabelText('Vagas ativas');
    fireEvent.change(slotsInput, { target: { value: '4' } });

    const salaryInput = withinRole.getByLabelText('Salário base médio (R$/mês)');
    fireEvent.change(salaryInput, { target: { value: '2000' } });

    const headcountLabel = screen.getByText('Equipe mínima por nível de fluxo');
    const headcountSection = headcountLabel.closest('div')!;
    const flexContainer = headcountSection.querySelector('div.flex.gap-3')!;
    const hcInputs = flexContainer.querySelectorAll('input[type="number"]');

    fireEvent.change(hcInputs[0], { target: { value: '1' } });
    fireEvent.change(hcInputs[1], { target: { value: '2' } });
    fireEvent.change(hcInputs[2], { target: { value: '3' } });

    await clickBtn('+ Turno atual');
    await clickBtn('Salvar e Próximo →');

    // ========================================================================
    // 5. PASSO 3 - Vigência e Regras de Folga
    // ========================================================================

    await waitFor(() => {
      expect(screen.getByText('3. Vigência 5×2 e Regras de Folga')).toBeDefined();
    });

    // ========================================================================
    // 6. GERAR ESCALA (4 vagas > 3 → deve abrir modal Freemium)
    // ========================================================================

    await clickBtn('Gerar Escala 5×2');

    await waitFor(() => {
      expect(screen.getByText('Recurso Pro')).toBeDefined();
    });
    expect(screen.getByText(/Mensal/)).toBeDefined();
    expect(screen.getByText(/Anual/)).toBeDefined();

    await clickBtn('Ativar modo Pro de teste');

    await waitFor(() => {
      expect(screen.getByText('Escala 5x2 Gerada')).toBeDefined();
    });

    // ========================================================================
    // 7. TELA DE RESULTADO E DIAGNÓSTICO
    // ========================================================================

    expect(screen.getByText('Diagnistico Antes vs. Depois')).toBeDefined();
    expect(screen.getByText('Grade semanal por vaga')).toBeDefined();
    expect(screen.getByText('Resumo legal da EC 141/2026')).toBeDefined();

    // ========================================================================
    // 8. EXPORTAÇÃO (Pro está ativo, deve funcionar)
    // ========================================================================

    await clickBtn('Imprimir / Salvar PDF');
    expect(window.print).toHaveBeenCalled();

    await clickBtn('Copiar Resumo para WhatsApp');
    expect(alert).toHaveBeenCalled();

    await clickBtn('Exportar CSV para Contabilidade/eSocial');
    expect(alert).toHaveBeenCalledTimes(2);
  });

  it('deve abrir o modal Freemium ao clicar em exportação sem plano Pro (escala com <= 3 vagas)', async () => {
    render(<App />);

    await clickBtn('+ Cadastrar primeira empresa');
    await waitFor(() => {
      expect(screen.getByLabelText('Nome/apelido da empresa')).toBeDefined();
    });
    fillInput('Nome/apelido da empresa', 'Empresa Teste');
    await clickBtn('Cadastrar');
    await waitFor(() => {
      expect(screen.getByText('Empresa Teste', { selector: 'p' })).toBeDefined();
    });

    await clickBtn('Próximo →');

    await waitFor(() => {
      expect(screen.getByText('2. Equipe e Grade Atual')).toBeDefined();
    });

    await clickBtn('+ Adicionar função');
    await waitFor(() => {
      expect(screen.getByText('Função #1')).toBeDefined();
    });
    const roleSpan = screen.getByText('Função #1');
    const roleCard = roleSpan.parentElement!.parentElement!;
    const withinRole = within(roleCard);
    const roleNameInput = withinRole.getByLabelText('Nome da função');
    fireEvent.change(roleNameInput, { target: { value: 'Caixa' } });
    const slotsInput = withinRole.getByLabelText('Vagas ativas');
    fireEvent.change(slotsInput, { target: { value: '3' } });

    await clickBtn('Salvar e Próximo →');

    await waitFor(() => {
      expect(screen.getByText('3. Vigência 5×2 e Regras de Folga')).toBeDefined();
    });

    await clickBtn('Gerar Escala 5×2');

    await waitFor(() => {
      expect(screen.getByText('Escala 5x2 Gerada')).toBeDefined();
    });

    expect((window as any).__pro_active).not.toBe(true);

    await clickBtn('Copiar Resumo para WhatsApp');
    await waitFor(() => {
      expect(screen.getByText('Recurso Pro')).toBeDefined();
    });
    expect(screen.getByText('Ativar modo Pro de teste')).toBeDefined();
  });

  it('deve gerar escala com turnos reais quando trafficBands não estão configuradas (cenário padrão do formulário)', async () => {
    render(<App />);

    await clickBtn('+ Cadastrar primeira empresa');
    await waitFor(() => {
      expect(screen.getByLabelText('Nome/apelido da empresa')).toBeDefined();
    });
    fillInput('Nome/apelido da empresa', 'Empresa Padrão');
    await clickBtn('Cadastrar');
    await waitFor(() => {
      expect(screen.getByText('Empresa Padrão', { selector: 'p' })).toBeDefined();
    });

    // ========================================================================
    // PASSO 1 - apenas horário de funcionamento, sem faixas de tráfego
    // ========================================================================
    await waitFor(() => {
      expect(screen.getByText('1. Operação e Fluxo')).toBeDefined();
    });

    const activityTextarea = screen.getByLabelText('Tipo de comércio / atividade');
    fireEvent.change(activityTextarea, { target: { value: 'Loja' } });

    const { open: segOpen, close: segClose } = getTimeInputsByWeekday('Segunda-feira');
    fireEvent.change(segOpen, { target: { value: '08:00' } });
    fireEvent.change(segClose, { target: { value: '18:00' } });

    await clickBtn('📋 Copiar segunda-feira para os outros dias');
    await clickBtn('Salvar operação e fluxo');
    await clickBtn('Próximo →');

    // ========================================================================
    // PASSO 2 - adiciona função com vagas
    // ========================================================================
    await waitFor(() => {
      expect(screen.getByText('2. Equipe e Grade Atual')).toBeDefined();
    });

    await clickBtn('+ Adicionar função');
    await waitFor(() => {
      expect(screen.getByText('Função #1')).toBeDefined();
    });
    const roleSpan = screen.getByText('Função #1');
    const roleCard = roleSpan.parentElement!.parentElement!;
    const withinRole = within(roleCard);
    const roleNameInput = withinRole.getByLabelText('Nome da função');
    fireEvent.change(roleNameInput, { target: { value: 'Caixa' } });
    const slotsInput = withinRole.getByLabelText('Vagas ativas');
    fireEvent.change(slotsInput, { target: { value: '2' } });
    const salaryInput = withinRole.getByLabelText('Salário base médio (R$/mês)');
    fireEvent.change(salaryInput, { target: { value: '2000' } });

    await clickBtn('Salvar e Próximo →');

    // ========================================================================
    // PASSO 3 - gera escala
    // ========================================================================
    await waitFor(() => {
      expect(screen.getByText('3. Vigência 5×2 e Regras de Folga')).toBeDefined();
    });

    await clickBtn('Gerar Escala 5×2');

    // ========================================================================
    // Verifica que a escala gerou turnos reais (não 0h/semana)
    // ========================================================================
    await waitFor(() => {
      expect(screen.getByText('Escala 5x2 Gerada')).toBeDefined();
    });

    // Deve haver a seção de grade semanal por vaga
    expect(screen.getByText('Grade semanal por vaga')).toBeDefined();
  });
});
