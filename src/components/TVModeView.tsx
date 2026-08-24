import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  Tv,
  Maximize,
  Minimize,
  DollarSign,
  Target,
  TrendingUp,
  Clock,
  AlertTriangle,
  Layers,
  Wrench,
  Cpu,
  User,
  Activity,
  Calendar,
  Lock,
  Unlock,
  Sparkles,
  CheckCircle2,
  Flame,
  ArrowRight,
  ShieldCheck,
  ListTodo,
} from 'lucide-react';
import {
  formatarMoeda,
  formatarMinutosHoras,
  formatarPercentual,
} from '../lib/calculations';
import { Tarefa, OrdemProducao } from '../types/database';

interface TVModeProps {
  onClose: () => void;
}

export const TVModeView: React.FC<TVModeProps> = ({ onClose }) => {
  const {
    currentUser,
    torneiros,
    maquinas,
    indicadoresHoje,
    calcularStatusMaquina,
    tarefas,
    ordensProducao,
    metas,
  } = useApp();

  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Modo de exibição da TV: 'USINAGEM' (Padrão Chão de Fábrica - Apenas Atividades & Peças, Sem Valores R$)
  // ou 'DIRETORIA' (Apenas para Administradores / Diretores com métricas financeiras R$)
  const isAdmin = currentUser?.perfil === 'ADMINISTRADOR';
  const [tvMode, setTvMode] = useState<'USINAGEM' | 'DIRETORIA'>('USINAGEM');
  const [mostrarModalAvisoAdmin, setMostrarModalAvisoAdmin] = useState<boolean>(false);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
    }
  };

  const statusMaquinas = maquinas.map(m => {
    const status = calcularStatusMaquina(m.id);
    return {
      ...m,
      ...status,
    };
  });

  // Meta de Peças de Hoje
  const hojeStr = new Date().toISOString().split('T')[0];
  const metaHoje = metas.find(m => m.data === hojeStr) || metas[0] || {
    valor_meta: 3500,
    quantidade_meta: 160,
  };

  const atingimentoPecasPercent = metaHoje.quantidade_meta > 0
    ? Number(((indicadoresHoje.pecasProduzidas / metaHoje.quantidade_meta) * 100).toFixed(1))
    : 0;

  // Fila de Atividades / Próximas OPs que a equipe precisa fazer na usinagem
  const filaAtividadesAFazer = useMemo(() => {
    // 1. Tarefas pendentes
    const tarefasPendentes = tarefas.filter(t => t.status === 'PENDENTE');
    
    // 2. OPs em produção que ainda não foram totalmente concluídas
    const opsEmAndamento = ordensProducao.filter(op => op.status !== 'CONCLUIDA' && op.status !== 'CANCELADA');

    // Mapear itens da fila de atividades com prioridade
    const lista = opsEmAndamento.map(op => {
      const tarefasDestaOp = tarefas.filter(t => t.ordem_producao_id === op.id);
      const totalProduzido = tarefasDestaOp.reduce((acc, t) => acc + (t.quantidade_produzida || 0), 0);
      const tarefaAtiva = tarefasDestaOp.find(t => t.status === 'EM_ANDAMENTO' || t.status === 'PAUSADA');
      const tarefaPendente = tarefasDestaOp.find(t => t.status === 'PENDENTE');
      
      const statusAtividade = tarefaAtiva 
        ? (tarefaAtiva.status === 'EM_ANDAMENTO' ? 'USINANDO AGORA' : 'PAUSADA')
        : (tarefaPendente ? 'NA FILA / AGUARDANDO' : 'PROGRAMADA');

      return {
        id: op.id,
        numero_op: op.numero_op,
        peca_nome: op.peca_nome || 'Peça Usinagem',
        peca_codigo: op.peca_codigo || 'COD',
        cliente_nome: op.cliente_nome || 'Cliente',
        quantidade_planejada: op.quantidade_planejada,
        quantidade_produzida: totalProduzido,
        prioridade: op.prioridade || 'ALTA',
        prazo: op.prazo,
        statusAtividade,
        torneiro_nome: tarefaAtiva?.torneiro_nome || tarefaPendente?.torneiro_nome || 'Aguardando Operador',
        maquina_codigo: tarefaAtiva?.maquina_codigo || tarefaPendente?.maquina_codigo || 'CNC',
      };
    });

    // Ordenar: Urgente primeiro, depois Alta, Média, Baixa
    const pesoPrioridade: Record<string, number> = {
      URGENTE: 1,
      ALTA: 2,
      MEDIA: 3,
      BAIXA: 4,
    };

    return lista.sort((a, b) => (pesoPrioridade[a.prioridade] || 99) - (pesoPrioridade[b.prioridade] || 99));
  }, [tarefas, ordensProducao]);

  // Consolidado por torneiro (com ou sem valores)
  const rankingTorneiros = useMemo(() => {
    return torneiros.map(tor => {
      const tarefasTor = tarefas.filter(t => t.torneiro_id === tor.id);
      let pecas = 0;
      let valor = 0;
      let minutosProdutivos = 0;
      let somaEficiencia = 0;
      let countEficiencia = 0;
      let tarefaAtivaAtual: Tarefa | undefined;

      tarefasTor.forEach(t => {
        pecas += t.quantidade_produzida || 0;
        valor += t.valor_produzido || 0;
        minutosProdutivos += t.tempo_produtivo_minutos || 0;
        if (t.eficiencia && t.eficiencia > 0) {
          somaEficiencia += t.eficiencia;
          countEficiencia++;
        }
        if (t.status === 'EM_ANDAMENTO' || t.status === 'PAUSADA') {
          tarefaAtivaAtual = t;
        }
      });

      const horasProdutivas = minutosProdutivos / 60;
      const valorPorHora = horasProdutivas > 0 ? Number((valor / horasProdutivas).toFixed(2)) : 0;
      const eficiencia = countEficiencia > 0 ? Number((somaEficiencia / countEficiencia).toFixed(1)) : 0;

      return {
        id: tor.id,
        nome: tor.nome,
        matricula: tor.matricula,
        pecas,
        valor,
        minutosProdutivos,
        valorPorHora,
        eficiencia,
        tarefaAtivaAtual,
      };
    });
  }, [torneiros, tarefas]);

  const alternarModoTv = (novoModo: 'USINAGEM' | 'DIRETORIA') => {
    if (novoModo === 'DIRETORIA' && !isAdmin) {
      setMostrarModalAvisoAdmin(true);
      return;
    }
    setTvMode(novoModo);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col overflow-hidden select-none p-3 sm:p-5">
      
      {/* ==================================================================== */}
      {/* BARRA SUPERIOR DA TV */}
      {/* ==================================================================== */}
      <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-3 gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-emerald-500/20">
            <Wrench className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                GESTÃO À VISTA • USINAGEM
              </h1>
              {tvMode === 'USINAGEM' ? (
                <span className="bg-emerald-950 text-emerald-300 border border-emerald-700 text-xs font-black px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  TV USINAGEM (ATIVIDADES & CHÃO DE FÁBRICA)
                </span>
              ) : (
                <span className="bg-purple-950 text-purple-300 border border-purple-700 text-xs font-black px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                  TV DIRETORIA (FINANCEIRO & VALORES)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 font-medium flex items-center gap-2">
              <span>Chão de Fábrica • 1º Turno (06:00 - 15:48)</span>
              <span>•</span>
              <span className="text-slate-400">
                {tvMode === 'USINAGEM' 
                  ? '🔒 Valores financeiros ocultos para foco operacional'
                  : '🔓 Modo Executivo com faturamento liberado'}
              </span>
            </p>
          </div>
        </div>

        {/* Controles de Modo da TV, Relógio e Ações */}
        <div className="flex items-center gap-3">
          
          {/* Seletor de Modo TV: Usinagem (Operacional) vs Diretoria (Valores) */}
          <div className="bg-slate-900 border border-slate-800 p-1 rounded-xl flex items-center gap-1 shadow-inner">
            <button
              id="btn-tv-mode-usinagem"
              onClick={() => alternarModoTv('USINAGEM')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                tvMode === 'USINAGEM'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ListTodo className="w-3.5 h-3.5" />
              TV Usinagem (Atividades)
            </button>

            <button
              id="btn-tv-mode-diretoria"
              onClick={() => alternarModoTv('DIRETORIA')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                tvMode === 'DIRETORIA'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
              title={isAdmin ? 'Visualização com valores em R$' : 'Exclusivo para Administrador/Diretor'}
            >
              {isAdmin ? <Unlock className="w-3.5 h-3.5 text-purple-300" /> : <Lock className="w-3.5 h-3.5 text-amber-400" />}
              TV Diretoria (R$)
            </button>
          </div>

          {/* Relógio Digital */}
          <div className="text-right pl-2 border-l border-slate-800 hidden md:block">
            <div className="text-2xl font-black font-mono text-emerald-400 tracking-wider">
              {currentTime.toLocaleTimeString('pt-BR')}
            </div>
            <div className="text-[10px] text-slate-400 capitalize">
              {currentTime.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })}
            </div>
          </div>

          <button
            onClick={toggleFullscreen}
            title="Tela Cheia"
            className="p-2 bg-slate-900 hover:bg-slate-800 rounded-xl border border-slate-800 text-slate-300 transition-colors"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>

          <button
            onClick={onClose}
            className="px-3 py-2 bg-slate-900 hover:bg-red-950/80 border border-slate-800 hover:border-red-800 text-slate-300 hover:text-white rounded-xl text-xs font-black transition-colors"
          >
            Sair da TV
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 1. CARDS DE KPIS DA TV (ADAPTATIVOS CONFORME O MODO USINAGEM VS DIRETORIA) */}
      {/* ==================================================================== */}
      {tvMode === 'USINAGEM' ? (
        /* ==================================================================== */
        /* MODO TV USINAGEM: 100% OPERACIONAL - ZERO VALORES FINANCEIROS */
        /* ==================================================================== */
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 my-3">
          
          {/* KPI 1: Peças Produzidas Hoje */}
          <div className="bg-slate-900 border-2 border-emerald-500/80 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              PEÇAS PRODUZIDAS
              <Layers className="w-4 h-4 text-emerald-400" />
            </span>
            <div className="text-3xl font-black text-emerald-400 mt-1">
              {indicadoresHoje.pecasProduzidas} <span className="text-sm font-bold text-slate-400">pçs</span>
            </div>
            <span className="text-[10px] text-emerald-400 font-bold mt-0.5">● Peças Aprovadas Hoje</span>
          </div>

          {/* KPI 2: Meta Operacional de Peças */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              META DE PEÇAS
              <Target className="w-4 h-4 text-blue-400" />
            </span>
            <div className="text-3xl font-black text-white mt-1">
              {metaHoje.quantidade_meta} <span className="text-sm font-bold text-slate-400">pçs</span>
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5">Meta do Turno</span>
          </div>

          {/* KPI 3: Atingimento de Peças */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              ATINGIMENTO META
              <TrendingUp className="w-4 h-4 text-amber-400" />
            </span>
            <div className={`text-3xl font-black mt-1 ${
              atingimentoPecasPercent >= 100 ? 'text-emerald-400' : 'text-amber-400'
            }`}>
              {formatarPercentual(atingimentoPecasPercent)}
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full mt-1 overflow-hidden">
              <div
                className={`h-full ${atingimentoPecasPercent >= 100 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                style={{ width: `${Math.min(100, atingimentoPecasPercent)}%` }}
              />
            </div>
          </div>

          {/* KPI 4: Horas Produtivas (Máquina Cortando) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              TEMPO PRODUTIVO
              <Clock className="w-4 h-4 text-emerald-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-emerald-400 mt-1 font-mono">
              {formatarMinutosHoras(indicadoresHoje.horasProdutivasMinutos)}
            </div>
            <span className="text-[10px] text-emerald-400/80 mt-0.5">Tornos Usinando</span>
          </div>

          {/* KPI 5: Horas Paradas (Setup / Ajustes) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              TEMPO DE PARADAS
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-amber-400 mt-1 font-mono">
              {formatarMinutosHoras(indicadoresHoje.horasParadasMinutos)}
            </div>
            <span className="text-[10px] text-amber-400/80 mt-0.5">Setup / Manutenção</span>
          </div>

          {/* KPI 6: Eficiência Operacional */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              EFICIÊNCIA USINAGEM
              <Activity className="w-4 h-4 text-cyan-400" />
            </span>
            <div className="text-3xl font-black text-cyan-400 mt-1">
              {formatarPercentual(indicadoresHoje.eficienciaGeralMedia)}
            </div>
            <span className="text-[10px] text-cyan-400/80 mt-0.5">Ritmo vs Tempo Padrão</span>
          </div>

          {/* KPI 7: Refugos / Peças Não-Conformes */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              REFUGOS / SUCATA
              <AlertTriangle className="w-4 h-4 text-red-400" />
            </span>
            <div className="text-3xl font-black text-red-400 mt-1">
              {indicadoresHoje.refugosQuantidade} <span className="text-sm font-bold text-slate-400">pçs</span>
            </div>
            <span className="text-[10px] text-red-400/80 mt-0.5">Não-Conformidades</span>
          </div>

        </div>
      ) : (
        /* ==================================================================== */
        /* MODO TV DIRETORIA: VISÃO EXECUTIVA COM FATURAMENTO E VALORES R$ */
        /* ==================================================================== */
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 my-3">
          
          {/* KPI: Produção Hoje R$ */}
          <div className="bg-slate-900 border-2 border-purple-500/80 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              PRODUÇÃO HOJE (R$)
              <DollarSign className="w-4 h-4 text-emerald-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-emerald-400 mt-1">
              {formatarMoeda(indicadoresHoje.producaoHojeValor)}
            </div>
            <span className="text-[10px] text-purple-400 font-bold mt-0.5">● Faturamento Auditado</span>
          </div>

          {/* KPI: Meta Diária R$ */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              META DIÁRIA (R$)
              <Target className="w-4 h-4 text-blue-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-white mt-1">
              {formatarMoeda(indicadoresHoje.metaValor)}
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5">Meta Financeira</span>
          </div>

          {/* KPI: Atingimento R$ */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              ATINGIMENTO FINANCEIRO
              <TrendingUp className="w-4 h-4 text-amber-400" />
            </span>
            <div className={`text-2xl sm:text-3xl font-black mt-1 ${
              indicadoresHoje.atingimentoPercent >= 100 ? 'text-emerald-400' : 'text-amber-400'
            }`}>
              {formatarPercentual(indicadoresHoje.atingimentoPercent)}
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full mt-1 overflow-hidden">
              <div
                className={`h-full ${indicadoresHoje.atingimentoPercent >= 100 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                style={{ width: `${Math.min(100, indicadoresHoje.atingimentoPercent)}%` }}
              />
            </div>
          </div>

          {/* KPI: R$/Hora Geral */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              R$ / HORA FÁBRICA
              <DollarSign className="w-4 h-4 text-amber-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-amber-400 mt-1">
              {indicadoresHoje.valorPorHoraGeral > 0 ? formatarMoeda(indicadoresHoje.valorPorHoraGeral) : 'R$ 0,00'}
            </div>
            <span className="text-[10px] text-amber-400/80 mt-0.5">Rentabilidade Horária</span>
          </div>

          {/* KPI: Peças Produzidas */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              PEÇAS PRODUZIDAS
              <Layers className="w-4 h-4 text-purple-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-purple-400 mt-1">
              {indicadoresHoje.pecasProduzidas} <span className="text-sm font-bold text-slate-400">pçs</span>
            </div>
            <span className="text-[10px] text-slate-400 mt-0.5">Total Concluído</span>
          </div>

          {/* KPI: Horas Produtivas */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              HORAS PRODUTIVAS
              <Clock className="w-4 h-4 text-emerald-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-emerald-400 mt-1 font-mono">
              {formatarMinutosHoras(indicadoresHoje.horasProdutivasMinutos)}
            </div>
            <span className="text-[10px] text-emerald-400/80 mt-0.5">Usinando</span>
          </div>

          {/* KPI: Refugos */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-xl flex flex-col justify-between">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
              REFUGOS
              <AlertTriangle className="w-4 h-4 text-red-400" />
            </span>
            <div className="text-2xl sm:text-3xl font-black text-red-400 mt-1">
              {indicadoresHoje.refugosQuantidade} <span className="text-sm font-bold text-slate-400">pçs</span>
            </div>
            <span className="text-[10px] text-red-400/80 mt-0.5">Perdas</span>
          </div>

        </div>
      )}

      {/* ==================================================================== */}
      {/* 2. CORPO PRINCIPAL DA TV: STATUS DOS TORNOS + FILA DE ATIVIDADES A FAZER */}
      {/* ==================================================================== */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden min-h-0">
        
        {/* Painel Esquerdo: Status dos Tornos CNC em Tempo Real (7 colunas) */}
        <div className="lg:col-span-7 flex flex-col space-y-3 overflow-hidden">
          <div className="flex items-center justify-between shrink-0">
            <h2 className="text-sm font-black text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-400" />
              STATUS DOS TORNOS CNC (CHÃO DE FÁBRICA)
            </h2>
            <span className="text-xs text-emerald-400 font-bold bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/60">
              ● Transmissão em Tempo Real
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto pr-1">
            {statusMaquinas.map(maq => {
              const isProduzindo = maq.status === 'PRODUZINDO';
              const isPausado = maq.status === 'PAUSADO';
              const tarefaAtiva = maq.tarefaAtual;

              const pecasFeitas = tarefaAtiva?.quantidade_produzida || 0;
              const pecasPlanejadas = tarefaAtiva?.quantidade_planejada || 1;
              const progressoPercent = Math.min(100, Math.round((pecasFeitas / pecasPlanejadas) * 100));

              return (
                <div
                  key={maq.id}
                  className={`rounded-2xl p-4 border-2 transition-all flex flex-col justify-between ${
                    isProduzindo
                      ? 'bg-slate-900 border-emerald-500 ring-2 ring-emerald-500/20'
                      : isPausado
                      ? 'bg-slate-900 border-amber-500 ring-2 ring-amber-500/20'
                      : 'bg-slate-900/60 border-slate-800'
                  }`}
                >
                  <div>
                    {/* Header da Máquina */}
                    <div className="flex items-center justify-between mb-2.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-black text-white tracking-tight">{maq.codigo}</h3>
                          <span className="text-[10px] font-bold bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                            {maq.tipo || 'Torno CNC'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate max-w-[180px]">{maq.nome}</p>
                      </div>

                      <span
                        className={`text-xs font-black px-2.5 py-1 rounded-xl border flex items-center gap-1.5 ${
                          isProduzindo
                            ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                            : isPausado
                            ? 'bg-amber-950 text-amber-300 border-amber-700'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                      >
                        {isProduzindo && <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />}
                        {isPausado && <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />}
                        {isProduzindo ? '🟢 PRODUZINDO' : isPausado ? '🟡 SETUP/PAUSA' : '⚪ DISPONÍVEL'}
                      </span>
                    </div>

                    {/* Detalhes da Atividade no Torno */}
                    {isProduzindo || isPausado ? (
                      <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800 space-y-2 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-400 font-bold flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-blue-400" />
                            Torneiro:
                          </span>
                          <strong className="text-white text-sm font-black">{maq.torneiroNome || '--'}</strong>
                        </div>

                        <div className="flex justify-between items-center">
                          <span className="text-slate-400 font-bold flex items-center gap-1.5">
                            <Wrench className="w-3.5 h-3.5 text-amber-400" />
                            Atividade / OP:
                          </span>
                          <span className="bg-emerald-950 text-emerald-300 font-mono font-black px-2 py-0.5 rounded border border-emerald-800">
                            OP {maq.numeroOp || '--'}
                          </span>
                        </div>

                        <div className="text-slate-300 font-medium truncate pt-0.5">
                          Peça: <span className="text-white font-bold">{maq.pecaNome || '--'}</span>
                        </div>

                        {/* Barra de Progresso de Peças da Atividade */}
                        <div className="pt-1.5 border-t border-slate-800/80">
                          <div className="flex justify-between text-[11px] font-bold mb-1">
                            <span className="text-slate-400">Progresso da OP:</span>
                            <span className="text-emerald-400 font-mono">
                              {pecasFeitas} / {pecasPlanejadas} pçs ({progressoPercent}%)
                            </span>
                          </div>
                          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                              style={{ width: `${progressoPercent}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex justify-between items-center pt-1 border-t border-slate-800 text-[11px]">
                          <span className="text-slate-400 font-bold">Tempo na Operação:</span>
                          <span className="font-mono font-black text-amber-300">
                            {formatarMinutosHoras(maq.tempoNoEstadoMinutos)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="py-7 text-center text-xs text-slate-400 bg-slate-950/40 rounded-xl border border-slate-800/50 flex flex-col items-center justify-center gap-1">
                        <CheckCircle2 className="w-5 h-5 text-slate-500" />
                        <span>Máquina livre • Pronta para próxima ordem</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Painel Direito: Fila de Atividades a Fazer + Quadro de Torneiros (5 colunas) */}
        <div className="lg:col-span-5 flex flex-col space-y-3 overflow-hidden">
          
          {/* SEÇÃO 1: FILA DE ATIVIDADES A FAZER NA USINAGEM */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex-1 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between mb-2.5 shrink-0">
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <ListTodo className="w-4 h-4 text-amber-400" />
                FILA DE ATIVIDADES A FAZER (USINAGEM)
              </h3>
              <span className="text-[10px] bg-amber-950 text-amber-300 font-bold px-2 py-0.5 rounded border border-amber-800">
                {filaAtividadesAFazer.length} OPs Programadas
              </span>
            </div>

            <div className="space-y-2 overflow-y-auto pr-1 flex-1">
              {filaAtividadesAFazer.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 bg-slate-950/50 rounded-xl border border-slate-800/50">
                  Nenhuma atividade pendente na fila no momento.
                </div>
              ) : (
                filaAtividadesAFazer.slice(0, 5).map(item => {
                  const isUrgente = item.prioridade === 'URGENTE';
                  const isAlta = item.prioridade === 'ALTA';
                  const emProducao = item.statusAtividade === 'USINANDO AGORA';

                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-xl border transition-all ${
                        isUrgente
                          ? 'bg-red-950/30 border-red-700/80 ring-1 ring-red-500/20'
                          : isAlta
                          ? 'bg-amber-950/20 border-amber-700/60'
                          : 'bg-slate-950/70 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <strong className="text-sm font-black text-white font-mono">{item.numero_op}</strong>
                            <span
                              className={`text-[9px] font-black px-2 py-0.5 rounded flex items-center gap-1 ${
                                isUrgente
                                  ? 'bg-red-900 text-red-200 border border-red-700 animate-pulse'
                                  : isAlta
                                  ? 'bg-amber-900 text-amber-200 border border-amber-700'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {isUrgente && <Flame className="w-2.5 h-2.5 text-red-300" />}
                              {item.prioridade}
                            </span>

                            {emProducao && (
                              <span className="text-[9px] font-black bg-emerald-950 text-emerald-300 border border-emerald-700 px-1.5 py-0.5 rounded">
                                ● USINANDO AGORA
                              </span>
                            )}
                          </div>

                          <div className="text-xs font-bold text-slate-200 mt-1">
                            {item.peca_nome} <span className="text-slate-400 font-normal">({item.peca_codigo})</span>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-xs font-black text-emerald-400 block font-mono">
                            {item.quantidade_produzida} / {item.quantidade_planejada} pçs
                          </span>
                          <span className="text-[10px] text-slate-400">
                            Prazo: {item.prazo ? new Date(item.prazo + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '--'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 pt-1.5 border-t border-slate-800/80">
                        <span className="flex items-center gap-1 truncate max-w-[180px]">
                          <User className="w-3 h-3 text-blue-400" />
                          {item.torneiro_nome}
                        </span>
                        <span className="flex items-center gap-1 font-bold text-slate-300">
                          <Cpu className="w-3 h-3 text-emerald-400" />
                          {item.maquina_codigo}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* SEÇÃO 2: QUADRO DE ATIVIDADES POR TORNEIRO */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shrink-0 max-h-[220px] flex flex-col justify-between overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-black text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <User className="w-3.5 h-3.5 text-blue-400" />
                QUADRO DE OPERADORES
              </h3>
              <span className="text-[10px] text-emerald-400 font-bold">Ao Vivo</span>
            </div>

            <div className="space-y-1.5 overflow-y-auto pr-1">
              {rankingTorneiros.map(tor => (
                <div
                  key={tor.id}
                  className="bg-slate-950/80 border border-slate-800/80 p-2.5 rounded-xl flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center font-bold text-white text-xs">
                      {(tor.nome || 'T').charAt(0)}
                    </div>
                    <div>
                      <strong className="text-white text-xs block">{tor.nome}</strong>
                      <span className="text-[10px] text-slate-400">
                        {tor.tarefaAtivaAtual 
                          ? `Usinando OP ${tor.tarefaAtivaAtual.numero_op || ''}` 
                          : 'Aguardando Ordem'}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-xs font-black text-emerald-400 block">
                      {tor.pecas} peças
                    </span>
                    {tvMode === 'DIRETORIA' ? (
                      <span className="text-[10px] text-purple-300 font-bold">
                        {formatarMoeda(tor.valor)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-mono">
                        {formatarMinutosHoras(tor.minutosProdutivos)} produtivo
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-800/80 text-center text-[9px] text-slate-500">
              Atualização contínua • Fábrica Conectada
            </div>
          </div>

        </div>

      </div>

      {/* MODAL DE AVISO: MODO DIRETORIA RESTRITO */}
      {mostrarModalAvisoAdmin && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-purple-600/60 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-purple-400">
              <Lock className="w-7 h-7" />
              <h3 className="text-lg font-black text-white">Visualização de Valores Restrita</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              O <strong>Modo TV Diretoria (com faturamento e valores em R$)</strong> é reservado exclusivamente para Diretores e Administradores.
            </p>
            <p className="text-xs text-slate-400">
              Para o telão do chão de fábrica e torneiros, utilize o <strong>Modo TV Usinagem</strong>, que exibe 100% das atividades operacionais e metas de peças sem expor valores monetários.
            </p>
            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setMostrarModalAvisoAdmin(false)}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-colors"
              >
                Entendi • Manter TV Usinagem
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
