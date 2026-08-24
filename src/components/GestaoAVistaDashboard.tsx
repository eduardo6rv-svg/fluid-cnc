import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  TrendingUp,
  Target,
  DollarSign,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Tv,
  Filter,
  Wrench,
  Layers,
  BarChart3,
  Calendar,
  Activity,
  Cpu,
  User,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Sliders,
  Settings,
  Plus,
  Flame,
  UserCheck,
  Eye,
  EyeOff,
  Save,
  Check,
  Zap,
} from 'lucide-react';
import {
  formatarMoeda,
  formatarMinutosHoras,
  formatarPercentual,
  calcularDiferencaMinutos,
} from '../lib/calculations';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { OpPriority, Tarefa } from '../types/database';

interface GestaoAVistaProps {
  onOpenTvMode?: () => void;
}

// Configuração persistente do layout do Dashboard
interface DashboardLayoutConfig {
  showKpiCards: boolean;
  showMachinesFloor: boolean;
  showQuickDispatch: boolean;
  showTorneirosRanking: boolean;
  showMachinesTable: boolean;
  showChartsAnalytics: boolean;
  showProductionQueue: boolean;
  hideFinancialValues: boolean;
}

const STORAGE_KEY_DASH_CONFIG = 'gestao_usinagem_dashboard_config_v2';

export const GestaoAVistaDashboard: React.FC<GestaoAVistaProps> = ({ onOpenTvMode }) => {
  const {
    currentUser,
    torneiros,
    maquinas,
    pecas,
    clientes,
    ordensProducao,
    tarefas,
    paradas,
    refugos,
    metas,
    indicadoresHoje,
    calcularStatusMaquina,
    criarTarefaRapida,
    reordenarPrioridadeTarefa,
    reatribuirTorneiroTarefa,
    salvarMetaDireta,
  } = useApp();

  // Layout configurável do dashboard
  const [layoutConfig, setLayoutConfig] = useState<DashboardLayoutConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DASH_CONFIG);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      showKpiCards: true,
      showMachinesFloor: true,
      showQuickDispatch: true,
      showTorneirosRanking: true,
      showMachinesTable: true,
      showChartsAnalytics: true,
      showProductionQueue: true,
      hideFinancialValues: false,
    };
  });

  // Modais de Edição do Dashboard e Despacho
  const [isEditorModalOpen, setIsEditorModalOpen] = useState<boolean>(false);
  const [isDespachoModalOpen, setIsDespachoModalOpen] = useState<boolean>(false);
  const [isMetaModalOpen, setIsMetaModalOpen] = useState<boolean>(false);

  // Estados do formulário de Despacho Rápido do Diretor
  const [despachoNumeroOp, setDespachoNumeroOp] = useState<string>('');
  const [despachoPecaId, setDespachoPecaId] = useState<string>('');
  const [despachoTorneiroId, setDespachoTorneiroId] = useState<string>('');
  const [despachoMaquinaId, setDespachoMaquinaId] = useState<string>('');
  const [despachoQtd, setDespachoQtd] = useState<number>(20);
  const [despachoPrioridade, setDespachoPrioridade] = useState<OpPriority>('ALTA');
  const [despachoObs, setDespachoObs] = useState<string>('');
  const [despachoFeedback, setDespachoFeedback] = useState<string | null>(null);

  // Estados do ajuste de meta
  const [novaMetaValor, setNovaMetaValor] = useState<number>(indicadoresHoje.metaValor || 3500);
  const [novaMetaQtd, setNovaMetaQtd] = useState<number>(160);

  // Filtros de visualização
  const [filtroPeriodo, setFiltroPeriodo] = useState<'HOJE' | 'SEMANA' | 'MES' | 'TODOS'>('HOJE');
  const [filtroTorneiro, setFiltroTorneiro] = useState<string>('TODOS');
  const [filtroMaquina, setFiltroMaquina] = useState<string>('TODOS');
  const [filtroOp, setFiltroOp] = useState<string>('TODAS');

  // Inicializar defaults do despacho
  useEffect(() => {
    if (pecas.length > 0 && !despachoPecaId) setDespachoPecaId(pecas[0].id);
    if (torneiros.length > 0 && !despachoTorneiroId) setDespachoTorneiroId(torneiros[0].id);
    if (maquinas.length > 0 && !despachoMaquinaId) setDespachoMaquinaId(maquinas[0].id);
    if (!despachoNumeroOp) setDespachoNumeroOp('OP-' + Math.floor(1000 + Math.random() * 9000));
  }, [pecas, torneiros, maquinas]);

  // Salvar configuração no localStorage
  const handleToggleLayout = (key: keyof DashboardLayoutConfig) => {
    setLayoutConfig(prev => {
      const updated = { ...prev, [key]: !prev[key] };
      localStorage.setItem(STORAGE_KEY_DASH_CONFIG, JSON.stringify(updated));
      return updated;
    });
  };

  const handleSalvarMeta = async () => {
    await salvarMetaDireta(novaMetaValor, novaMetaQtd);
    setIsMetaModalOpen(false);
  };

  const handleExecutarDespacho = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!despachoTorneiroId || !despachoMaquinaId || despachoQtd <= 0) {
      alert('Preencha os campos obrigatórios.');
      return;
    }

    const pecaSel = pecas.find(p => p.id === despachoPecaId);

    await criarTarefaRapida({
      numero_op: despachoNumeroOp || undefined,
      peca_id: despachoPecaId,
      peca_nome_custom: pecaSel?.nome,
      torneiro_id: despachoTorneiroId,
      maquina_id: despachoMaquinaId,
      quantidade_planejada: Number(despachoQtd),
      valor_por_peca: pecaSel?.valor_por_peca || 25,
      tempo_padrao_minutos: pecaSel?.tempo_padrao_minutos || 15,
      prioridade: despachoPrioridade,
      observacao: despachoObs || undefined,
    });

    setDespachoFeedback(`OP ${despachoNumeroOp} despachada com sucesso!`);
    setTimeout(() => setDespachoFeedback(null), 4000);
    setIsDespachoModalOpen(false);
    setDespachoNumeroOp('OP-' + Math.floor(1000 + Math.random() * 9000));
    setDespachoObs('');
  };

  // Filtragem de tarefas
  const tarefasFiltradas = useMemo(() => {
    const hojeStr = new Date().toISOString().split('T')[0];

    return tarefas.filter(t => {
      if (filtroPeriodo === 'HOJE') {
        const dataTar = (t.hora_inicio || t.created_at || '').split('T')[0];
        if (dataTar && dataTar !== hojeStr) return false;
      }
      if (filtroTorneiro !== 'TODOS' && t.torneiro_id !== filtroTorneiro) return false;
      if (filtroMaquina !== 'TODOS' && t.maquina_id !== filtroMaquina) return false;
      if (filtroOp !== 'TODAS' && t.numero_op !== filtroOp && t.ordem_producao_id !== filtroOp) return false;
      return true;
    });
  }, [tarefas, filtroPeriodo, filtroTorneiro, filtroMaquina, filtroOp]);

  // Indicadores consolidados
  const metricasConsolidadas = useMemo(() => {
    let valorTotal = 0;
    let pecasTotal = 0;
    let minutosProdutivos = 0;
    let minutosParados = 0;
    let refugosTotal = 0;
    let somaEficiencia = 0;
    let countEficiencia = 0;

    tarefasFiltradas.forEach(t => {
      valorTotal += t.valor_produzido || 0;
      pecasTotal += t.quantidade_produzida || 0;
      minutosProdutivos += t.tempo_produtivo_minutos || 0;
      minutosParados += t.tempo_parado_minutos || 0;
      refugosTotal += t.quantidade_refugada || 0;

      if (t.eficiencia && t.eficiencia > 0) {
        somaEficiencia += t.eficiencia;
        countEficiencia += 1;
      }
    });

    const metaValor = indicadoresHoje.metaValor;
    const atingimento = metaValor > 0 ? Number(((valorTotal / metaValor) * 100).toFixed(1)) : 0;
    const eficienciaMedia = countEficiencia > 0 ? Number((somaEficiencia / countEficiencia).toFixed(1)) : 0;

    return {
      valorTotal,
      pecasTotal,
      minutosProdutivos,
      minutosParados,
      refugosTotal,
      atingimento,
      metaValor,
      eficienciaMedia,
    };
  }, [tarefasFiltradas, indicadoresHoje]);

  // Tabela por Torneiro
  const tabelaPorTorneiro = useMemo(() => {
    return torneiros.map(tor => {
      const tarefasDoTorneiro = tarefasFiltradas.filter(t => t.torneiro_id === tor.id);
      let pecas = 0;
      let valor = 0;
      let minutosProdutivos = 0;
      let somaEficiencia = 0;
      let countEficiencia = 0;
      let quantidadePlanejada = 0;

      tarefasDoTorneiro.forEach(t => {
        pecas += t.quantidade_produzida || 0;
        valor += t.valor_produzido || 0;
        minutosProdutivos += t.tempo_produtivo_minutos || 0;
        quantidadePlanejada += t.quantidade_planejada || 0;

        if (t.eficiencia && t.eficiencia > 0) {
          somaEficiencia += t.eficiencia;
          countEficiencia++;
        }
      });

      const horasProdutivas = minutosProdutivos / 60;
      const valorPorHora = horasProdutivas > 0 ? Number((valor / horasProdutivas).toFixed(2)) : 0;
      const eficiencia = countEficiencia > 0 ? Number((somaEficiencia / countEficiencia).toFixed(1)) : 0;
      const atingimento = quantidadePlanejada > 0 ? Number(((pecas / quantidadePlanejada) * 100).toFixed(1)) : 0;

      return {
        id: tor.id,
        nome: tor.nome,
        matricula: tor.matricula,
        pecas,
        quantidadePlanejada,
        valor,
        minutosProdutivos,
        valorPorHora,
        eficiencia,
        atingimento,
      };
    });
  }, [torneiros, tarefasFiltradas]);

  // Tabela por Máquina
  const tabelaPorMaquina = useMemo(() => {
    return maquinas.map(maq => {
      const tarefasDaMaquina = tarefasFiltradas.filter(t => t.maquina_id === maq.id);
      let pecas = 0;
      let valor = 0;
      let minutosProdutivos = 0;
      let minutosParados = 0;

      tarefasDaMaquina.forEach(t => {
        pecas += t.quantidade_produzida || 0;
        valor += t.valor_produzido || 0;
        minutosProdutivos += t.tempo_produtivo_minutos || 0;
        minutosParados += t.tempo_parado_minutos || 0;
      });

      const statusRealTime = calcularStatusMaquina(maq.id);

      return {
        id: maq.id,
        nome: maq.nome,
        codigo: maq.codigo,
        tipo: maq.tipo,
        statusAtual: statusRealTime.status,
        torneiroAtual: statusRealTime.torneiroNome,
        numeroOp: statusRealTime.numeroOp,
        pecas,
        valor,
        minutosProdutivos,
        minutosParados,
      };
    });
  }, [maquinas, tarefasFiltradas, calcularStatusMaquina]);

  // Dados para gráficos
  const dadosGraficoTorneiros = useMemo(() => {
    return tabelaPorTorneiro.map(t => ({
      name: (t.nome || '').split(' ')[0] || 'Operador',
      valor: t.valor || 0,
      pecas: t.pecas || 0,
    }));
  }, [tabelaPorTorneiro]);

  const dadosGraficoMaquinas = useMemo(() => {
    return tabelaPorMaquina.map(m => ({
      name: m.codigo,
      produtivo: Number((m.minutosProdutivos / 60).toFixed(1)),
      parado: Number((m.minutosParados / 60).toFixed(1)),
    }));
  }, [tabelaPorMaquina]);

  const dadosGraficoRefugos = useMemo(() => {
    const contagem: Record<string, number> = {};
    refugos.forEach(r => {
      const motivo = r.motivo || 'Outros';
      contagem[motivo] = (contagem[motivo] || 0) + (r.quantidade || 0);
    });

    const cores = ['#ef4444', '#f97316', '#eab308', '#06b6d4', '#8b5cf6'];
    return Object.keys(contagem).map((k, idx) => ({
      name: k,
      value: contagem[k],
      color: cores[idx % cores.length],
    }));
  }, [refugos]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      
      {/* ==================================================================== */}
      {/* CABEÇALHO DO DASHBOARD COM FERRAMENTAS DE EDIÇÃO E DESPACHO */}
      {/* ==================================================================== */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-emerald-500/20">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                PAINEL DE GESTÃO À VISTA • USINAGEM
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                Monitoramento da Produção, Eficiência e Despacho de Ordens em Tempo Real
              </p>
            </div>
          </div>
        </div>

        {/* Barra de Ações: Personalizar Dash, Despacho Rápido, Ajustar Meta, Modo TV */}
        <div className="flex flex-wrap items-center gap-2.5 self-stretch md:self-auto justify-end">
          
          {/* Botão Despacho Rápido da Diretoria */}
          <button
            id="btn-despacho-rapido"
            onClick={() => setIsDespachoModalOpen(true)}
            className="px-3.5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs uppercase rounded-xl shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Zap className="w-4 h-4 fill-slate-950" />
            <span>Despachar Tarefa</span>
          </button>

          {/* Botão Ajustar Meta */}
          <button
            onClick={() => setIsMetaModalOpen(true)}
            className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Ajustar Meta Diária de Faturamento e Peças"
          >
            <Target className="w-4 h-4 text-blue-400" />
            <span>Meta Diária</span>
          </button>

          {/* Botão Editar / Personalizar Dashboard */}
          <button
            id="btn-personalizar-dashboard"
            onClick={() => setIsEditorModalOpen(true)}
            className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Personalizar quais blocos e gráficos exibir"
          >
            <Sliders className="w-4 h-4 text-purple-400" />
            <span>Editar Dash</span>
          </button>

          {/* Botão Abrir Modo TV */}
          {onOpenTvMode && (
            <button
              id="btn-abrir-modo-tv-dash"
              onClick={onOpenTvMode}
              className="px-3.5 py-2.5 bg-slate-800 hover:bg-emerald-950 border border-slate-700 hover:border-emerald-700 text-emerald-400 font-black text-xs uppercase rounded-xl transition-all flex items-center gap-2 cursor-pointer"
            >
              <Tv className="w-4 h-4" />
              <span>Modo TV</span>
            </button>
          )}

        </div>
      </div>

      {/* Feedback Toast de Despacho */}
      {despachoFeedback && (
        <div className="bg-emerald-600 text-slate-950 px-4 py-3 rounded-2xl font-black text-xs flex items-center gap-2 shadow-xl animate-bounce">
          <Sparkles className="w-5 h-5" />
          {despachoFeedback}
        </div>
      )}

      {/* ==================================================================== */}
      {/* BARRA DE FILTROS DINÂMICOS */}
      {/* ==================================================================== */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-md flex flex-wrap items-center justify-between gap-4">
        
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400 uppercase flex items-center gap-1.5 mr-1">
            <Filter className="w-3.5 h-3.5 text-emerald-400" />
            Período:
          </span>
          {(['HOJE', 'SEMANA', 'MES', 'TODOS'] as const).map(p => (
            <button
              key={p}
              onClick={() => setFiltroPeriodo(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                filtroPeriodo === p
                  ? 'bg-emerald-600 text-slate-950 shadow-md shadow-emerald-600/20'
                  : 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700'
              }`}
            >
              {p === 'HOJE' ? 'Hoje' : p === 'SEMANA' ? 'Esta Semana' : p === 'MES' ? 'Este Mês' : 'Todo Período'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Filtro Torneiro */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400 font-bold">Torneiro:</span>
            <select
              value={filtroTorneiro}
              onChange={e => setFiltroTorneiro(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-white text-xs font-bold rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="TODOS">Todos os Torneiros</option>
              {torneiros.map(t => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro Máquina */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400 font-bold">Máquina:</span>
            <select
              value={filtroMaquina}
              onChange={e => setFiltroMaquina(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-white text-xs font-bold rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="TODOS">Todas as Máquinas</option>
              {maquinas.map(m => (
                <option key={m.id} value={m.id}>
                  {m.codigo} - {m.nome}
                </option>
              ))}
            </select>
          </div>
        </div>

      </div>

      {/* ==================================================================== */}
      {/* 1. CARDS DE KPIS GERAIS (CONDICIONAL) */}
      {/* ==================================================================== */}
      {layoutConfig.showKpiCards && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 sm:gap-4">
          
          {/* Card: Produção Total */}
          <div className="bg-slate-900 border-2 border-emerald-500/80 rounded-2xl p-4 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              PRODUÇÃO {filtroPeriodo}
              <DollarSign className="w-4 h-4 text-emerald-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-emerald-400 mt-2">
              {layoutConfig.hideFinancialValues
                ? '••••••'
                : formatarMoeda(metricasConsolidadas.valorTotal)}
            </div>
            <span className="text-[10px] text-emerald-400 font-bold mt-1">● Valor Entregue</span>
          </div>

          {/* Card: Meta Diária */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              META DO DIA
              <Target className="w-4 h-4 text-blue-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-white mt-2">
              {layoutConfig.hideFinancialValues
                ? '••••••'
                : formatarMoeda(metricasConsolidadas.metaValor)}
            </div>
            <span className="text-[10px] text-slate-400 mt-1">Meta Fabril</span>
          </div>

          {/* Card: Atingimento */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              ATINGIMENTO
              <TrendingUp className="w-4 h-4 text-amber-400" />
            </span>
            <div className={`text-2xl sm:text-3xl font-black mt-2 ${
              metricasConsolidadas.atingimento >= 100 ? 'text-emerald-400' : 'text-amber-400'
            }`}>
              {formatarPercentual(metricasConsolidadas.atingimento)}
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full mt-1 overflow-hidden">
              <div
                className={`h-full ${metricasConsolidadas.atingimento >= 100 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                style={{ width: `${Math.min(100, metricasConsolidadas.atingimento)}%` }}
              />
            </div>
          </div>

          {/* Card: Peças Produzidas */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              PEÇAS BOAS
              <Layers className="w-4 h-4 text-purple-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-purple-400 mt-2 font-mono">
              {metricasConsolidadas.pecasTotal} <span className="text-xs text-slate-400 font-bold">pçs</span>
            </div>
            <span className="text-[10px] text-slate-400 mt-1">Auditadas</span>
          </div>

          {/* Card: Horas Produtivas */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              HORAS PRODUTIVAS
              <Clock className="w-4 h-4 text-emerald-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-emerald-400 mt-2 font-mono">
              {formatarMinutosHoras(metricasConsolidadas.minutosProdutivos)}
            </div>
            <span className="text-[10px] text-emerald-400/80 mt-1">Tornos Usinando</span>
          </div>

          {/* Card: Horas Paradas */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              HORAS PARADAS
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-amber-400 mt-2 font-mono">
              {formatarMinutosHoras(metricasConsolidadas.minutosParados)}
            </div>
            <span className="text-[10px] text-amber-400/80 mt-1">Setup / Manutenção</span>
          </div>

          {/* Card: Eficiência Média */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              EFICIÊNCIA GERAL
              <Activity className="w-4 h-4 text-cyan-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-cyan-400 mt-2">
              {formatarPercentual(metricasConsolidadas.eficienciaMedia)}
            </div>
            <span className="text-[10px] text-cyan-400/80 mt-1">Ritmo Industrial</span>
          </div>

        </div>
      )}

      {/* ==================================================================== */}
      {/* 2. STATUS DAS MÁQUINAS CNC EM TEMPO REAL (CONDICIONAL) */}
      {/* ==================================================================== */}
      {layoutConfig.showMachinesFloor && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-400" />
              STATUS DAS MÁQUINAS CNC (TEMPO REAL)
            </h3>
            <span className="text-xs text-emerald-400 font-bold bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-800/60">
              ● {maquinas.length} Tornos Monitorados
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {maquinas.map(maq => {
              const status = calcularStatusMaquina(maq.id);
              const isProduzindo = status.status === 'PRODUZINDO';
              const isPausado = status.status === 'PAUSADO';

              return (
                <div
                  key={maq.id}
                  className={`rounded-2xl p-4 border transition-all flex flex-col justify-between ${
                    isProduzindo
                      ? 'bg-slate-900 border-emerald-500 ring-2 ring-emerald-500/20 shadow-xl'
                      : isPausado
                      ? 'bg-slate-900 border-amber-500 ring-2 ring-amber-500/20 shadow-lg'
                      : 'bg-slate-900/60 border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <strong className="text-base font-black text-white">{maq.codigo}</strong>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded flex items-center gap-1 ${
                          isProduzindo
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                            : isPausado
                            ? 'bg-amber-950 text-amber-300 border border-amber-700'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {isProduzindo && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />}
                        {isPausado && <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />}
                        {status.status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-400 truncate mb-3">{maq.nome}</div>

                    {isProduzindo || isPausado ? (
                      <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80 space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Torneiro:</span>
                          <strong className="text-white">{status.torneiroNome || '--'}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">OP Atual:</span>
                          <span className="text-emerald-400 font-mono font-bold">OP {status.numeroOp || '--'}</span>
                        </div>
                        <div className="text-slate-300 truncate">
                          Peça: <span className="text-white font-medium">{status.pecaNome || '--'}</span>
                        </div>
                        <div className="flex justify-between pt-1 border-t border-slate-800/80 text-[11px]">
                          <span className="text-slate-400">Tempo na Operação:</span>
                          <span className="font-mono text-amber-300 font-bold">
                            {formatarMinutosHoras(status.tempoNoEstadoMinutos)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="py-6 text-center text-xs text-slate-500 bg-slate-950/40 rounded-xl border border-slate-800/40">
                        Máquina Livre
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 3. FILA DE ORDENS & GERENCIAMENTO DINÂMICO DE PRIORIDADES (CONDICIONAL) */}
      {/* ==================================================================== */}
      {layoutConfig.showProductionQueue && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400" />
                FILA DE ORDENS DE PRODUÇÃO & DESPACHO DINÂMICO
              </h3>
              <p className="text-xs text-slate-400">
                O Diretor / PCP pode alterar prioridades e transferir torneiros com 1 clique.
              </p>
            </div>
            <button
              onClick={() => setIsDespachoModalOpen(true)}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 text-xs font-black rounded-lg transition-all flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova OP Rápida
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                  <th className="py-2.5 px-3">Prioridade</th>
                  <th className="py-2.5 px-2">OP / Peça</th>
                  <th className="py-2.5 px-2">Torneiro Atual</th>
                  <th className="py-2.5 px-2">Máquina</th>
                  <th className="py-2.5 px-2 text-right">Qtd Planejada</th>
                  <th className="py-2.5 px-2 text-right">Produzido</th>
                  <th className="py-2.5 px-2 text-right">Status</th>
                  <th className="py-2.5 px-3 text-center">Ações do Diretor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {tarefas.slice(0, 8).map(tar => {
                  const isUrgente = tar.prioridade === 'URGENTE';
                  const isAlta = tar.prioridade === 'ALTA';

                  return (
                    <tr key={tar.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3">
                        <select
                          value={tar.prioridade || 'ALTA'}
                          onChange={e => reordenarPrioridadeTarefa(tar.id, e.target.value as OpPriority)}
                          className={`text-[10px] font-black px-2 py-1 rounded border cursor-pointer ${
                            isUrgente
                              ? 'bg-red-950 text-red-300 border-red-700'
                              : isAlta
                              ? 'bg-amber-950 text-amber-300 border-amber-700'
                              : 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          <option value="URGENTE">🔥 URGENTE</option>
                          <option value="ALTA">⚡ ALTA</option>
                          <option value="MEDIA">MEDIA</option>
                          <option value="BAIXA">BAIXA</option>
                        </select>
                      </td>

                      <td className="py-3 px-2">
                        <div className="font-mono font-black text-white">{tar.numero_op}</div>
                        <div className="text-slate-300 font-bold">{tar.peca_nome}</div>
                      </td>

                      <td className="py-3 px-2">
                        <select
                          value={tar.torneiro_id}
                          onChange={e => reatribuirTorneiroTarefa(tar.id, e.target.value)}
                          className="bg-slate-800 border border-slate-700 text-white text-xs font-bold rounded-lg px-2 py-1 focus:outline-none focus:border-emerald-500 cursor-pointer"
                        >
                          {torneiros.map(t => (
                            <option key={t.id} value={t.id}>
                              {t.nome}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3 px-2 font-mono font-bold text-amber-300">
                        {tar.maquina_codigo || 'CNC'}
                      </td>

                      <td className="py-3 px-2 text-right font-black text-white">
                        {tar.quantidade_planejada} pçs
                      </td>

                      <td className="py-3 px-2 text-right font-black text-emerald-400 font-mono">
                        {tar.quantidade_produzida || 0} pçs
                      </td>

                      <td className="py-3 px-2 text-right">
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded ${
                            tar.status === 'EM_ANDAMENTO'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                              : tar.status === 'PAUSADA'
                              ? 'bg-amber-950 text-amber-300 border border-amber-700'
                              : tar.status === 'CONCLUIDA'
                              ? 'bg-blue-950 text-blue-300 border border-blue-700'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {tar.status}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span className="text-[10px] text-slate-400">Atribuído ao Vivo</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 4. TABELAS DE PRODUÇÃO POR TORNEIRO E MÁQUINA */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Tabela de Torneiros */}
        {layoutConfig.showTorneirosRanking && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <User className="w-4 h-4 text-emerald-400" />
                PRODUÇÃO POR TORNEIRO
              </h3>
              <span className="text-xs text-slate-400">Performance Individual</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                    <th className="py-2.5 px-3">Torneiro</th>
                    <th className="py-2.5 px-2 text-right">Peças</th>
                    {!layoutConfig.hideFinancialValues && (
                      <th className="py-2.5 px-2 text-right">Valor Produzido</th>
                    )}
                    <th className="py-2.5 px-2 text-right">Horas Usinando</th>
                    <th className="py-2.5 px-2 text-right">Eficiência</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {tabelaPorTorneiro.map(tor => (
                    <tr key={tor.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-bold text-white">{tor.nome}</div>
                        <div className="text-[10px] text-slate-400">Matrícula: {tor.matricula}</div>
                      </td>
                      <td className="py-3 px-2 text-right font-black text-emerald-400 font-mono">
                        {tor.pecas} pçs
                      </td>
                      {!layoutConfig.hideFinancialValues && (
                        <td className="py-3 px-2 text-right font-black text-white">
                          {formatarMoeda(tor.valor)}
                        </td>
                      )}
                      <td className="py-3 px-2 text-right font-mono text-slate-300">
                        {formatarMinutosHoras(tor.minutosProdutivos)}
                      </td>
                      <td className="py-3 px-2 text-right font-black text-cyan-400">
                        {formatarPercentual(tor.eficiencia)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tabela de Máquinas */}
        {layoutConfig.showMachinesTable && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-emerald-400" />
                PRODUÇÃO POR MÁQUINA
              </h3>
              <span className="text-xs text-slate-400">OEE & Utilização</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                    <th className="py-2.5 px-3">Máquina</th>
                    <th className="py-2.5 px-2">Status</th>
                    <th className="py-2.5 px-2 text-right">Peças</th>
                    {!layoutConfig.hideFinancialValues && (
                      <th className="py-2.5 px-2 text-right">Valor</th>
                    )}
                    <th className="py-2.5 px-2 text-right">Produtivo</th>
                    <th className="py-2.5 px-2 text-right">Parado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {tabelaPorMaquina.map(maq => (
                    <tr key={maq.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-bold text-white">{maq.codigo}</div>
                        <div className="text-[10px] text-slate-400">{maq.tipo}</div>
                      </td>
                      <td className="py-3 px-2">
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded ${
                            maq.statusAtual === 'PRODUZINDO'
                              ? 'bg-emerald-950 text-emerald-400'
                              : maq.statusAtual === 'PAUSADO'
                              ? 'bg-amber-950 text-amber-400'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {maq.statusAtual}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right font-black text-emerald-400">
                        {maq.pecas} pçs
                      </td>
                      {!layoutConfig.hideFinancialValues && (
                        <td className="py-3 px-2 text-right font-black text-white">
                          {formatarMoeda(maq.valor)}
                        </td>
                      )}
                      <td className="py-3 px-2 text-right font-mono text-emerald-400">
                        {formatarMinutosHoras(maq.minutosProdutivos)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-amber-400">
                        {formatarMinutosHoras(maq.minutosParados)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      {/* ==================================================================== */}
      {/* 5. GRÁFICOS ANALÍTICOS (CONDICIONAL) */}
      {/* ==================================================================== */}
      {layoutConfig.showChartsAnalytics && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Gráfico 1: Produção por Torneiro */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
            <h4 className="text-xs font-black text-slate-200 uppercase tracking-wider flex items-center justify-between">
              <span>Produção por Torneiro (Peças)</span>
              <Layers className="w-4 h-4 text-emerald-400" />
            </h4>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dadosGraficoTorneiros}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                  />
                  <Bar dataKey="pecas" name="Peças Produzidas" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Gráfico 2: Produtivo vs Parado */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
            <h4 className="text-xs font-black text-slate-200 uppercase tracking-wider flex items-center justify-between">
              <span>Horas por Máquina (Produtivas vs Paradas)</span>
              <Clock className="w-4 h-4 text-blue-400" />
            </h4>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dadosGraficoMaquinas}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={v => `${v}h`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="produtivo" name="Produtivas" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="parado" name="Paradas" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Gráfico 3: Refugos */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
            <h4 className="text-xs font-black text-slate-200 uppercase tracking-wider flex items-center justify-between">
              <span>Distribuição de Refugos por Causa</span>
              <AlertTriangle className="w-4 h-4 text-red-400" />
            </h4>
            <div className="h-64 w-full flex items-center justify-center">
              {dadosGraficoRefugos.length === 0 ? (
                <div className="text-center text-xs text-slate-500">
                  Nenhum refugo apontado no período. Zero defeito! 🎉
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={dadosGraficoRefugos}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={({ name, percent }) => `${(name || '').substring(0, 10)} (${((percent || 0) * 100).toFixed(0)}%)`}
                      labelLine={false}
                    >
                      {dadosGraficoRefugos.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 1: PERSONALIZAÇÃO / EDIÇÃO COMPLETA DO DASHBOARD */}
      {/* ==================================================================== */}
      {isEditorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-fade-in">
            <div className="bg-slate-800 p-4 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2 text-white font-black text-sm">
                <Sliders className="w-4 h-4 text-purple-400" />
                PERSONALIZAR MÓDULOS DO DASHBOARD
              </div>
              <button
                onClick={() => setIsEditorModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-400">
                Ative ou oculte os blocos conforme a necessidade da diretoria ou do telão da fábrica:
              </p>

              <div className="space-y-2.5">
                {[
                  { key: 'showKpiCards', label: 'Cards Superiores de Metas e KPIs' },
                  { key: 'showMachinesFloor', label: 'Quadro em Tempo Real dos Tornos CNC' },
                  { key: 'showProductionQueue', label: 'Fila de OPs e Despacho Dinâmico da Diretoria' },
                  { key: 'showTorneirosRanking', label: 'Tabela de Desempenho por Torneiro' },
                  { key: 'showMachinesTable', label: 'Tabela de Utilização e OEE por Máquina' },
                  { key: 'showChartsAnalytics', label: 'Gráficos Analíticos de Gestão Industrial' },
                  { key: 'hideFinancialValues', label: 'Ocultar Valores em R$ (Modo Fábrica / Auditório)' },
                ].map(item => {
                  const keyName = item.key as keyof DashboardLayoutConfig;
                  const isChecked = layoutConfig[keyName];

                  return (
                    <label
                      key={item.key}
                      onClick={() => handleToggleLayout(keyName)}
                      className="flex items-center justify-between p-3 bg-slate-950/80 hover:bg-slate-800/60 rounded-xl border border-slate-800 cursor-pointer transition-colors"
                    >
                      <span className="font-bold text-slate-200">{item.label}</span>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                      />
                    </label>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end">
                <button
                  onClick={() => setIsEditorModalOpen(false)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black rounded-xl cursor-pointer"
                >
                  Salvar Preferências
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 2: DESPACHO RÁPIDO DA DIRETORIA (DINÂMICO PARA O DIRETOR) */}
      {/* ==================================================================== */}
      {isDespachoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-fade-in">
            <div className="bg-gradient-to-r from-emerald-950 to-slate-900 p-4 border-b border-emerald-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-300 font-black text-sm">
                <Zap className="w-4 h-4 fill-emerald-300" />
                DESPACHO RÁPIDO DE TAREFA (DIRETORIA / PCP)
              </div>
              <button
                onClick={() => setIsDespachoModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleExecutarDespacho} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                    Número da OP:
                  </label>
                  <input
                    type="text"
                    required
                    value={despachoNumeroOp}
                    onChange={e => setDespachoNumeroOp(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                    Prioridade da Ordem:
                  </label>
                  <select
                    value={despachoPrioridade}
                    onChange={e => setDespachoPrioridade(e.target.value as OpPriority)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="URGENTE">🔥 URGENTE (Produzir Imediatamente)</option>
                    <option value="ALTA">⚡ ALTA (Prioridade do Turno)</option>
                    <option value="MEDIA">⚪ NORMAL</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                  Peça / Desenho a Usinar:
                </label>
                <select
                  value={despachoPecaId}
                  onChange={e => setDespachoPecaId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  {pecas.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.nome} ({p.codigo}) - {formatarMoeda(p.valor_por_peca)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                    Torneiro Designado:
                  </label>
                  <select
                    value={despachoTorneiroId}
                    onChange={e => setDespachoTorneiroId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {torneiros.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.nome} ({t.matricula})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                    Máquina / Torno CNC:
                  </label>
                  <select
                    value={despachoMaquinaId}
                    onChange={e => setDespachoMaquinaId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {maquinas.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.codigo} - {m.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                  Quantidade Planejada (Peças):
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={despachoQtd}
                  onChange={e => setDespachoQtd(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-white font-bold text-base focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                  Instruções da Diretoria / Observação (Opcional):
                </label>
                <input
                  type="text"
                  value={despachoObs}
                  onChange={e => setDespachoObs(e.target.value)}
                  placeholder="Ex: Entregar até as 14h com relatório dimensional."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsDespachoModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black uppercase rounded-xl transition-all shadow-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-4 h-4 fill-slate-950" />
                  Despachar Ordem
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 3: AJUSTE DE METAS DO DIA */}
      {/* ==================================================================== */}
      {isMetaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-fade-in">
            <div className="bg-slate-800 p-4 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2 text-blue-400 font-black text-sm">
                <Target className="w-4 h-4" />
                DEFINIR META DO DIA
              </div>
              <button
                onClick={() => setIsMetaModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                  Meta Financeira do Dia (R$):
                </label>
                <input
                  type="number"
                  step="100"
                  value={novaMetaValor}
                  onChange={e => setNovaMetaValor(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-lg font-black text-emerald-400 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                  Meta Operacional de Peças:
                </label>
                <input
                  type="number"
                  min="1"
                  value={novaMetaQtd}
                  onChange={e => setNovaMetaQtd(parseInt(e.target.value) || 0)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-lg font-black text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsMetaModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSalvarMeta}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-black uppercase rounded-xl transition-all shadow-lg cursor-pointer"
                >
                  Atualizar Meta
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
