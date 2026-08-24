import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Wrench,
  Layers,
  Cpu,
  User,
  Users,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  Clock,
  Target,
  DollarSign,
  FileText,
  History,
  Database,
  Download,
  Search,
  Filter,
  Copy,
  Check,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import {
  OrdemProducao,
  Tarefa,
  Torneiro,
  Maquina,
  Peca,
  Cliente,
  Meta,
  OpPriority,
} from '../types/database';
import {
  formatarMoeda,
  formatarMinutosHoras,
  formatarPercentual,
  formatarDataHora,
} from '../lib/calculations';
import { SUPABASE_SQL_SCHEMA } from '../lib/sqlSchema';
import { saveSupabaseCredentials, getSupabaseCredentials } from '../lib/supabaseClient';
import { AdminAiCopilot } from './AdminAiCopilot';

export const AdminCadastros: React.FC = () => {
  const {
    currentUser,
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
    isSupabaseConnected,
    companySettings,
    adminCredentials,
    atualizarConfiguracoesEmpresa,
    atualizarCredenciaisAdmin,
    limparBancoDeDados,
    criarOrdemProducao,
    editarOrdemProducao,
    excluirOrdemProducao,
    criarTarefa,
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
    sincronizarComSupabase,
    resetarParaDadosDemonstracao,
  } = useApp();

  // Sub-aba ativa
  const [subTab, setSubTab] = useState<
    'copilot' | 'ops' | 'tarefas' | 'torneiros' | 'maquinas' | 'pecas' | 'clientes' | 'metas' | 'historico' | 'supabase' | 'configuracoes'
  >('copilot');

  // Estados locais para edição de Configurações da Empresa e Administrador
  const [formCompany, setFormCompany] = useState(companySettings);
  const [formAdmin, setFormAdmin] = useState(adminCredentials);
  const [msgConfigSalva, setMsgConfigSalva] = useState('');

  // Estados dos formulários modais
  const [modalOpAberto, setModalOpAberto] = useState(false);
  const [modalTarefaAberto, setModalTarefaAberto] = useState(false);
  const [modalTorneiroAberto, setModalTorneiroAberto] = useState(false);
  const [modalMaquinaAberto, setModalMaquinaAberto] = useState(false);
  const [modalPecaAberto, setModalPecaAberto] = useState(false);
  const [modalClienteAberto, setModalClienteAberto] = useState(false);
  const [modalMetaAberto, setModalMetaAberto] = useState(false);

  // Estados para criação de OP
  const [formOp, setFormOp] = useState<{
    numero_op: string;
    cliente_id: string;
    peca_id: string;
    quantidade_planejada: number;
    valor_por_peca: number;
    tempo_padrao_minutos: number;
    prioridade: OpPriority;
    prazo: string;
    observacoes: string;
  }>({
    numero_op: '',
    cliente_id: '',
    peca_id: '',
    quantidade_planejada: 50,
    valor_por_peca: 18.0,
    tempo_padrao_minutos: 2.4,
    prioridade: 'MEDIA',
    prazo: new Date().toISOString().split('T')[0],
    observacoes: '',
  });

  // Estados para criação de Tarefa (Despacho)
  const [formTarefa, setFormTarefa] = useState<{
    ordem_producao_id: string;
    torneiro_id: string;
    maquina_id: string;
    quantidade_planejada: number;
    observacao: string;
  }>({
    ordem_producao_id: '',
    torneiro_id: '',
    maquina_id: '',
    quantidade_planejada: 50,
    observacao: '',
  });

  // Estados para Torneiro
  const [formTorneiro, setFormTorneiro] = useState<{
    id?: string;
    nome: string;
    matricula: string;
    telefone: string;
    turno: string;
  }>({
    nome: '',
    matricula: '',
    telefone: '',
    turno: '1º Turno (06:00 - 15:48)',
  });

  // Estados para Máquina
  const [formMaquina, setFormMaquina] = useState<{
    id?: string;
    nome: string;
    codigo: string;
    tipo: string;
  }>({
    nome: '',
    codigo: '',
    tipo: 'Torno CNC',
  });

  // Estados para Peça
  const [formPeca, setFormPeca] = useState<{
    id?: string;
    codigo: string;
    nome: string;
    descricao: string;
    valor_por_peca: number;
    tempo_padrao_minutos: number;
  }>({
    codigo: '',
    nome: '',
    descricao: '',
    valor_por_peca: 20.0,
    tempo_padrao_minutos: 3.0,
  });

  // Estados para Cliente
  const [formCliente, setFormCliente] = useState<{
    id?: string;
    nome: string;
    cnpj: string;
    contato: string;
  }>({
    nome: '',
    cnpj: '',
    contato: '',
  });

  // Estados para Meta
  const [formMeta, setFormMeta] = useState<{
    data: string;
    valor_meta: number;
    quantidade_meta: number;
  }>({
    data: new Date().toISOString().split('T')[0],
    valor_meta: 3500.0,
    quantidade_meta: 160,
  });

  // Estado para Supabase Config
  const initialCreds = getSupabaseCredentials();
  const [supabaseUrlInput, setSupabaseUrlInput] = useState(initialCreds.url);
  const [supabaseKeyInput, setSupabaseKeyInput] = useState(initialCreds.anonKey);
  const [copiadoSql, setCopiadoSql] = useState(false);
  const [msgSupabase, setMsgSupabase] = useState('');

  // Ao selecionar peça no form de OP, carregar preço e tempo padrão automaticamente
  const handlePecaSelecionadaOp = (pecaId: string) => {
    const peca = pecas.find(p => p.id === pecaId);
    setFormOp(prev => ({
      ...prev,
      peca_id: pecaId,
      valor_por_peca: peca ? peca.valor_por_peca : prev.valor_por_peca,
      tempo_padrao_minutos: peca ? peca.tempo_padrao_minutos : prev.tempo_padrao_minutos,
    }));
  };

  // Ao selecionar OP no form de Tarefa, carregar quantidade planejada
  const handleOpSelecionadaTarefa = (opId: string) => {
    const op = ordensProducao.find(o => o.id === opId);
    setFormTarefa(prev => ({
      ...prev,
      ordem_producao_id: opId,
      quantidade_planejada: op ? op.quantidade_planejada : prev.quantidade_planejada,
    }));
  };

  // Submissão OP
  const handleSubmitOp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formOp.numero_op || !formOp.cliente_id || !formOp.peca_id) {
      alert('Preencha o Número da OP, Cliente e Peça.');
      return;
    }

    await criarOrdemProducao({
      numero_op: formOp.numero_op,
      cliente_id: formOp.cliente_id,
      peca_id: formOp.peca_id,
      quantidade_planejada: Number(formOp.quantidade_planejada),
      valor_por_peca: Number(formOp.valor_por_peca),
      tempo_padrao_minutos: Number(formOp.tempo_padrao_minutos),
      prioridade: formOp.prioridade,
      prazo: formOp.prazo,
      status: 'PLANEJADA',
      observacoes: formOp.observacoes,
    });

    setModalOpAberto(false);
    setFormOp({
      numero_op: '',
      cliente_id: '',
      peca_id: '',
      quantidade_planejada: 50,
      valor_por_peca: 18.0,
      tempo_padrao_minutos: 2.4,
      prioridade: 'MEDIA',
      prazo: new Date().toISOString().split('T')[0],
      observacoes: '',
    });
  };

  // Submissão Tarefa (Despacho)
  const handleSubmitTarefa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTarefa.ordem_producao_id || !formTarefa.torneiro_id || !formTarefa.maquina_id) {
      alert('Selecione a OP, o Torneiro e a Máquina.');
      return;
    }

    await criarTarefa({
      ordem_producao_id: formTarefa.ordem_producao_id,
      torneiro_id: formTarefa.torneiro_id,
      maquina_id: formTarefa.maquina_id,
      quantidade_planejada: Number(formTarefa.quantidade_planejada),
      observacao: formTarefa.observacao,
    });

    setModalTarefaAberto(false);
  };

  // Submissão Torneiro
  const handleSubmitTorneiro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTorneiro.nome || !formTorneiro.matricula) {
      alert('Preencha o Nome e a Matrícula do torneiro.');
      return;
    }

    await salvarTorneiro(
      {
        nome: formTorneiro.nome,
        matricula: formTorneiro.matricula,
        telefone: formTorneiro.telefone,
        turno: formTorneiro.turno,
        ativo: true,
      },
      formTorneiro.id
    );

    setModalTorneiroAberto(false);
    setFormTorneiro({ nome: '', matricula: '', telefone: '', turno: '1º Turno (06:00 - 15:48)' });
  };

  // Submissão Máquina
  const handleSubmitMaquina = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formMaquina.nome || !formMaquina.codigo) {
      alert('Preencha o Código e o Nome da máquina.');
      return;
    }

    await salvarMaquina(
      {
        nome: formMaquina.nome,
        codigo: formMaquina.codigo,
        tipo: formMaquina.tipo,
        ativo: true,
      },
      formMaquina.id
    );

    setModalMaquinaAberto(false);
    setFormMaquina({ nome: '', codigo: '', tipo: 'Torno CNC' });
  };

  // Submissão Peça
  const handleSubmitPeca = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPeca.codigo || !formPeca.nome) {
      alert('Preencha o Código e o Nome da peça.');
      return;
    }

    await salvarPeca(
      {
        codigo: formPeca.codigo,
        nome: formPeca.nome,
        descricao: formPeca.descricao,
        valor_por_peca: Number(formPeca.valor_por_peca),
        tempo_padrao_minutos: Number(formPeca.tempo_padrao_minutos),
        ativo: true,
      },
      formPeca.id
    );

    setModalPecaAberto(false);
    setFormPeca({ codigo: '', nome: '', descricao: '', valor_por_peca: 20.0, tempo_padrao_minutos: 3.0 });
  };

  // Submissão Cliente
  const handleSubmitCliente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCliente.nome) {
      alert('Informe o Nome do cliente.');
      return;
    }

    await salvarCliente(
      {
        nome: formCliente.nome,
        cnpj: formCliente.cnpj,
        contato: formCliente.contato,
        ativo: true,
      },
      formCliente.id
    );

    setModalClienteAberto(false);
    setFormCliente({ nome: '', cnpj: '', contato: '' });
  };

  // Submissão Meta
  const handleSubmitMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    await salvarMeta(formMeta.data, Number(formMeta.valor_meta), Number(formMeta.quantidade_meta));
    setModalMetaAberto(false);
  };

  // Copiar SQL
  const handleCopiarSql = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
    setCopiadoSql(true);
    setTimeout(() => setCopiadoSql(false), 3000);
  };

  // Salvar credenciais Supabase
  const handleSalvarCredenciaisSupabase = async () => {
    saveSupabaseCredentials(supabaseUrlInput, supabaseKeyInput);
    const res = await sincronizarComSupabase();
    setMsgSupabase(res.mensagem);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 space-y-6">
      
      {/* CABEÇALHO DO MÓDULO ADMINISTRATIVO */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              ADMINISTRAÇÃO & CADASTROS
            </h1>
            <span className="bg-purple-950 text-purple-300 border border-purple-800 text-[10px] font-bold px-2 py-0.5 rounded">
              PCP & ENGENHARIA
            </span>
          </div>
          <p className="text-xs text-slate-400 font-medium mt-0.5">
            Gerenciamento central de Ordens de Produção, Apontamentos, Recursos, Metas e Banco PostgreSQL
          </p>
        </div>

        {/* Botão de Ação Rápida de Acordo com a Aba */}
        <div className="flex items-center gap-2">
          {subTab === 'ops' && (
            <button
              id="btn-nova-op"
              onClick={() => {
                setFormOp(prev => ({
                  ...prev,
                  cliente_id: clientes[0]?.id || '',
                  peca_id: pecas[0]?.id || '',
                  valor_por_peca: pecas[0]?.valor_por_peca || 18.0,
                  tempo_padrao_minutos: pecas[0]?.tempo_padrao_minutos || 2.4,
                }));
                setModalOpAberto(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs px-3.5 py-2.5 rounded-xl shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              NOVA ORDEM DE PRODUÇÃO (OP)
            </button>
          )}

          {subTab === 'tarefas' && (
            <button
              id="btn-despachar-tarefa"
              onClick={() => {
                setFormTarefa({
                  ordem_producao_id: ordensProducao[0]?.id || '',
                  torneiro_id: torneiros[0]?.id || '',
                  maquina_id: maquinas[0]?.id || '',
                  quantidade_planejada: ordensProducao[0]?.quantidade_planejada || 50,
                  observacao: '',
                });
                setModalTarefaAberto(true);
              }}
              className="bg-blue-600 hover:bg-blue-500 text-white font-black text-xs px-3.5 py-2.5 rounded-xl shadow-lg shadow-blue-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              ATRIBUIR TAREFA A TORNEIRO
            </button>
          )}

          {subTab === 'torneiros' && (
            <button
              onClick={() => {
                setFormTorneiro({ nome: '', matricula: '', telefone: '', turno: '1º Turno (06:00 - 15:48)' });
                setModalTorneiroAberto(true);
              }}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-3.5 py-2.5 rounded-xl shadow-lg transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              CADASTRAR TORNEIRO
            </button>
          )}

          {subTab === 'maquinas' && (
            <button
              onClick={() => {
                setFormMaquina({ nome: '', codigo: '', tipo: 'Torno CNC' });
                setModalMaquinaAberto(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs px-3.5 py-2.5 rounded-xl shadow-lg transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              CADASTRAR MÁQUINA
            </button>
          )}

          {subTab === 'pecas' && (
            <button
              onClick={() => {
                setFormPeca({ codigo: '', nome: '', descricao: '', valor_por_peca: 20.0, tempo_padrao_minutos: 3.0 });
                setModalPecaAberto(true);
              }}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs px-3.5 py-2.5 rounded-xl shadow-lg transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              CADASTRAR PEÇA
            </button>
          )}

          {subTab === 'clientes' && (
            <button
              onClick={() => {
                setFormCliente({ nome: '', cnpj: '', contato: '' });
                setModalClienteAberto(true);
              }}
              className="bg-slate-700 hover:bg-slate-600 text-white font-black text-xs px-3.5 py-2.5 rounded-xl shadow-lg transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              CADASTRAR CLIENTE
            </button>
          )}

          {subTab === 'metas' && (
            <button
              onClick={() => setModalMetaAberto(true)}
              className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs px-3.5 py-2.5 rounded-xl shadow-lg transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              DEFINIR META DIÁRIA
            </button>
          )}
        </div>
      </div>

      {/* NAVEGAÇÃO SECUNDÁRIA (SUB-ABAS) */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-slate-800 text-xs">
        <button
          id="btn-subtab-copilot"
          onClick={() => setSubTab('copilot')}
          className={`px-4 py-2.5 rounded-t-xl font-black whitespace-nowrap transition-all flex items-center gap-2 ${
            subTab === 'copilot'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-slate-950 shadow-lg shadow-emerald-500/20 scale-105 z-10'
              : 'bg-slate-950/80 text-emerald-400 border border-emerald-500/30 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>COPILOT IA (GEMINI)</span>
          <span className="text-[10px] bg-slate-950/50 text-emerald-300 px-1.5 py-0.2 rounded-full font-bold">
            ADM
          </span>
        </button>

        <button
          onClick={() => setSubTab('ops')}
          className={`px-4 py-2 rounded-t-xl font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
            subTab === 'ops'
              ? 'bg-slate-900 text-white border-t-2 border-emerald-500 shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
          }`}
        >
          <Layers className="w-4 h-4 text-emerald-400" />
          Ordens de Produção ({ordensProducao.length})
        </button>

        <button
          onClick={() => setSubTab('tarefas')}
          className={`px-4 py-2 rounded-t-xl font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
            subTab === 'tarefas'
              ? 'bg-slate-900 text-white border-t-2 border-blue-500 shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
          }`}
        >
          <Clock className="w-4 h-4 text-blue-400" />
          Tarefas & Apontamentos ({tarefas.length})
        </button>

        <button
          onClick={() => setSubTab('torneiros')}
          className={`px-4 py-2 rounded-t-xl font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
            subTab === 'torneiros'
              ? 'bg-slate-900 text-white border-t-2 border-amber-500 shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
          }`}
        >
          <User className="w-4 h-4 text-amber-400" />
          Torneiros ({torneiros.length})
        </button>

        <button
          onClick={() => setSubTab('maquinas')}
          className={`px-4 py-2 rounded-t-xl font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
            subTab === 'maquinas'
              ? 'bg-slate-900 text-white border-t-2 border-emerald-500 shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
          }`}
        >
          <Cpu className="w-4 h-4 text-emerald-400" />
          Máquinas ({maquinas.length})
        </button>

        <button
          onClick={() => setSubTab('pecas')}
          className={`px-4 py-2 rounded-t-xl font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
            subTab === 'pecas'
              ? 'bg-slate-900 text-white border-t-2 border-indigo-500 shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
          }`}
        >
          <Wrench className="w-4 h-4 text-indigo-400" />
          Peças ({pecas.length})
        </button>

        <button
          onClick={() => setSubTab('clientes')}
          className={`px-4 py-2 rounded-t-xl font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
            subTab === 'clientes'
              ? 'bg-slate-900 text-white border-t-2 border-slate-400 shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
          }`}
        >
          <Users className="w-4 h-4 text-slate-400" />
          Clientes ({clientes.length})
        </button>

        <button
          onClick={() => setSubTab('metas')}
          className={`px-4 py-2 rounded-t-xl font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
            subTab === 'metas'
              ? 'bg-slate-900 text-white border-t-2 border-amber-500 shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
          }`}
        >
          <Target className="w-4 h-4 text-amber-400" />
          Metas Diárias
        </button>

        <button
          onClick={() => setSubTab('historico')}
          className={`px-4 py-2 rounded-t-xl font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
            subTab === 'historico'
              ? 'bg-slate-900 text-white border-t-2 border-cyan-500 shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
          }`}
        >
          <History className="w-4 h-4 text-cyan-400" />
          Histórico & Auditoria ({historico.length})
        </button>

        <button
          onClick={() => setSubTab('supabase')}
          className={`px-4 py-2 rounded-t-xl font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
            subTab === 'supabase'
              ? 'bg-slate-900 text-white border-t-2 border-emerald-400 shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
          }`}
        >
          <Database className="w-4 h-4 text-emerald-400" />
          Supabase & SQL
        </button>

        <button
          id="btn-subtab-configuracoes"
          onClick={() => setSubTab('configuracoes')}
          className={`px-4 py-2 rounded-t-xl font-bold whitespace-nowrap transition-colors flex items-center gap-2 ${
            subTab === 'configuracoes'
              ? 'bg-slate-900 text-white border-t-2 border-emerald-500 shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
          }`}
        >
          <Sparkles className="w-4 h-4 text-emerald-400" />
          Configurações & Login ADM
        </button>
      </div>

      {/* ==================================================================== */}
      {/* CONTEÚDO DAS SUB-ABAS */}
      {/* ==================================================================== */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
        
        {/* SUB-ABA: COPILOT IA (GEMINI 3.7 FLASH) */}
        {subTab === 'copilot' && (
          <div className="space-y-4">
            <AdminAiCopilot />
          </div>
        )}

        {/* SUB-ABA: ORDENS DE PRODUÇÃO */}
        {subTab === 'ops' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Ordens de Produção (OPs)</h3>
              <span className="text-xs text-slate-400">{ordensProducao.length} cadastradas</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                    <th className="py-2.5 px-3">Número OP</th>
                    <th className="py-2.5 px-3">Cliente</th>
                    <th className="py-2.5 px-3">Peça Usinada</th>
                    <th className="py-2.5 px-2 text-right">Qtd Plan.</th>
                    <th className="py-2.5 px-2 text-right">R$ / Peça</th>
                    <th className="py-2.5 px-2 text-right">Tempo Padrão</th>
                    <th className="py-2.5 px-2 text-right">Valor Total Previsto</th>
                    <th className="py-2.5 px-2 text-center">Prioridade</th>
                    <th className="py-2.5 px-2 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {ordensProducao.map(op => (
                    <tr key={op.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3">
                        <span className="bg-emerald-950 text-emerald-300 border border-emerald-800 font-mono font-black px-2 py-0.5 rounded text-xs">
                          OP {op.numero_op}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-semibold text-white">{op.cliente_nome || '--'}</td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-white">{op.peca_nome || '--'}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{op.peca_codigo}</div>
                      </td>
                      <td className="py-3 px-2 text-right font-black text-white">{op.quantidade_planejada} pçs</td>
                      <td className="py-3 px-2 text-right text-emerald-400 font-bold">{formatarMoeda(op.valor_por_peca)}</td>
                      <td className="py-3 px-2 text-right font-mono text-slate-300">{op.tempo_padrao_minutos} min</td>
                      <td className="py-3 px-2 text-right font-black text-white">
                        {formatarMoeda(op.quantidade_planejada * op.valor_por_peca)}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            op.prioridade === 'URGENTE'
                              ? 'bg-red-950 text-red-400 border border-red-800'
                              : op.prioridade === 'ALTA'
                              ? 'bg-amber-950 text-amber-400 border border-amber-800'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {op.prioridade}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-center">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            op.status === 'CONCLUIDA'
                              ? 'bg-emerald-950 text-emerald-400'
                              : op.status === 'EM_PRODUCAO'
                              ? 'bg-blue-950 text-blue-400'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {op.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => {
                            if (confirm(`Deseja excluir a OP ${op.numero_op}?`)) {
                              excluirOrdemProducao(op.id);
                            }
                          }}
                          className="p-1 text-slate-400 hover:text-red-400 transition-colors"
                          title="Excluir OP"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUB-ABA: TAREFAS & APONTAMENTOS */}
        {subTab === 'tarefas' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Tarefas Distribuídas aos Torneiros</h3>
              <span className="text-xs text-slate-400">{tarefas.length} tarefas</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                    <th className="py-2.5 px-3">OP</th>
                    <th className="py-2.5 px-3">Torneiro</th>
                    <th className="py-2.5 px-3">Máquina</th>
                    <th className="py-2.5 px-2 text-right">Qtd Plan.</th>
                    <th className="py-2.5 px-2 text-right">Qtd Prod.</th>
                    <th className="py-2.5 px-2 text-right">Refugos</th>
                    <th className="py-2.5 px-2 text-right">Valor Prod.</th>
                    <th className="py-2.5 px-2 text-right">Eficiência</th>
                    <th className="py-2.5 px-2 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {tarefas.map(tar => (
                    <tr key={tar.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3">
                        <span className="bg-slate-800 text-emerald-300 font-mono font-bold px-2 py-0.5 rounded">
                          OP {tar.numero_op}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-bold text-white">{tar.torneiro_nome}</td>
                      <td className="py-3 px-3 text-amber-300 font-bold">{tar.maquina_codigo}</td>
                      <td className="py-3 px-2 text-right text-slate-300">{tar.quantidade_planejada}</td>
                      <td className="py-3 px-2 text-right font-black text-emerald-400">{tar.quantidade_produzida}</td>
                      <td className="py-3 px-2 text-right font-bold text-red-400">{tar.quantidade_refugada}</td>
                      <td className="py-3 px-2 text-right font-black text-white">{formatarMoeda(tar.valor_produzido)}</td>
                      <td className="py-3 px-2 text-right font-bold text-emerald-400">
                        {tar.eficiencia > 0 ? formatarPercentual(tar.eficiencia) : '--'}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded ${
                            tar.status === 'EM_ANDAMENTO'
                              ? 'bg-emerald-950 text-emerald-400'
                              : tar.status === 'PAUSADA'
                              ? 'bg-amber-950 text-amber-400'
                              : tar.status === 'CONCLUIDA'
                              ? 'bg-blue-950 text-blue-400'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {tar.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => {
                            if (confirm(`Deseja excluir a tarefa da OP ${tar.numero_op}?`)) {
                              excluirTarefa(tar.id);
                            }
                          }}
                          className="p-1 text-slate-400 hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUB-ABA: TORNEIROS */}
        {subTab === 'torneiros' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Torneiros e Operadores de Usinagem</h3>
              <span className="text-xs text-slate-400">{torneiros.length} operadores</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {torneiros.map(tor => (
                <div key={tor.id} className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-sm">
                      <User className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white">{tor.nome}</h4>
                      <p className="text-[11px] text-slate-400">Matrícula: {tor.matricula}</p>
                      <p className="text-[10px] text-amber-300 font-medium">{tor.turno || '1º Turno'}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      if (confirm(`Excluir torneiro ${tor.nome}?`)) {
                        excluirTorneiro(tor.id);
                      }
                    }}
                    className="p-1.5 text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SUB-ABA: MÁQUINAS */}
        {subTab === 'maquinas' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Parque Fabril de Máquinas</h3>
              <span className="text-xs text-slate-400">{maquinas.length} máquinas</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {maquinas.map(maq => (
                <div key={maq.id} className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-sm">
                      <Cpu className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white">{maq.codigo}</h4>
                      <p className="text-[11px] text-slate-400">{maq.nome}</p>
                      <span className="text-[10px] text-emerald-400 font-bold">{maq.tipo}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      if (confirm(`Excluir máquina ${maq.codigo}?`)) {
                        excluirMaquina(maq.id);
                      }
                    }}
                    className="p-1.5 text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SUB-ABA: PEÇAS */}
        {subTab === 'pecas' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Catálogo de Peças Usinadas</h3>
              <span className="text-xs text-slate-400">{pecas.length} peças cadastradas</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {pecas.map(p => (
                <div key={p.id} className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 flex flex-col justify-between space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="bg-indigo-950 text-indigo-300 font-mono font-black text-xs px-2 py-0.5 rounded border border-indigo-800">
                        {p.codigo}
                      </span>
                      <h4 className="text-base font-black text-white mt-1">{p.nome}</h4>
                      <p className="text-xs text-slate-400">{p.descricao || 'Sem descrição técnica'}</p>
                    </div>
                    <button
                      onClick={() => {
                        if (confirm(`Excluir peça ${p.nome}?`)) {
                          excluirPeca(p.id);
                        }
                      }}
                      className="p-1.5 text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/80 text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Valor / Peça</span>
                      <strong className="text-emerald-400 font-black">{formatarMoeda(p.valor_por_peca)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Tempo Padrão</span>
                      <strong className="text-white font-black">{p.tempo_padrao_minutos} min</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SUB-ABA: CLIENTES */}
        {subTab === 'clientes' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Clientes Industriais</h3>
              <span className="text-xs text-slate-400">{clientes.length} clientes</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {clientes.map(c => (
                <div key={c.id} className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-black text-white">{c.nome}</h4>
                    <p className="text-[11px] text-slate-400 font-mono">{c.cnpj || 'CNPJ não informado'}</p>
                    <p className="text-[10px] text-slate-500">{c.contato || 'Sem contato cadastrado'}</p>
                  </div>
                  <button
                    onClick={() => {
                      if (confirm(`Excluir cliente ${c.nome}?`)) {
                        excluirCliente(c.id);
                      }
                    }}
                    className="p-1.5 text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SUB-ABA: METAS */}
        {subTab === 'metas' && (
          <div className="space-y-4 max-w-xl">
            <h3 className="text-base font-bold text-white">Definição de Metas da Fábrica</h3>
            <p className="text-xs text-slate-400">
              Configure as metas financeiras e de volume para cálculo de atingimento no painel de Gestão à Vista.
            </p>

            <form onSubmit={handleSubmitMeta} className="space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Data da Meta:</label>
                <input
                  type="date"
                  value={formMeta.data}
                  onChange={e => setFormMeta({ ...formMeta, data: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Meta em Valor (R$):</label>
                <input
                  type="number"
                  step="0.01"
                  value={formMeta.valor_meta}
                  onChange={e => setFormMeta({ ...formMeta, valor_meta: parseFloat(e.target.value) || 0 })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-xs text-emerald-400 font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Meta em Quantidade de Peças:</label>
                <input
                  type="number"
                  value={formMeta.quantidade_meta}
                  onChange={e => setFormMeta({ ...formMeta, quantidade_meta: parseInt(e.target.value) || 0 })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-xs text-white font-bold"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs py-3 rounded-xl uppercase transition-colors"
              >
                SALVAR META DO TURNO
              </button>
            </form>
          </div>
        )}

        {/* SUB-ABA: HISTÓRICO & AUDITORIA */}
        {subTab === 'historico' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Trilha de Auditoria do Chão de Fábrica</h3>
              <span className="text-xs text-slate-400">{historico.length} eventos registrados</span>
            </div>

            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {historico.map(hist => (
                <div
                  key={hist.id}
                  className="bg-slate-950/80 border border-slate-800/80 p-3 rounded-xl flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="bg-slate-800 text-cyan-300 font-mono font-bold text-[10px] px-2 py-0.5 rounded">
                        {hist.acao}
                      </span>
                      <strong className="text-white">{hist.usuario_nome || 'Sistema'}</strong>
                    </div>
                    <p className="text-slate-300 text-xs">{hist.detalhes}</p>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono whitespace-nowrap">
                    {formatarDataHora(hist.data_hora)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SUB-ABA: SUPABASE & SQL */}
        {subTab === 'supabase' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Database className="w-5 h-5 text-emerald-400" />
                  Conexão Supabase / PostgreSQL & Script SQL DDL
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Schema completo pronto para execução no SQL Editor do Supabase com tabelas, chaves, RLS e dados de seed.
                </p>
              </div>

              <button
                onClick={handleCopiarSql}
                className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs px-3.5 py-2 rounded-xl transition-colors flex items-center gap-1.5"
              >
                {copiadoSql ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiadoSql ? 'SQL COPIADO!' : 'COPIAR SCRIPT SQL COMPLETO'}
              </button>
            </div>

            {/* Configuração de Conexão Supabase */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
              <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                Credenciais de Conexão do Projeto Supabase:
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    URL do Projeto Supabase (VITE_SUPABASE_URL):
                  </label>
                  <input
                    type="text"
                    value={supabaseUrlInput}
                    onChange={e => setSupabaseUrlInput(e.target.value)}
                    placeholder="https://your-project.supabase.co"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    Chave Pública Anônima (VITE_SUPABASE_ANON_KEY):
                  </label>
                  <input
                    type="password"
                    value={supabaseKeyInput}
                    onChange={e => setSupabaseKeyInput(e.target.value)}
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5..."
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleSalvarCredenciaisSupabase}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-4 py-2 rounded-xl transition-colors"
                >
                  Testar e Salvar Conexão
                </button>

                {msgSupabase && (
                  <span className="text-xs text-slate-300 bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700">
                    {msgSupabase}
                  </span>
                )}
              </div>
            </div>

            {/* Visualizador de Código SQL */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-slate-400 uppercase">
                  Script SQL DDL (PostgreSQL / Supabase):
                </span>
                <span className="text-[10px] text-slate-500">
                  Compatível com Supabase SQL Editor e migrations PostgreSQL
                </span>
              </div>
              <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-slate-300 font-mono text-[11px] max-h-96 overflow-y-auto overflow-x-auto leading-relaxed">
                {SUPABASE_SQL_SCHEMA}
              </pre>
            </div>
          </div>
        )}

        {/* SUB-ABA: CONFIGURAÇÕES DA EMPRESA & LOGIN ADM (EDITAR TUDO PELO APP) */}
        {subTab === 'configuracoes' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-emerald-400" />
                  Painel de Personalização Total & Acesso do Administrador
                </h3>
                <p className="text-xs text-slate-400">
                  Configure a identidade da sua usinagem, personalize o login do administrador e inicie com o app limpo.
                </p>
              </div>
              {msgConfigSalva && (
                <span className="text-xs font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-800 px-3 py-1.5 rounded-lg animate-fade-in">
                  ✓ {msgConfigSalva}
                </span>
              )}
            </div>

            {/* SEÇÃO 1: CREDENCIAIS DO ADMINISTRADOR */}
            <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                  ADM
                </span>
                <div>
                  <h4 className="text-sm font-bold text-white">Credenciais de Acesso do Administrador</h4>
                  <p className="text-xs text-slate-400">Edite seu nome, e-mail de login e senha para gerenciar o sistema</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">Nome do Administrador:</label>
                  <input
                    type="text"
                    value={formAdmin.nome}
                    onChange={e => setFormAdmin({ ...formAdmin, nome: e.target.value })}
                    placeholder="Ex: Roberto Silveira"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-medium focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">Email / Usuário de Login:</label>
                  <input
                    type="text"
                    value={formAdmin.email}
                    onChange={e => setFormAdmin({ ...formAdmin, email: e.target.value })}
                    placeholder="admin@fluidusinagem.com.br"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-medium focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">Senha do Administrador:</label>
                  <input
                    type="text"
                    value={formAdmin.senhaHash}
                    onChange={e => setFormAdmin({ ...formAdmin, senhaHash: e.target.value })}
                    placeholder="admin123"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-emerald-400 font-mono font-bold focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  id="btn-salvar-cred-admin"
                  type="button"
                  onClick={() => {
                    atualizarCredenciaisAdmin(formAdmin);
                    setMsgConfigSalva('Login do Administrador atualizado com sucesso!');
                    setTimeout(() => setMsgConfigSalva(''), 4000);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-emerald-600/20 transition-all cursor-pointer"
                >
                  SALVAR CREDENCIAIS DO ADM
                </button>
              </div>
            </div>

            {/* SEÇÃO 2: DADOS E IDENTIDADE DA EMPRESA */}
            <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold">
                  EMP
                </span>
                <div>
                  <h4 className="text-sm font-bold text-white">Dados e Identidade Visual da Usinagem</h4>
                  <p className="text-xs text-slate-400">Personalize o nome da empresa, subtítulo, CNPJ e contatos exibidos no app</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">Nome da Empresa:</label>
                  <input
                    type="text"
                    value={formCompany.nomeEmpresa}
                    onChange={e => setFormCompany({ ...formCompany, nomeEmpresa: e.target.value })}
                    placeholder="Ex: FLUID USINAGEM"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-medium focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">Slogan / Subtítulo:</label>
                  <input
                    type="text"
                    value={formCompany.slogan}
                    onChange={e => setFormCompany({ ...formCompany, slogan: e.target.value })}
                    placeholder="Ex: USINAGEM & CALDEIRARIA"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-medium focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">CNPJ:</label>
                  <input
                    type="text"
                    value={formCompany.cnpj}
                    onChange={e => setFormCompany({ ...formCompany, cnpj: e.target.value })}
                    placeholder="00.000.000/0001-00"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-medium focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">Telefone / WhatsApp:</label>
                  <input
                    type="text"
                    value={formCompany.telefone}
                    onChange={e => setFormCompany({ ...formCompany, telefone: e.target.value })}
                    placeholder="(00) 00000-0000"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-medium focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  id="btn-salvar-dados-empresa"
                  type="button"
                  onClick={() => {
                    atualizarConfiguracoesEmpresa(formCompany);
                    setMsgConfigSalva('Dados da Empresa atualizados com sucesso!');
                    setTimeout(() => setMsgConfigSalva(''), 4000);
                  }}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-blue-600/20 transition-all cursor-pointer"
                >
                  SALVAR DADOS DA EMPRESA
                </button>
              </div>
            </div>

            {/* SEÇÃO 3: CONTROLE DE BASE DE DADOS (LIMPO OU DEMO) */}
            <div className="bg-slate-950 p-5 rounded-2xl border border-red-900/40 space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-red-500/20 text-red-400 flex items-center justify-center font-bold">
                  DB
                </span>
                <div>
                  <h4 className="text-sm font-bold text-white">Gerenciamento da Base de Dados</h4>
                  <p className="text-xs text-slate-400">
                    Limpe todos os dados de teste para começar do zero com seus próprios cadastros, ou carregue dados de demonstração.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <button
                  id="btn-limpar-banco"
                  type="button"
                  onClick={() => {
                    if (window.confirm('Tem certeza que deseja LIMPAR todos os dados do aplicativo para iniciar com o sistema 100% limpo?')) {
                      limparBancoDeDados();
                      setMsgConfigSalva('Aplicativo limpo com sucesso! Pronto para seus cadastros.');
                      setTimeout(() => setMsgConfigSalva(''), 5000);
                    }
                  }}
                  className="bg-red-600 hover:bg-red-500 text-white font-black text-xs px-5 py-3 rounded-xl shadow-lg shadow-red-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  LIMPAR APLICATIVO (INICIAR LIMPO)
                </button>

                <button
                  id="btn-restaurar-demo"
                  type="button"
                  onClick={() => {
                    if (window.confirm('Deseja carregar os dados de demonstração para testes?')) {
                      resetarParaDadosDemonstracao();
                      setMsgConfigSalva('Dados de demonstração carregados com sucesso.');
                      setTimeout(() => setMsgConfigSalva(''), 4000);
                    }
                  }}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-3 rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <History className="w-4 h-4" />
                  Carregar Dados de Demonstração (Opcional)
                </button>
              </div>
            </div>

          </div>
        )}

      </div>

      {/* ==================================================================== */}
      {/* MODAIS DE CADASTRO */}
      {/* ==================================================================== */}
      
      {/* Modal Criar OP */}
      {modalOpAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-fade-in">
            <div className="bg-emerald-950/80 p-4 border-b border-emerald-800 flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-emerald-400" />
                CADASTRAR ORDEM DE PRODUÇÃO (OP)
              </h3>
              <button onClick={() => setModalOpAberto(false)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <form onSubmit={handleSubmitOp} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">Número da OP:</label>
                  <input
                    type="text"
                    required
                    value={formOp.numero_op}
                    onChange={e => setFormOp({ ...formOp, numero_op: e.target.value })}
                    placeholder="Ex: 1258"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">Prioridade:</label>
                  <select
                    value={formOp.prioridade}
                    onChange={e => setFormOp({ ...formOp, prioridade: e.target.value as OpPriority })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold"
                  >
                    <option value="BAIXA">BAIXA</option>
                    <option value="MEDIA">MÉDIA</option>
                    <option value="ALTA">ALTA</option>
                    <option value="URGENTE">URGENTE</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Cliente:</label>
                <select
                  value={formOp.cliente_id}
                  onChange={e => setFormOp({ ...formOp, cliente_id: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white"
                >
                  {clientes.map(c => (
                    <option key={c.id} value={c.id}>{c.nome}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Peça a Usinar:</label>
                <select
                  value={formOp.peca_id}
                  onChange={e => handlePecaSelecionadaOp(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold text-amber-300"
                >
                  {pecas.map(p => (
                    <option key={p.id} value={p.id}>{p.codigo} • {p.nome} (R$ {p.valor_por_peca.toFixed(2)})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">Qtd Peças:</label>
                  <input
                    type="number"
                    min="1"
                    value={formOp.quantidade_planejada}
                    onChange={e => setFormOp({ ...formOp, quantidade_planejada: parseInt(e.target.value) || 1 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">R$ / Peça:</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formOp.valor_por_peca}
                    onChange={e => setFormOp({ ...formOp, valor_por_peca: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-emerald-400 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">Tempo Padrão (min):</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formOp.tempo_padrao_minutos}
                    onChange={e => setFormOp({ ...formOp, tempo_padrao_minutos: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Prazo de Entrega:</label>
                <input
                  type="date"
                  value={formOp.prazo}
                  onChange={e => setFormOp({ ...formOp, prazo: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Observações Técnicas:</label>
                <textarea
                  rows={2}
                  value={formOp.observacoes}
                  onChange={e => setFormOp({ ...formOp, observacoes: e.target.value })}
                  placeholder="Ex: Tolerância dimensional h6, rugosidade N6, aço 1045..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpAberto(false)}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black py-3 rounded-xl uppercase"
                >
                  CRIAR ORDEM DE PRODUÇÃO
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Despachar Tarefa */}
      {modalTarefaAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-fade-in">
            <div className="bg-blue-950/80 p-4 border-b border-blue-800 flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-400" />
                ATRIBUIR TAREFA A TORNEIRO
              </h3>
              <button onClick={() => setModalTarefaAberto(false)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <form onSubmit={handleSubmitTarefa} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Selecione a OP:</label>
                <select
                  value={formTarefa.ordem_producao_id}
                  onChange={e => handleOpSelecionadaTarefa(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold text-emerald-300"
                >
                  {ordensProducao.map(o => (
                    <option key={o.id} value={o.id}>
                      OP {o.numero_op} • {o.peca_nome} ({o.quantidade_planejada} pçs)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Torneiro Responsável:</label>
                <select
                  value={formTarefa.torneiro_id}
                  onChange={e => setFormTarefa({ ...formTarefa, torneiro_id: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold text-amber-300"
                >
                  {torneiros.map(t => (
                    <option key={t.id} value={t.id}>{t.nome} ({t.matricula})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Máquina / Torno:</label>
                <select
                  value={formTarefa.maquina_id}
                  onChange={e => setFormTarefa({ ...formTarefa, maquina_id: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold"
                >
                  {maquinas.map(m => (
                    <option key={m.id} value={m.id}>{m.codigo} - {m.nome}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Quantidade Atribuída:</label>
                <input
                  type="number"
                  min="1"
                  value={formTarefa.quantidade_planejada}
                  onChange={e => setFormTarefa({ ...formTarefa, quantidade_planejada: parseInt(e.target.value) || 1 })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold text-base"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Observações para o Operador:</label>
                <input
                  type="text"
                  value={formTarefa.observacao}
                  onChange={e => setFormTarefa({ ...formTarefa, observacao: e.target.value })}
                  placeholder="Ex: Cuidado com o acabamento da rosca..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalTarefaAberto(false)}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black py-3 rounded-xl uppercase"
                >
                  DESPACHAR TAREFA
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Torneiro */}
      {modalTorneiroAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl p-5 space-y-4">
            <h3 className="text-base font-black text-white">Cadastrar Torneiro</h3>
            <form onSubmit={handleSubmitTorneiro} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Nome Completo:</label>
                <input
                  type="text"
                  required
                  value={formTorneiro.nome}
                  onChange={e => setFormTorneiro({ ...formTorneiro, nome: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Matrícula:</label>
                <input
                  type="text"
                  required
                  value={formTorneiro.matricula}
                  onChange={e => setFormTorneiro({ ...formTorneiro, matricula: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Turno:</label>
                <input
                  type="text"
                  value={formTorneiro.turno}
                  onChange={e => setFormTorneiro({ ...formTorneiro, turno: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button type="button" onClick={() => setModalTorneiroAberto(false)} className="bg-slate-800 p-2.5 rounded-xl font-bold">Cancelar</button>
                <button type="submit" className="bg-amber-500 text-slate-950 p-2.5 rounded-xl font-black">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Máquina */}
      {modalMaquinaAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl p-5 space-y-4">
            <h3 className="text-base font-black text-white">Cadastrar Máquina</h3>
            <form onSubmit={handleSubmitMaquina} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Código (Ex: TORNO 05):</label>
                <input
                  type="text"
                  required
                  value={formMaquina.codigo}
                  onChange={e => setFormMaquina({ ...formMaquina, codigo: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Nome / Modelo do Equipamento:</label>
                <input
                  type="text"
                  required
                  value={formMaquina.nome}
                  onChange={e => setFormMaquina({ ...formMaquina, nome: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Tipo:</label>
                <input
                  type="text"
                  value={formMaquina.tipo}
                  onChange={e => setFormMaquina({ ...formMaquina, tipo: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button type="button" onClick={() => setModalMaquinaAberto(false)} className="bg-slate-800 p-2.5 rounded-xl font-bold">Cancelar</button>
                <button type="submit" className="bg-emerald-600 text-slate-950 p-2.5 rounded-xl font-black">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Peça */}
      {modalPecaAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl p-5 space-y-4">
            <h3 className="text-base font-black text-white">Cadastrar Peça Usinada</h3>
            <form onSubmit={handleSubmitPeca} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Código da Peça (Ex: EX-50MM):</label>
                <input
                  type="text"
                  required
                  value={formPeca.codigo}
                  onChange={e => setFormPeca({ ...formPeca, codigo: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Nome da Peça:</label>
                <input
                  type="text"
                  required
                  value={formPeca.nome}
                  onChange={e => setFormPeca({ ...formPeca, nome: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">Valor / Peça (R$):</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formPeca.valor_por_peca}
                    onChange={e => setFormPeca({ ...formPeca, valor_por_peca: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-emerald-400 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold uppercase mb-1">Tempo Padrão (min):</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formPeca.tempo_padrao_minutos}
                    onChange={e => setFormPeca({ ...formPeca, tempo_padrao_minutos: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Descrição Técnica:</label>
                <textarea
                  rows={2}
                  value={formPeca.descricao}
                  onChange={e => setFormPeca({ ...formPeca, descricao: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button type="button" onClick={() => setModalPecaAberto(false)} className="bg-slate-800 p-2.5 rounded-xl font-bold">Cancelar</button>
                <button type="submit" className="bg-indigo-600 text-white p-2.5 rounded-xl font-black">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cliente */}
      {modalClienteAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl p-5 space-y-4">
            <h3 className="text-base font-black text-white">Cadastrar Cliente</h3>
            <form onSubmit={handleSubmitCliente} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Razão Social / Nome:</label>
                <input
                  type="text"
                  required
                  value={formCliente.nome}
                  onChange={e => setFormCliente({ ...formCliente, nome: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">CNPJ:</label>
                <input
                  type="text"
                  value={formCliente.cnpj}
                  onChange={e => setFormCliente({ ...formCliente, cnpj: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-bold uppercase mb-1">Contato / Telefone:</label>
                <input
                  type="text"
                  value={formCliente.contato}
                  onChange={e => setFormCliente({ ...formCliente, contato: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button type="button" onClick={() => setModalClienteAberto(false)} className="bg-slate-800 p-2.5 rounded-xl font-bold">Cancelar</button>
                <button type="submit" className="bg-slate-700 text-white p-2.5 rounded-xl font-black">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
