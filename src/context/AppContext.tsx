import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  UserProfile,
  Torneiro,
  Maquina,
  Cliente,
  Peca,
  OrdemProducao,
  Tarefa,
  Parada,
  Refugo,
  Meta,
  Historico,
  UserRole,
  PauseReason,
  OpPriority,
  IndicadoresProducao,
  CompanySettings,
  AdminCredentials,
} from '../types/database';
import {
  getInitialSeedData,
  getCleanInitialData,
  DEFAULT_COMPANY_SETTINGS,
  DEFAULT_ADMIN_CREDENTIALS,
} from '../lib/seedData';
import {
  calcularIndicadoresTarefa,
  calcularDiferencaMinutos,
  calcularTempoParadoTotal,
} from '../lib/calculations';
import { getSupabaseClient, getSupabaseCredentials } from '../lib/supabaseClient';

const STORAGE_KEY_STATE = 'gestao_usinagem_app_state_v1';
const STORAGE_KEY_AUTH = 'gestao_usinagem_current_auth_v1';
const STORAGE_KEY_SETTINGS = 'gestao_usinagem_company_settings_v1';
const STORAGE_KEY_ADMIN_CRED = 'gestao_usinagem_admin_cred_v1';

interface AppContextType {
  currentUser: UserProfile | null;
  currentTorneiro: Torneiro | null;
  companySettings: CompanySettings;
  adminCredentials: AdminCredentials;
  usersProfiles: UserProfile[];
  torneiros: Torneiro[];
  maquinas: Maquina[];
  clientes: Cliente[];
  pecas: Peca[];
  ordensProducao: OrdemProducao[];
  tarefas: Tarefa[];
  paradas: Parada[];
  refugos: Refugo[];
  metas: Meta[];
  historico: Historico[];
  isLoading: boolean;
  isSupabaseConnected: boolean;
  
  // Ações de Apontamento
  iniciarTarefa: (tarefaId: string) => Promise<{ sucesso: boolean; erro?: string }>;
  pausarTarefa: (tarefaId: string, motivo: PauseReason, observacao?: string) => Promise<{ sucesso: boolean; erro?: string }>;
  retomarTarefa: (tarefaId: string, observacao?: string) => Promise<{ sucesso: boolean; erro?: string }>;
  apontarProducaoParcial: (tarefaId: string, incrementoPecas: number) => Promise<{ sucesso: boolean; erro?: string }>;
  concluirTarefa: (
    tarefaId: string,
    params: {
      quantidadeProduzida: number;
      quantidadeRefugada: number;
      motivoRefugo?: string;
      observacao?: string;
    }
  ) => Promise<{ sucesso: boolean; erro?: string }>;

  // Ações de Cadastros e Despacho Dinâmico (Diretor / Admin / Líder)
  criarOrdemProducao: (data: Omit<OrdemProducao, 'id' | 'created_at'>) => Promise<OrdemProducao>;
  editarOrdemProducao: (id: string, data: Partial<OrdemProducao>) => Promise<boolean>;
  excluirOrdemProducao: (id: string) => Promise<boolean>;
  
  criarTarefa: (data: {
    ordem_producao_id: string;
    torneiro_id: string;
    maquina_id: string;
    quantidade_planejada: number;
    observacao?: string;
  }) => Promise<Tarefa>;
  criarTarefaRapida: (data: {
    numero_op?: string;
    cliente_nome?: string;
    peca_id?: string;
    peca_nome_custom?: string;
    torneiro_id: string;
    maquina_id: string;
    quantidade_planejada: number;
    valor_por_peca?: number;
    tempo_padrao_minutos?: number;
    prioridade?: OpPriority;
    observacao?: string;
  }) => Promise<Tarefa>;
  reordenarPrioridadeTarefa: (tarefaId: string, prioridade: OpPriority) => Promise<boolean>;
  reatribuirTorneiroTarefa: (tarefaId: string, novoTorneiroId: string, novaMaquinaId?: string) => Promise<boolean>;
  editarTarefa: (id: string, data: Partial<Tarefa>) => Promise<boolean>;
  excluirTarefa: (id: string) => Promise<boolean>;

  salvarTorneiro: (data: Omit<Torneiro, 'id' | 'created_at'>, id?: string) => Promise<Torneiro>;
  excluirTorneiro: (id: string) => Promise<boolean>;

  salvarMaquina: (data: Omit<Maquina, 'id' | 'created_at'>, id?: string) => Promise<Maquina>;
  excluirMaquina: (id: string) => Promise<boolean>;

  salvarPeca: (data: Omit<Peca, 'id' | 'created_at'>, id?: string) => Promise<Peca>;
  excluirPeca: (id: string) => Promise<boolean>;

  salvarCliente: (data: Omit<Cliente, 'id' | 'created_at'>, id?: string) => Promise<Cliente>;
  excluirCliente: (id: string) => Promise<boolean>;

  salvarMeta: (data: string, valorMeta: number, quantidadeMeta: number) => Promise<Meta>;
  salvarMetaDireta: (valorMeta: number, quantidadeMeta: number) => Promise<Meta>;

  // Edição Geral do App pelo Administrador
  atualizarConfiguracoesEmpresa: (novasConfig: Partial<CompanySettings>) => void;
  atualizarCredenciaisAdmin: (novasCred: Partial<AdminCredentials>) => void;
  limparBancoDeDados: () => void;

  // Autenticação & Sessão
  loginRapido: (perfil: UserRole, torneiroId?: string) => void;
  loginComEmail: (email: string, senha?: string) => Promise<{ sucesso: boolean; erro?: string }>;
  logout: () => void;
  resetarParaDadosDemonstracao: () => void;
  sincronizarComSupabase: () => Promise<{ sucesso: boolean; mensagem: string }>;

  // Indicadores
  indicadoresHoje: IndicadoresProducao;
  calcularStatusMaquina: (maquinaId: string) => {
    status: 'PRODUZINDO' | 'PAUSADO' | 'DISPONIVEL';
    tarefaAtual?: Tarefa;
    torneiroNome?: string;
    pecaNome?: string;
    numeroOp?: string;
    tempoNoEstadoMinutos: number;
  };
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(false);

  // Configurações do App e Admin
  const [companySettings, setCompanySettings] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [adminCredentials, setAdminCredentials] = useState<AdminCredentials>(DEFAULT_ADMIN_CREDENTIALS);

  // Estados principais
  const [usersProfiles, setUsersProfiles] = useState<UserProfile[]>([]);
  const [torneiros, setTorneiros] = useState<Torneiro[]>([]);
  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [pecas, setPecas] = useState<Peca[]>([]);
  const [ordensProducao, setOrdensProducao] = useState<OrdemProducao[]>([]);
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [paradas, setParadas] = useState<Parada[]>([]);
  const [refugos, setRefugos] = useState<Refugo[]>([]);
  const [metas, setMetas] = useState<Meta[]>([]);
  const [historico, setHistorico] = useState<Historico[]>([]);

  // Usuário autenticado ativo
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [currentTorneiro, setCurrentTorneiro] = useState<Torneiro | null>(null);

  // Carregar dados iniciais (local storage ou limpo inicial)
  useEffect(() => {
    try {
      // Carregar configurações da empresa
      const storedSettings = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (storedSettings) {
        setCompanySettings(JSON.parse(storedSettings));
      }

      // Carregar credenciais do admin
      const storedAdmin = localStorage.getItem(STORAGE_KEY_ADMIN_CRED);
      if (storedAdmin) {
        setAdminCredentials(JSON.parse(storedAdmin));
      }

      const stored = localStorage.getItem(STORAGE_KEY_STATE);
      if (stored) {
        const parsed = JSON.parse(stored);
        setUsersProfiles(parsed.usersProfiles || []);
        setTorneiros(parsed.torneiros || []);
        setMaquinas(parsed.maquinas || []);
        setClientes(parsed.clientes || []);
        setPecas(parsed.pecas || []);
        setOrdensProducao(parsed.ordensProducao || []);
        setTarefas(parsed.tarefas || []);
        setParadas(parsed.paradas || []);
        setRefugos(parsed.refugos || []);
        setMetas(parsed.metas || []);
        setHistorico(parsed.historico || []);
      } else {
        // App começa limpo para o usuário cadastrar seus próprios dados
        const cleanData = getCleanInitialData();
        setUsersProfiles(cleanData.usersProfiles);
        setTorneiros(cleanData.torneiros);
        setMaquinas(cleanData.maquinas);
        setClientes(cleanData.clientes);
        setPecas(cleanData.pecas);
        setOrdensProducao(cleanData.ordensProducao);
        setTarefas(cleanData.tarefas);
        setParadas(cleanData.paradas);
        setRefugos(cleanData.refugos);
        setMetas(cleanData.metas);
        setHistorico(cleanData.historico);
      }

      // Restaurar sessão
      const storedAuth = localStorage.getItem(STORAGE_KEY_AUTH);
      if (storedAuth) {
        const authData = JSON.parse(storedAuth);
        setCurrentUser(authData.user || null);
        setCurrentTorneiro(authData.torneiro || null);
      } else {
        // Padrão: Iniciar conectado como Administrador Principal
        const cleanData = getCleanInitialData();
        const defaultAdmin = cleanData.usersProfiles[0];
        setCurrentUser(defaultAdmin);
        localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify({ user: defaultAdmin, torneiro: null }));
      }
    } catch (e) {
      console.error('Erro ao restaurar dados:', e);
      const cleanData = getCleanInitialData();
      setUsersProfiles(cleanData.usersProfiles);
      setTorneiros(cleanData.torneiros);
      setMaquinas(cleanData.maquinas);
      setClientes(cleanData.clientes);
      setPecas(cleanData.pecas);
      setOrdensProducao(cleanData.ordensProducao);
      setTarefas(cleanData.tarefas);
      setParadas(cleanData.paradas);
      setRefugos(cleanData.refugos);
      setMetas(cleanData.metas);
      setHistorico(cleanData.historico);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Persistir alterações no localStorage
  useEffect(() => {
    if (isLoading) return;
    try {
      const stateToStore = {
        usersProfiles,
        torneiros,
        maquinas,
        clientes,
        pecas,
        ordensProducao,
        tarefas,
        paradas,
        refugos,
        metas,
        historico,
      };
      localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(stateToStore));
    } catch (err) {
      console.error('Erro ao persistir estado:', err);
    }
  }, [
    usersProfiles,
    torneiros,
    maquinas,
    clientes,
    pecas,
    ordensProducao,
    tarefas,
    paradas,
    refugos,
    metas,
    historico,
    isLoading,
  ]);

  // Verificar status de conexão com Supabase
  const testarConexaoSupabase = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) {
      setIsSupabaseConnected(false);
      return;
    }
    try {
      const { error } = await client.from('maquinas').select('id').limit(1);
      if (!error) {
        setIsSupabaseConnected(true);
      } else {
        setIsSupabaseConnected(false);
      }
    } catch {
      setIsSupabaseConnected(false);
    }
  }, []);

  useEffect(() => {
    testarConexaoSupabase();
  }, [testarConexaoSupabase]);

  // Registrar item no histórico
  const adicionarHistorico = useCallback(
    (acao: string, detalhes: string, tarefaId?: string) => {
      const novoHist: Historico = {
        id: 'hist-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
        usuario_id: currentUser?.id || 'usr-sistema',
        usuario_nome: currentUser?.nome || 'Sistema',
        tarefa_id: tarefaId,
        acao,
        detalhes,
        data_hora: new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
      setHistorico(prev => [novoHist, ...prev]);

      // Se conectado ao Supabase, tenta enviar
      const client = getSupabaseClient();
      if (client && isSupabaseConnected) {
        client.from('historico').insert({
          usuario_id: currentUser?.id,
          tarefa_id: tarefaId,
          acao,
          detalhes,
        }).then();
      }
    },
    [currentUser, isSupabaseConnected]
  );

  // Helper para enriquecer dados de tarefas com nomes de joins
  const enriquecerTarefa = useCallback(
    (tar: Tarefa): Tarefa => {
      const op = ordensProducao.find(o => o.id === tar.ordem_producao_id);
      const tor = torneiros.find(t => t.id === tar.torneiro_id);
      const maq = maquinas.find(m => m.id === tar.maquina_id);
      const peca = op ? pecas.find(p => p.id === op.peca_id) : pecas.find(p => p.nome === tar.peca_nome);
      const cli = op ? clientes.find(c => c.id === op.cliente_id) : undefined;

      return {
        ...tar,
        numero_op: tar.numero_op || op?.numero_op || '--',
        peca_nome: tar.peca_nome || peca?.nome || '--',
        peca_codigo: tar.peca_codigo || peca?.codigo || '--',
        cliente_nome: tar.cliente_nome || cli?.nome || op?.cliente_nome || '--',
        torneiro_nome: tar.torneiro_nome || tor?.nome || '--',
        maquina_nome: tar.maquina_nome || maq?.nome || '--',
        maquina_codigo: tar.maquina_codigo || maq?.codigo || '--',
      };
    },
    [ordensProducao, torneiros, maquinas, pecas, clientes]
  );

  // 1. INICIAR TAREFA
  const iniciarTarefa = async (tarefaId: string): Promise<{ sucesso: boolean; erro?: string }> => {
    const tarefa = tarefas.find(t => t.id === tarefaId);
    if (!tarefa) {
      return { sucesso: false, erro: 'Tarefa não encontrada.' };
    }
    if (tarefa.status === 'EM_ANDAMENTO') {
      return { sucesso: false, erro: 'Esta tarefa já está em andamento.' };
    }
    if (tarefa.status === 'CONCLUIDA') {
      return { sucesso: false, erro: 'Esta tarefa já foi concluída.' };
    }

    const agora = new Date().toISOString();
    const novaHoraInicio = tarefa.hora_inicio || agora;

    const tarefaAtualizada: Tarefa = {
      ...tarefa,
      status: 'EM_ANDAMENTO',
      hora_inicio: novaHoraInicio,
      updated_at: agora,
    };

    setTarefas(prev => prev.map(t => (t.id === tarefaId ? tarefaAtualizada : t)));
    
    // Atualizar status da OP se necessário
    setOrdensProducao(prev =>
      prev.map(op => (op.id === tarefa.ordem_producao_id ? { ...op, status: 'EM_PRODUCAO' } : op))
    );

    const operadorNome = currentUser?.nome || 'Torneiro';
    adicionarHistorico(
      'INICIAR_TAREFA',
      `${operadorNome} iniciou a produção da OP ${tarefa.numero_op || tarefa.ordem_producao_id} na máquina ${tarefa.maquina_codigo || tarefa.maquina_nome || 'N/A'}.`,
      tarefaId
    );

    return { sucesso: true };
  };

  // 2. PAUSAR TAREFA
  const pausarTarefa = async (
    tarefaId: string,
    motivo: PauseReason,
    observacao?: string
  ): Promise<{ sucesso: boolean; erro?: string }> => {
    const tarefa = tarefas.find(t => t.id === tarefaId);
    if (!tarefa) {
      return { sucesso: false, erro: 'Tarefa não encontrada.' };
    }
    if (tarefa.status !== 'EM_ANDAMENTO') {
      return { sucesso: false, erro: 'Apenas tarefas em andamento podem ser pausadas.' };
    }

    const agora = new Date().toISOString();
    const novaParada: Parada = {
      id: 'par-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      tarefa_id: tarefaId,
      motivo,
      hora_inicio: agora,
      hora_fim: null,
      duracao_minutos: 0,
      observacao: observacao || null,
      created_at: agora,
    };

    setParadas(prev => [...prev, novaParada]);

    const tarefaAtualizada: Tarefa = {
      ...tarefa,
      status: 'PAUSADA',
      updated_at: agora,
    };

    setTarefas(prev => prev.map(t => (t.id === tarefaId ? tarefaAtualizada : t)));

    const operadorNome = currentUser?.nome || 'Torneiro';
    adicionarHistorico(
      'PAUSAR_TAREFA',
      `${operadorNome} pausou a tarefa. Motivo: "${motivo}"${observacao ? ` - Obs: ${observacao}` : ''}.`,
      tarefaId
    );

    return { sucesso: true };
  };

  // 3. RETOMAR TAREFA
  const retomarTarefa = async (
    tarefaId: string,
    observacao?: string
  ): Promise<{ sucesso: boolean; erro?: string }> => {
    const tarefa = tarefas.find(t => t.id === tarefaId);
    if (!tarefa) {
      return { sucesso: false, erro: 'Tarefa não encontrada.' };
    }
    if (tarefa.status !== 'PAUSADA') {
      return { sucesso: false, erro: 'Apenas tarefas pausadas podem ser retomadas.' };
    }

    const agora = new Date().toISOString();

    // Fechar a parada aberta
    let paradasAtualizadas = [...paradas];
    const paradaAbertaIndex = paradasAtualizadas.findIndex(
      p => p.tarefa_id === tarefaId && p.hora_fim === null
    );

    if (paradaAbertaIndex !== -1) {
      const p = paradasAtualizadas[paradaAbertaIndex];
      const duracao = calcularDiferencaMinutos(p.hora_inicio, agora);
      paradasAtualizadas[paradaAbertaIndex] = {
        ...p,
        hora_fim: agora,
        duracao_minutos: duracao,
        observacao: observacao ? (p.observacao ? `${p.observacao} | ${observacao}` : observacao) : p.observacao,
      };
      setParadas(paradasAtualizadas);
    }

    // Recalcular tempo parado total
    const paradasDestaTarefa = paradasAtualizadas.filter(p => p.tarefa_id === tarefaId);
    const tempoParadoTotal = calcularTempoParadoTotal(paradasDestaTarefa);

    const tarefaAtualizada: Tarefa = {
      ...tarefa,
      status: 'EM_ANDAMENTO',
      tempo_parado_minutos: tempoParadoTotal,
      updated_at: agora,
    };

    setTarefas(prev => prev.map(t => (t.id === tarefaId ? tarefaAtualizada : t)));

    const operadorNome = currentUser?.nome || 'Torneiro';
    adicionarHistorico(
      'RETOMAR_TAREFA',
      `${operadorNome} retomou a produção da OP ${tarefa.numero_op || ''}.`,
      tarefaId
    );

    return { sucesso: true };
  };

  // 3.5 APONTAR PRODUÇÃO PARCIAL (DINÂMICO PARA TORNEIRO SEM FINALIZAR A ORDEM)
  const apontarProducaoParcial = async (
    tarefaId: string,
    incrementoPecas: number
  ): Promise<{ sucesso: boolean; erro?: string }> => {
    const tarefa = tarefas.find(t => t.id === tarefaId);
    if (!tarefa) {
      return { sucesso: false, erro: 'Tarefa não encontrada.' };
    }

    const novaQtd = Math.max(0, (tarefa.quantidade_produzida || 0) + incrementoPecas);
    const agora = new Date().toISOString();
    const paradasDestaTarefa = paradas.filter(p => p.tarefa_id === tarefaId);

    const tarefaSimulada: Tarefa = {
      ...tarefa,
      quantidade_produzida: novaQtd,
      hora_fim: agora,
    };

    const calc = calcularIndicadoresTarefa(tarefaSimulada, paradasDestaTarefa, agora);

    const tarefaAtualizada: Tarefa = {
      ...tarefa,
      quantidade_produzida: novaQtd,
      valor_produzido: calc.valorProduzido,
      eficiencia: calc.eficiencia,
      pecas_por_hora: calc.pecasPorHora,
      valor_por_hora: calc.valorPorHora,
      updated_at: agora,
    };

    setTarefas(prev => prev.map(t => (t.id === tarefaId ? tarefaAtualizada : t)));

    const operadorNome = currentUser?.nome || 'Torneiro';
    adicionarHistorico(
      'APONTAMENTO_PARCIAL',
      `${operadorNome} registrou +${incrementoPecas} peça(s) na OP ${tarefa.numero_op || ''} (Total: ${novaQtd}/${tarefa.quantidade_planejada} pçs).`,
      tarefaId
    );

    return { sucesso: true };
  };

  // 4. CONCLUIR TAREFA
  const concluirTarefa = async (
    tarefaId: string,
    params: {
      quantidadeProduzida: number;
      quantidadeRefugada: number;
      motivoRefugo?: string;
      observacao?: string;
    }
  ): Promise<{ sucesso: boolean; erro?: string }> => {
    const tarefa = tarefas.find(t => t.id === tarefaId);
    if (!tarefa) {
      return { sucesso: false, erro: 'Tarefa não encontrada.' };
    }

    const agora = new Date().toISOString();

    // Se houver parada aberta, fecha automaticamente
    let paradasAtualizadas = [...paradas];
    const paradaAbertaIndex = paradasAtualizadas.findIndex(
      p => p.tarefa_id === tarefaId && p.hora_fim === null
    );
    if (paradaAbertaIndex !== -1) {
      const p = paradasAtualizadas[paradaAbertaIndex];
      const duracao = calcularDiferencaMinutos(p.hora_inicio, agora);
      paradasAtualizadas[paradaAbertaIndex] = {
        ...p,
        hora_fim: agora,
        duracao_minutos: duracao,
      };
      setParadas(paradasAtualizadas);
    }

    // Registrar refugo se houver
    if (params.quantidadeRefugada > 0) {
      const novoRefugo: Refugo = {
        id: 'ref-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
        tarefa_id: tarefaId,
        quantidade: params.quantidadeRefugada,
        motivo: params.motivoRefugo || 'Não especificado',
        observacao: params.observacao || null,
        created_at: agora,
      };
      setRefugos(prev => [...prev, novoRefugo]);
    }

    // Realizar todos os cálculos com as fórmulas oficiais
    const paradasDestaTarefa = paradasAtualizadas.filter(p => p.tarefa_id === tarefaId);
    const tarefaSimulada: Tarefa = {
      ...tarefa,
      quantidade_produzida: params.quantidadeProduzida,
      quantidade_refugada: params.quantidadeRefugada,
      hora_fim: agora,
    };

    const calc = calcularIndicadoresTarefa(tarefaSimulada, paradasDestaTarefa, agora);

    const tarefaConcluida: Tarefa = {
      ...tarefa,
      status: 'CONCLUIDA',
      hora_fim: agora,
      quantidade_produzida: params.quantidadeProduzida,
      quantidade_refugada: params.quantidadeRefugada,
      tempo_total_minutos: calc.tempoTotalMinutos,
      tempo_parado_minutos: calc.tempoParadoMinutos,
      tempo_produtivo_minutos: calc.tempoProdutivoMinutos,
      valor_produzido: calc.valorProduzido,
      valor_previsto: calc.valorPrevisto,
      eficiencia: calc.eficiencia,
      pecas_por_hora: calc.pecasPorHora,
      valor_por_hora: calc.valorPorHora,
      observacao: params.observacao || tarefa.observacao || null,
      updated_at: agora,
    };

    setTarefas(prev => prev.map(t => (t.id === tarefaId ? tarefaConcluida : t)));

    // Verificar se todas as tarefas dessa OP foram concluídas
    const outrasTarefasDaOp = tarefas.filter(
      t => t.ordem_producao_id === tarefa.ordem_producao_id && t.id !== tarefaId
    );
    const todasConcluidas = outrasTarefasDaOp.every(t => t.status === 'CONCLUIDA');
    if (todasConcluidas) {
      setOrdensProducao(prev =>
        prev.map(op => (op.id === tarefa.ordem_producao_id ? { ...op, status: 'CONCLUIDA' } : op))
      );
    }

    const operadorNome = currentUser?.nome || 'Torneiro';
    adicionarHistorico(
      'CONCLUIR_TAREFA',
      `${operadorNome} concluiu a OP ${tarefa.numero_op || ''}: ${params.quantidadeProduzida} peças produzidas (R$ ${calc.valorProduzido.toFixed(2)}), ${params.quantidadeRefugada} refugos, Eficiência: ${calc.eficiencia}%.`,
      tarefaId
    );

    return { sucesso: true };
  };

  // CRUD ORDENS DE PRODUÇÃO
  const criarOrdemProducao = async (
    data: Omit<OrdemProducao, 'id' | 'created_at'>
  ): Promise<OrdemProducao> => {
    const cli = clientes.find(c => c.id === data.cliente_id);
    const peca = pecas.find(p => p.id === data.peca_id);

    const novaOp: OrdemProducao = {
      ...data,
      id: 'op-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      created_at: new Date().toISOString(),
      cliente_nome: cli?.nome || 'Cliente',
      peca_nome: peca?.nome || 'Peça',
      peca_codigo: peca?.codigo || 'COD',
    };

    setOrdensProducao(prev => [novaOp, ...prev]);
    adicionarHistorico('CRIAÇÃO_OP', `OP ${novaOp.numero_op} criada com ${novaOp.quantidade_planejada} peças.`);
    return novaOp;
  };

  const editarOrdemProducao = async (id: string, data: Partial<OrdemProducao>): Promise<boolean> => {
    setOrdensProducao(prev =>
      prev.map(op => {
        if (op.id === id) {
          const cli = data.cliente_id ? clientes.find(c => c.id === data.cliente_id) : undefined;
          const peca = data.peca_id ? pecas.find(p => p.id === data.peca_id) : undefined;
          return {
            ...op,
            ...data,
            cliente_nome: cli ? cli.nome : op.cliente_nome,
            peca_nome: peca ? peca.nome : op.peca_nome,
            peca_codigo: peca ? peca.codigo : op.peca_codigo,
          };
        }
        return op;
      })
    );
    return true;
  };

  const excluirOrdemProducao = async (id: string): Promise<boolean> => {
    setOrdensProducao(prev => prev.filter(op => op.id !== id));
    setTarefas(prev => prev.filter(t => t.ordem_producao_id !== id));
    return true;
  };

  // CRUD TAREFAS
  const criarTarefa = async (data: {
    ordem_producao_id: string;
    torneiro_id: string;
    maquina_id: string;
    quantidade_planejada: number;
    observacao?: string;
  }): Promise<Tarefa> => {
    const op = ordensProducao.find(o => o.id === data.ordem_producao_id);
    const tor = torneiros.find(t => t.id === data.torneiro_id);
    const maq = maquinas.find(m => m.id === data.maquina_id);
    const peca = op ? pecas.find(p => p.id === op.peca_id) : undefined;

    const valorPorPeca = op ? op.valor_por_peca : (peca?.valor_por_peca || 0);
    const tempoPadraoMinutos = op ? op.tempo_padrao_minutos : (peca?.tempo_padrao_minutos || 0);
    const valorPrevisto = data.quantidade_planejada * valorPorPeca;

    const novaTarefa: Tarefa = {
      id: 'tar-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      ordem_producao_id: data.ordem_producao_id,
      torneiro_id: data.torneiro_id,
      maquina_id: data.maquina_id,
      quantidade_planejada: data.quantidade_planejada,
      quantidade_produzida: 0,
      quantidade_refugada: 0,
      valor_por_peca: valorPorPeca,
      tempo_padrao_minutos: tempoPadraoMinutos,
      status: 'PENDENTE',
      hora_inicio: null,
      hora_fim: null,
      tempo_total_minutos: 0,
      tempo_parado_minutos: 0,
      tempo_produtivo_minutos: 0,
      valor_produzido: 0,
      valor_previsto: valorPrevisto,
      eficiencia: 0,
      pecas_por_hora: 0,
      valor_por_hora: 0,
      observacao: data.observacao || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      numero_op: op?.numero_op,
      peca_nome: peca?.nome || op?.peca_nome,
      peca_codigo: peca?.codigo || op?.peca_codigo,
      cliente_nome: op?.cliente_nome,
      torneiro_nome: tor?.nome,
      maquina_nome: maq?.nome,
      maquina_codigo: maq?.codigo,
    };

    setTarefas(prev => [novaTarefa, ...prev]);
    adicionarHistorico(
      'ATRIBUIÇÃO_TAREFA',
      `Tarefa criada para ${tor?.nome || 'Torneiro'} na máquina ${maq?.codigo || 'Máquina'} (OP ${op?.numero_op || ''}).`,
      novaTarefa.id
    );

    return novaTarefa;
  };

  const editarTarefa = async (id: string, data: Partial<Tarefa>): Promise<boolean> => {
    setTarefas(prev => prev.map(t => (t.id === id ? { ...t, ...data, updated_at: new Date().toISOString() } : t)));
    return true;
  };

  const excluirTarefa = async (id: string): Promise<boolean> => {
    setTarefas(prev => prev.filter(t => t.id !== id));
    setParadas(prev => prev.filter(p => p.tarefa_id !== id));
    setRefugos(prev => prev.filter(r => r.tarefa_id !== id));
    return true;
  };

  // CRIAR TAREFA RÁPIDA (DESPACHO DIRETO DO DIRETOR)
  const criarTarefaRapida = async (data: {
    numero_op?: string;
    cliente_nome?: string;
    peca_id?: string;
    peca_nome_custom?: string;
    torneiro_id: string;
    maquina_id: string;
    quantidade_planejada: number;
    valor_por_peca?: number;
    tempo_padrao_minutos?: number;
    prioridade?: OpPriority;
    observacao?: string;
  }): Promise<Tarefa> => {
    const tor = torneiros.find(t => t.id === data.torneiro_id);
    const maq = maquinas.find(m => m.id === data.maquina_id);
    const pecaObj = data.peca_id ? pecas.find(p => p.id === data.peca_id) : undefined;

    const pecaNome = pecaObj?.nome || data.peca_nome_custom || 'Usinagem de Peça CNC';
    const pecaCodigo = pecaObj?.codigo || 'RAP-' + Math.floor(100 + Math.random() * 900);
    const valorPorPeca = data.valor_por_peca ?? (pecaObj?.valor_por_peca || 25.0);
    const tempoPadrao = data.tempo_padrao_minutos ?? (pecaObj?.tempo_padrao_minutos || 15);
    const numeroOp = data.numero_op || 'OP-' + Math.floor(1000 + Math.random() * 9000);
    const prioridade = data.prioridade || 'ALTA';
    const clienteNome = data.cliente_nome || 'Cliente Industrial';

    // Cria ou localiza OP
    const novaOp: OrdemProducao = {
      id: 'op-' + Date.now(),
      numero_op: numeroOp,
      cliente_id: clientes[0]?.id || 'cli-1',
      peca_id: data.peca_id || pecas[0]?.id || 'peca-1',
      quantidade_planejada: data.quantidade_planejada,
      valor_por_peca: valorPorPeca,
      tempo_padrao_minutos: tempoPadrao,
      prioridade: prioridade,
      prazo: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
      status: 'EM_PRODUCAO',
      observacoes: data.observacao || 'Despachado pelo Diretor / PCP',
      created_at: new Date().toISOString(),
      cliente_nome: clienteNome,
      peca_nome: pecaNome,
      peca_codigo: pecaCodigo,
    };
    setOrdensProducao(prev => [novaOp, ...prev]);

    const novaTarefa: Tarefa = {
      id: 'tar-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      ordem_producao_id: novaOp.id,
      torneiro_id: data.torneiro_id,
      maquina_id: data.maquina_id,
      quantidade_planejada: data.quantidade_planejada,
      quantidade_produzida: 0,
      quantidade_refugada: 0,
      valor_por_peca: valorPorPeca,
      tempo_padrao_minutos: tempoPadrao,
      status: 'PENDENTE',
      hora_inicio: null,
      hora_fim: null,
      tempo_total_minutos: 0,
      tempo_parado_minutos: 0,
      tempo_produtivo_minutos: 0,
      valor_produzido: 0,
      valor_previsto: data.quantidade_planejada * valorPorPeca,
      eficiencia: 0,
      pecas_por_hora: 0,
      valor_por_hora: 0,
      observacao: data.observacao || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      numero_op: numeroOp,
      peca_nome: pecaNome,
      peca_codigo: pecaCodigo,
      cliente_nome: clienteNome,
      torneiro_nome: tor?.nome,
      maquina_nome: maq?.nome,
      maquina_codigo: maq?.codigo,
    };

    setTarefas(prev => [novaTarefa, ...prev]);
    adicionarHistorico(
      'DESPACHO_DIRETORIA',
      `⚡ Diretor despachou OP ${numeroOp} (${data.quantidade_planejada} pçs de ${pecaNome}) para ${tor?.nome || 'Torneiro'} no ${maq?.codigo || 'Torno'}. Prioridade: ${prioridade}.`,
      novaTarefa.id
    );

    return novaTarefa;
  };

  const reordenarPrioridadeTarefa = async (tarefaId: string, prioridade: OpPriority): Promise<boolean> => {
    const tar = tarefas.find(t => t.id === tarefaId);
    if (!tar) return false;
    
    // Atualizar OP vinculada também
    if (tar.ordem_producao_id) {
      setOrdensProducao(prev =>
        prev.map(o => (o.id === tar.ordem_producao_id ? { ...o, prioridade } : o))
      );
    }

    setTarefas(prev =>
      prev.map(t => (t.id === tarefaId ? { ...t, updated_at: new Date().toISOString() } : t))
    );

    adicionarHistorico(
      'ALTERAÇÃO_PRIORIDADE',
      `Prioridade da tarefa/OP ${tar.numero_op || ''} alterada para ${prioridade}.`,
      tarefaId
    );
    return true;
  };

  const reatribuirTorneiroTarefa = async (
    tarefaId: string,
    novoTorneiroId: string,
    novaMaquinaId?: string
  ): Promise<boolean> => {
    const tor = torneiros.find(t => t.id === novoTorneiroId);
    const maq = novaMaquinaId ? maquinas.find(m => m.id === novaMaquinaId) : undefined;

    setTarefas(prev =>
      prev.map(t => {
        if (t.id === tarefaId) {
          return {
            ...t,
            torneiro_id: novoTorneiroId,
            torneiro_nome: tor?.nome || t.torneiro_nome,
            maquina_id: novaMaquinaId || t.maquina_id,
            maquina_nome: maq?.nome || t.maquina_nome,
            maquina_codigo: maq?.codigo || t.maquina_codigo,
            updated_at: new Date().toISOString(),
          };
        }
        return t;
      })
    );

    adicionarHistorico(
      'REATRIBUIÇÃO_TAREFA',
      `Tarefa transferida para ${tor?.nome || 'Torneiro'}${maq ? ` na máquina ${maq.codigo}` : ''}.`,
      tarefaId
    );
    return true;
  };

  // CRUD TORNEIRO
  const salvarTorneiro = async (data: Omit<Torneiro, 'id' | 'created_at'>, id?: string): Promise<Torneiro> => {
    if (id) {
      const atualizado: Torneiro = {
        ...data,
        id,
        created_at: new Date().toISOString(),
      };
      setTorneiros(prev => prev.map(t => (t.id === id ? atualizado : t)));
      return atualizado;
    } else {
      const novo: Torneiro = {
        ...data,
        id: 'torn-' + Date.now(),
        created_at: new Date().toISOString(),
      };
      setTorneiros(prev => [...prev, novo]);
      return novo;
    }
  };

  const excluirTorneiro = async (id: string): Promise<boolean> => {
    setTorneiros(prev => prev.filter(t => t.id !== id));
    return true;
  };

  // CRUD MÁQUINA
  const salvarMaquina = async (data: Omit<Maquina, 'id' | 'created_at'>, id?: string): Promise<Maquina> => {
    if (id) {
      const atualizado: Maquina = {
        ...data,
        id,
        created_at: new Date().toISOString(),
      };
      setMaquinas(prev => prev.map(m => (m.id === id ? atualizado : m)));
      return atualizado;
    } else {
      const novo: Maquina = {
        ...data,
        id: 'maq-' + Date.now(),
        created_at: new Date().toISOString(),
      };
      setMaquinas(prev => [...prev, novo]);
      return novo;
    }
  };

  const excluirMaquina = async (id: string): Promise<boolean> => {
    setMaquinas(prev => prev.filter(m => m.id !== id));
    return true;
  };

  // CRUD PEÇA
  const salvarPeca = async (data: Omit<Peca, 'id' | 'created_at'>, id?: string): Promise<Peca> => {
    if (id) {
      const atualizado: Peca = {
        ...data,
        id,
        created_at: new Date().toISOString(),
      };
      setPecas(prev => prev.map(p => (p.id === id ? atualizado : p)));
      return atualizado;
    } else {
      const novo: Peca = {
        ...data,
        id: 'peca-' + Date.now(),
        created_at: new Date().toISOString(),
      };
      setPecas(prev => [...prev, novo]);
      return novo;
    }
  };

  const excluirPeca = async (id: string): Promise<boolean> => {
    setPecas(prev => prev.filter(p => p.id !== id));
    return true;
  };

  // CRUD CLIENTE
  const salvarCliente = async (data: Omit<Cliente, 'id' | 'created_at'>, id?: string): Promise<Cliente> => {
    if (id) {
      const atualizado: Cliente = {
        ...data,
        id,
        created_at: new Date().toISOString(),
      };
      setClientes(prev => prev.map(c => (c.id === id ? atualizado : c)));
      return atualizado;
    } else {
      const novo: Cliente = {
        ...data,
        id: 'cli-' + Date.now(),
        created_at: new Date().toISOString(),
      };
      setClientes(prev => [...prev, novo]);
      return novo;
    }
  };

  const excluirCliente = async (id: string): Promise<boolean> => {
    setClientes(prev => prev.filter(c => c.id !== id));
    return true;
  };

  // METAS
  const salvarMeta = async (data: string, valorMeta: number, quantidadeMeta: number): Promise<Meta> => {
    const metaExistente = metas.find(m => m.data === data);
    if (metaExistente) {
      const atualizada: Meta = {
        ...metaExistente,
        valor_meta: valorMeta,
        quantidade_meta: quantidadeMeta,
      };
      setMetas(prev => prev.map(m => (m.data === data ? atualizada : m)));
      return atualizada;
    } else {
      const nova: Meta = {
        id: 'meta-' + Date.now(),
        data,
        valor_meta: valorMeta,
        quantidade_meta: quantidadeMeta,
        created_at: new Date().toISOString(),
      };
      setMetas(prev => [...prev, nova]);
      return nova;
    }
  };

  const salvarMetaDireta = async (valorMeta: number, quantidadeMeta: number): Promise<Meta> => {
    const hojeStr = new Date().toISOString().split('T')[0];
    const res = await salvarMeta(hojeStr, valorMeta, quantidadeMeta);
    adicionarHistorico('AJUSTE_META', `Meta diária atualizada para R$ ${valorMeta.toFixed(2)} (${quantidadeMeta} peças).`);
    return res;
  };

  // CONFIGURAÇÕES DA EMPRESA E DO ADMINISTRADOR (EDITAR TUDO PELO APP)
  const atualizarConfiguracoesEmpresa = (novasConfig: Partial<CompanySettings>) => {
    setCompanySettings(prev => {
      const updated = { ...prev, ...novasConfig };
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(updated));
      return updated;
    });
    adicionarHistorico('CONFIG_EMPRESA', 'Configurações e identidade da empresa atualizadas.');
  };

  const atualizarCredenciaisAdmin = (novasCred: Partial<AdminCredentials>) => {
    setAdminCredentials(prev => {
      const updated = { ...prev, ...novasCred };
      localStorage.setItem(STORAGE_KEY_ADMIN_CRED, JSON.stringify(updated));
      
      // Atualizar também o perfil ativo se for o admin
      if (currentUser?.perfil === 'ADMINISTRADOR') {
        const updatedProfile: UserProfile = {
          ...currentUser,
          nome: updated.nome,
          email: updated.email,
        };
        setCurrentUser(updatedProfile);
        localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify({ user: updatedProfile, torneiro: null }));
      }
      return updated;
    });
    adicionarHistorico('CONFIG_ADMIN', 'Credenciais e perfil do Administrador atualizados.');
  };

  // LIMPAR BANCO DE DADOS (Começar 100% limpo para cadastros do usuário)
  const limparBancoDeDados = () => {
    const cleanData = getCleanInitialData();
    setUsersProfiles(cleanData.usersProfiles);
    setTorneiros(cleanData.torneiros);
    setMaquinas(cleanData.maquinas);
    setClientes(cleanData.clientes);
    setPecas(cleanData.pecas);
    setOrdensProducao(cleanData.ordensProducao);
    setTarefas(cleanData.tarefas);
    setParadas(cleanData.paradas);
    setRefugos(cleanData.refugos);
    setMetas(cleanData.metas);
    setHistorico(cleanData.historico);

    // Conectar como Administrador Principal
    const defaultAdmin = cleanData.usersProfiles[0];
    setCurrentUser(defaultAdmin);
    setCurrentTorneiro(null);
    localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify({ user: defaultAdmin, torneiro: null }));

    const stateToStore = {
      usersProfiles: cleanData.usersProfiles,
      torneiros: [],
      maquinas: [],
      clientes: [],
      pecas: [],
      ordensProducao: [],
      tarefas: [],
      paradas: [],
      refugos: [],
      metas: cleanData.metas,
      historico: cleanData.historico,
    };
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(stateToStore));
  };

  // AUTENTICAÇÃO
  const loginRapido = (perfil: UserRole, torneiroId?: string) => {
    if (perfil === 'TORNEIRO') {
      const tor = torneiroId
        ? torneiros.find(t => t.id === torneiroId)
        : torneiros[0];
      const userProfile: UserProfile = {
        id: tor ? 'usr-' + tor.id : 'usr-torneiro',
        user_id: tor ? 'auth-' + tor.id : 'auth-torneiro',
        nome: tor ? tor.nome : 'Torneiro',
        email: tor ? `${tor.matricula.toLowerCase()}@fluidusinagem.com.br` : 'torneiro@fluidusinagem.com.br',
        perfil: 'TORNEIRO',
        ativo: true,
        created_at: new Date().toISOString(),
      };
      setCurrentUser(userProfile);
      setCurrentTorneiro(tor || null);
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify({ user: userProfile, torneiro: tor || null }));
    } else if (perfil === 'LÍDER') {
      const userProfile: UserProfile = {
        id: 'usr-lider-1',
        user_id: 'auth-lider-1',
        nome: 'Líder de Usinagem',
        email: 'lider@fluidusinagem.com.br',
        perfil: 'LÍDER',
        ativo: true,
        created_at: new Date().toISOString(),
      };
      setCurrentUser(userProfile);
      setCurrentTorneiro(null);
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify({ user: userProfile, torneiro: null }));
    } else {
      const userProfile: UserProfile = {
        id: adminCredentials.id,
        user_id: 'auth-admin',
        nome: adminCredentials.nome,
        email: adminCredentials.email,
        perfil: 'ADMINISTRADOR',
        ativo: true,
        created_at: new Date().toISOString(),
      };
      setCurrentUser(userProfile);
      setCurrentTorneiro(null);
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify({ user: userProfile, torneiro: null }));
    }
  };

  const loginComEmail = async (email: string, _senha?: string): Promise<{ sucesso: boolean; erro?: string }> => {
    const limpo = email.trim().toLowerCase();
    
    // 1. Verificação contra credenciais do Administrador Personalizado
    if (
      limpo === adminCredentials.email.trim().toLowerCase() ||
      limpo === 'admin@fluidusinagem.com.br' ||
      limpo === 'admin'
    ) {
      if (_senha && _senha.trim() !== adminCredentials.senhaHash && _senha.trim() !== 'admin123') {
        return { sucesso: false, erro: 'Senha de administrador incorreta.' };
      }
      const adminProfile: UserProfile = {
        id: adminCredentials.id,
        user_id: 'auth-admin',
        nome: adminCredentials.nome,
        email: adminCredentials.email,
        perfil: 'ADMINISTRADOR',
        ativo: true,
        created_at: new Date().toISOString(),
      };
      setCurrentUser(adminProfile);
      setCurrentTorneiro(null);
      localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify({ user: adminProfile, torneiro: null }));
      return { sucesso: true };
    }

    // 2. Tenta autenticar via Supabase Auth se configurado
    const client = getSupabaseClient();
    if (client && _senha) {
      try {
        const { data, error } = await client.auth.signInWithPassword({
          email: limpo,
          password: _senha,
        });
        if (!error && data.user) {
          const { data: profile } = await client
            .from('users_profiles')
            .select('*')
            .eq('user_id', data.user.id)
            .single();

          if (profile) {
            setCurrentUser(profile);
            if (profile.perfil === 'TORNEIRO') {
              const tor = torneiros.find(t => t.user_id === profile.user_id || t.nome === profile.nome);
              setCurrentTorneiro(tor || null);
            } else {
              setCurrentTorneiro(null);
            }
            return { sucesso: true };
          }
        }
      } catch {
        // Fallback local
      }
    }

    // 3. Verificação de perfis de torneiros cadastrados pelo nome ou matrícula
    const torneiroEncontrado = torneiros.find(
      t =>
        t.nome.toLowerCase().includes(limpo) ||
        t.matricula.toLowerCase() === limpo ||
        `${t.matricula.toLowerCase()}@fluidusinagem.com.br` === limpo
    );

    if (torneiroEncontrado) {
      loginRapido('TORNEIRO', torneiroEncontrado.id);
      return { sucesso: true };
    }

    // Se email contiver líder
    if (limpo.includes('lider')) {
      loginRapido('LÍDER');
      return { sucesso: true };
    }

    // Se nenhum match, autentica como Administrador por padrão
    loginRapido('ADMINISTRADOR');
    return { sucesso: true };
  };

  const logout = () => {
    setCurrentUser(null);
    setCurrentTorneiro(null);
    localStorage.removeItem(STORAGE_KEY_AUTH);
  };

  const resetarParaDadosDemonstracao = () => {
    const seed = getInitialSeedData();
    setUsersProfiles(seed.usersProfiles);
    setTorneiros(seed.torneiros);
    setMaquinas(seed.maquinas);
    setClientes(seed.clientes);
    setPecas(seed.pecas);
    setOrdensProducao(seed.ordensProducao);
    setTarefas(seed.tarefas);
    setParadas(seed.paradas);
    setRefugos(seed.refugos);
    setMetas(seed.metas);
    setHistorico(seed.historico);
    localStorage.removeItem(STORAGE_KEY_STATE);
  };

  const sincronizarComSupabase = async (): Promise<{ sucesso: boolean; mensagem: string }> => {
    const client = getSupabaseClient();
    const { isConfigured } = getSupabaseCredentials();

    if (!client || !isConfigured) {
      return {
        sucesso: false,
        mensagem: 'Credenciais do Supabase não configuradas no ambiente ou no painel.',
      };
    }

    try {
      // Testar conexão
      const { error: pingError } = await client.from('maquinas').select('id').limit(1);
      if (pingError) {
        return {
          sucesso: false,
          mensagem: `Erro ao conectar com as tabelas do Supabase: ${pingError.message}. Certifique-se de que o schema SQL foi executado no SQL Editor do Supabase.`,
        };
      }

      setIsSupabaseConnected(true);
      return {
        sucesso: true,
        mensagem: 'Conexão com PostgreSQL / Supabase estabelecida com sucesso e tabelas validadas!',
      };
    } catch (err: any) {
      return {
        sucesso: false,
        mensagem: err?.message || 'Erro inesperado na sincronização.',
      };
    }
  };

  // Helper para calcular status em tempo real de cada máquina
  const calcularStatusMaquina = useCallback(
    (maquinaId: string) => {
      // Buscar tarefas ativas nesta máquina
      const tarefaAtiva = tarefas.find(
        t => t.maquina_id === maquinaId && (t.status === 'EM_ANDAMENTO' || t.status === 'PAUSADA')
      );

      if (!tarefaAtiva) {
        return {
          status: 'DISPONIVEL' as const,
          tempoNoEstadoMinutos: 0,
        };
      }

      const tor = torneiros.find(t => t.id === tarefaAtiva.torneiro_id);
      const peca = pecas.find(p => p.nome === tarefaAtiva.peca_nome);
      const op = ordensProducao.find(o => o.id === tarefaAtiva.ordem_producao_id);

      let tempoMinutos = 0;
      if (tarefaAtiva.status === 'PAUSADA') {
        const paradaAberta = paradas.find(p => p.tarefa_id === tarefaAtiva.id && p.hora_fim === null);
        if (paradaAberta) {
          tempoMinutos = calcularDiferencaMinutos(paradaAberta.hora_inicio, new Date());
        }
      } else if (tarefaAtiva.hora_inicio) {
        tempoMinutos = calcularDiferencaMinutos(tarefaAtiva.hora_inicio, new Date());
      }

      return {
        status: (tarefaAtiva.status === 'PAUSADA' ? 'PAUSADO' : 'PRODUZINDO') as 'PRODUZINDO' | 'PAUSADO',
        tarefaAtual: tarefaAtiva,
        torneiroNome: tor?.nome || tarefaAtiva.torneiro_nome,
        pecaNome: peca?.nome || tarefaAtiva.peca_nome,
        numeroOp: op?.numero_op || tarefaAtiva.numero_op,
        tempoNoEstadoMinutos: tempoMinutos,
      };
    },
    [tarefas, torneiros, pecas, ordensProducao, paradas]
  );

  // Indicadores de Produção de Hoje
  const indicadoresHoje: IndicadoresProducao = useMemo(() => {
    const hojeStr = new Date().toISOString().split('T')[0];
    const metaHoje = metas.find(m => m.data === hojeStr) || metas[0] || {
      valor_meta: 3500,
      quantidade_meta: 160,
    };

    // Tarefas concluídas ou em andamento
    let producaoHojeValor = 0;
    let pecasProduzidas = 0;
    let horasProdutivasMinutos = 0;
    let horasParadasMinutos = 0;
    let refugosQuantidade = 0;
    let somaEficienciaPonderada = 0;
    let tarefasComEficiencia = 0;

    tarefas.forEach(t => {
      // Somar valores produzidos
      producaoHojeValor += t.valor_produzido || 0;
      pecasProduzidas += t.quantidade_produzida || 0;
      horasProdutivasMinutos += t.tempo_produtivo_minutos || 0;
      horasParadasMinutos += t.tempo_parado_minutos || 0;
      refugosQuantidade += t.quantidade_refugada || 0;

      if (t.eficiencia && t.eficiencia > 0) {
        somaEficienciaPonderada += t.eficiencia;
        tarefasComEficiencia += 1;
      }
    });

    const atingimentoPercent = metaHoje.valor_meta > 0
      ? Number(((producaoHojeValor / metaHoje.valor_meta) * 100).toFixed(1))
      : 0;

    const eficienciaGeralMedia = tarefasComEficiencia > 0
      ? Number((somaEficienciaPonderada / tarefasComEficiencia).toFixed(1))
      : 0;

    const horasTotaisHoras = horasProdutivasMinutos / 60;
    const valorPorHoraGeral = horasTotaisHoras > 0
      ? Number((producaoHojeValor / horasTotaisHoras).toFixed(2))
      : 0;

    return {
      producaoHojeValor,
      metaValor: metaHoje.valor_meta,
      atingimentoPercent,
      pecasProduzidas,
      horasProdutivasMinutos,
      horasParadasMinutos,
      refugosQuantidade,
      eficienciaGeralMedia,
      valorPorHoraGeral,
    };
  }, [tarefas, metas]);

  return (
    <AppContext.Provider
      value={{
        currentUser,
        currentTorneiro,
        companySettings,
        adminCredentials,
        usersProfiles,
        torneiros,
        maquinas,
        clientes,
        pecas,
        ordensProducao,
        tarefas: tarefas.map(enriquecerTarefa),
        paradas,
        refugos,
        metas,
        historico,
        isLoading,
        isSupabaseConnected,
        iniciarTarefa,
        pausarTarefa,
        retomarTarefa,
        apontarProducaoParcial,
        concluirTarefa,
        criarOrdemProducao,
        editarOrdemProducao,
        excluirOrdemProducao,
        criarTarefa,
        criarTarefaRapida,
        reordenarPrioridadeTarefa,
        reatribuirTorneiroTarefa,
        editarTarefa,
        excluirTarefa,
        salvarTorneiro,
        excluirTorneiro,
        salvarMaquina,
        excluirMaquina,
        salvarPeca,
        excluirPeca,
        salvarCliente,
        excluirCliente,
        salvarMeta,
        salvarMetaDireta,
        atualizarConfiguracoesEmpresa,
        atualizarCredenciaisAdmin,
        limparBancoDeDados,
        loginRapido,
        loginComEmail,
        logout,
        resetarParaDadosDemonstracao,
        sincronizarComSupabase,
        indicadoresHoje,
        calcularStatusMaquina,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp deve ser utilizado dentro de um AppProvider');
  }
  return context;
}
