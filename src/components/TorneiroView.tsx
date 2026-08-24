import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Wrench,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Clock,
  AlertCircle,
  TrendingUp,
  DollarSign,
  Info,
  Calendar,
  Layers,
  ChevronRight,
  Sparkles,
  Flame,
  Plus,
  Minus,
  Check,
  ArrowRight,
  ListTodo,
  UserCheck,
  Cpu,
} from 'lucide-react';
import { Tarefa, PauseReason, ScrapReason } from '../types/database';
import {
  formatarMoeda,
  formatarMinutosHoras,
  formatarPercentual,
  formatarDataHora,
  calcularDiferencaMinutos,
  calcularIndicadoresTarefa,
} from '../lib/calculations';
import confetti from 'canvas-confetti';

export const TorneiroView: React.FC = () => {
  const {
    currentUser,
    currentTorneiro,
    torneiros,
    maquinas,
    tarefas,
    paradas,
    ordensProducao,
    iniciarTarefa,
    pausarTarefa,
    retomarTarefa,
    concluirTarefa,
    apontarProducaoParcial,
    reatribuirTorneiroTarefa,
    loginRapido,
  } = useApp();

  // Tab ativa no painel do torneiro
  const [tabOperador, setTabOperador] = useState<'MINHAS_TAREFAS' | 'FILA_USINAGEM'>('MINHAS_TAREFAS');

  // Estados dos modais de ação
  const [tarefaParaPausar, setTarefaParaPausar] = useState<Tarefa | null>(null);
  const [motivoPausa, setMotivoPausa] = useState<PauseReason>('Setup');
  const [obsPausa, setObsPausa] = useState<string>('');

  const [tarefaParaConcluir, setTarefaParaConcluir] = useState<Tarefa | null>(null);
  const [qtdProduzidaInput, setQtdProduzidaInput] = useState<number>(0);
  const [qtdRefugadaInput, setQtdRefugadaInput] = useState<number>(0);
  const [motivoRefugoInput, setMotivoRefugoInput] = useState<string>('Dimensional fora de tolerância');
  const [obsConclusao, setObsConclusao] = useState<string>('');

  const [tarefaDetalhes, setTarefaDetalhes] = useState<Tarefa | null>(null);
  const [tempoCorrente, setTempoCorrente] = useState<Date>(new Date());
  const [feedbackIncremento, setFeedbackIncremento] = useState<string | null>(null);

  // Atualizar relógio a cada segundo para contadores dinâmicos
  useEffect(() => {
    const timer = setInterval(() => setTempoCorrente(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Identificar torneiro ativo
  const torneiroAtivo = currentTorneiro || torneiros[0];

  // Filtrar apenas tarefas atribuídas a este torneiro
  const minhasTarefas = tarefas.filter(
    t => t.torneiro_id === torneiroAtivo?.id || (t.torneiro_nome && t.torneiro_nome === torneiroAtivo?.nome)
  );

  // Tarefas pendentes no chão de fábrica aguardando operador ou disponíveis
  const tarefasDisponiveisChao = tarefas.filter(
    t => t.status === 'PENDENTE' && t.torneiro_id !== torneiroAtivo?.id
  );

  // Ordenar: Em andamento / Pausada primeiro, depois Pendente, depois Concluídas
  const tarefasOrdenadas = [...minhasTarefas].sort((a, b) => {
    const ordem: Record<string, number> = {
      EM_ANDAMENTO: 1,
      PAUSADA: 2,
      PENDENTE: 3,
      CONCLUIDA: 4,
      CANCELADA: 5,
    };
    return (ordem[a.status] || 99) - (ordem[b.status] || 99);
  });

  // Estatísticas rápidas do torneiro hoje
  const concluidasHoje = minhasTarefas.filter(t => t.status === 'CONCLUIDA');
  const totalPecasProduzidasHoje = minhasTarefas.reduce((acc, t) => acc + (t.quantidade_produzida || 0), 0);
  const totalValorGeradoHoje = minhasTarefas.reduce((acc, t) => acc + (t.valor_produzido || 0), 0);

  // Apontamento rápido de peças (+1, +5)
  const handleIncrementarPecas = async (tarefaId: string, incremento: number) => {
    const res = await apontarProducaoParcial(tarefaId, incremento);
    if (res.sucesso) {
      setFeedbackIncremento(`+${incremento} peça(s) computada(s) em tempo real!`);
      setTimeout(() => setFeedbackIncremento(null), 3000);
    }
  };

  // Puxar tarefa da fila geral para si
  const handleAssumirTarefa = async (tarefaId: string) => {
    if (!torneiroAtivo) return;
    await reatribuirTorneiroTarefa(tarefaId, torneiroAtivo.id);
    setTabOperador('MINHAS_TAREFAS');
  };

  // Abertura do modal de conclusão
  const abrirModalConcluir = (tar: Tarefa) => {
    setTarefaParaConcluir(tar);
    setQtdProduzidaInput(tar.quantidade_produzida || tar.quantidade_planejada);
    setQtdRefugadaInput(0);
    setMotivoRefugoInput('Dimensional fora de tolerância');
    setObsConclusao('');
  };

  // Executar conclusão
  const handleConfirmarConclusao = async () => {
    if (!tarefaParaConcluir) return;

    if (qtdProduzidaInput < 0) {
      alert('A quantidade produzida não pode ser negativa.');
      return;
    }

    const res = await concluirTarefa(tarefaParaConcluir.id, {
      quantidadeProduzida: Number(qtdProduzidaInput),
      quantidadeRefugada: Number(qtdRefugadaInput),
      motivoRefugo: qtdRefugadaInput > 0 ? motivoRefugoInput : undefined,
      observacao: obsConclusao,
    });

    if (res.sucesso) {
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {}
      setTarefaParaConcluir(null);
    } else {
      alert(res.erro || 'Erro ao concluir tarefa.');
    }
  };

  // Executar pausa
  const handleConfirmarPausa = async () => {
    if (!tarefaParaPausar) return;
    const res = await pausarTarefa(tarefaParaPausar.id, motivoPausa, obsPausa);
    if (res.sucesso) {
      setTarefaParaPausar(null);
      setObsPausa('');
    } else {
      alert(res.erro || 'Erro ao pausar tarefa.');
    }
  };

  const dataHojeFormatada = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(tempoCorrente);

  const motivosPausaLista: PauseReason[] = [
    'Setup',
    'Ajuste',
    'Troca de pastilha/ferramental',
    'Aguardando qualidade',
    'Aguardando programação',
    'Falta de material',
    'Falta de ferramenta',
    'Quebra de máquina',
    'Manutenção',
    'Almoço / Refeição',
    'Outros',
  ];

  const motivosRefugoLista: ScrapReason[] = [
    'Dimensional fora de tolerância',
    'Acabamento superficial rugoso',
    'Trinca / Falha de material',
    'Erro de programação / código G',
    'Desgaste / Quebra de ferramenta',
    'Erro de fixação / Usinagem excêntrica',
    'Setup inicial',
    'Outros',
  ];

  return (
    <div className="space-y-4 max-w-5xl mx-auto pb-12">
      
      {/* ==================================================================== */}
      {/* BARRA SUPERIOR DO TORNEIRO */}
      {/* ==================================================================== */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-emerald-500/20 text-xl">
            {(torneiroAtivo?.nome || 'T').charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {torneiroAtivo?.nome || 'Torneiro CNC'}
              </h1>
              <span className="bg-emerald-950 text-emerald-400 border border-emerald-800 text-xs font-bold px-2 py-0.5 rounded">
                Matrícula: {torneiroAtivo?.matricula || '--'}
              </span>
            </div>
            <p className="text-xs text-slate-400 capitalize flex items-center gap-2 mt-0.5">
              <span>{dataHojeFormatada}</span>
              <span>•</span>
              <span className="text-emerald-400 font-bold">1º Turno (06:00 - 15:48)</span>
            </p>
          </div>
        </div>

        {/* Troca Rápida de Operador (para estações compartilhadas/tablets) */}
        <div className="flex items-center gap-2 self-stretch sm:self-auto justify-between sm:justify-end">
          <div className="text-right">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Trocar Operador</span>
            <select
              id="select-trocar-torneiro"
              value={torneiroAtivo?.id}
              onChange={e => loginRapido('TORNEIRO', e.target.value)}
              className="bg-slate-800 border border-slate-700 text-white text-xs font-bold rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              {torneiros.map(t => (
                <option key={t.id} value={t.id}>
                  {t.nome} ({t.matricula})
                </option>
              ))}
            </select>
          </div>
        </div>

      </div>

      {/* ==================================================================== */}
      {/* CARDS RESUMO DO DIA DO TORNEIRO */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between shadow-md">
          <span className="text-[11px] font-bold text-slate-400 uppercase flex items-center justify-between">
            Peças Feitas Hoje
            <Layers className="w-4 h-4 text-emerald-400" />
          </span>
          <div className="text-2xl sm:text-3xl font-black text-emerald-400 mt-2 font-mono">
            {totalPecasProduzidasHoje} <span className="text-xs text-slate-400 font-bold">pçs</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between shadow-md">
          <span className="text-[11px] font-bold text-slate-400 uppercase flex items-center justify-between">
            Ordens Concluídas
            <CheckCircle2 className="w-4 h-4 text-blue-400" />
          </span>
          <div className="text-2xl sm:text-3xl font-black text-white mt-2 font-mono">
            {concluidasHoje.length} <span className="text-xs text-slate-400 font-bold">OPs</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 col-span-2 sm:col-span-1 flex flex-col justify-between shadow-md">
          <span className="text-[11px] font-bold text-slate-400 uppercase flex items-center justify-between">
            Minhas Tarefas na Fila
            <Clock className="w-4 h-4 text-amber-400" />
          </span>
          <div className="text-2xl sm:text-3xl font-black text-amber-400 mt-2 font-mono">
            {minhasTarefas.filter(t => t.status === 'PENDENTE' || t.status === 'EM_ANDAMENTO').length} <span className="text-xs text-slate-400 font-bold">pendentes</span>
          </div>
        </div>
      </div>

      {/* Notificação Toast de Feedback */}
      {feedbackIncremento && (
        <div className="bg-emerald-600 text-slate-950 px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 shadow-lg animate-bounce">
          <Sparkles className="w-4 h-4" />
          {feedbackIncremento}
        </div>
      )}

      {/* ==================================================================== */}
      {/* ABAS DINÂMICAS DO OPERADOR */}
      {/* ==================================================================== */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setTabOperador('MINHAS_TAREFAS')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            tabOperador === 'MINHAS_TAREFAS'
              ? 'bg-emerald-600 text-slate-950 shadow-md shadow-emerald-600/20'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <ListTodo className="w-4 h-4" />
          Minhas Ordens de Usinagem ({minhasTarefas.length})
        </button>

        <button
          onClick={() => setTabOperador('FILA_USINAGEM')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            tabOperador === 'FILA_USINAGEM'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <Flame className="w-4 h-4 text-amber-400" />
          Fila Geral de OPs ({tarefasDisponiveisChao.length} disponíveis)
        </button>
      </div>

      {/* ==================================================================== */}
      {/* LISTAGEM PRINCIPAL CONFORME ABA */}
      {/* ==================================================================== */}
      {tabOperador === 'MINHAS_TAREFAS' ? (
        <div className="space-y-4">
          {tarefasOrdenadas.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
              <h3 className="text-lg font-black text-white">Nenhuma tarefa atribuída a você no momento</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Você pode puxar uma OP da <strong>Fila Geral de Usinagem</strong> ou aguardar o Diretor / PCP despachar uma nova ordem.
              </p>
              <button
                onClick={() => setTabOperador('FILA_USINAGEM')}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 rounded-xl text-xs font-black uppercase transition-all inline-flex items-center gap-1.5"
              >
                Ver Fila Geral de OPs <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            tarefasOrdenadas.map(tarefa => {
              const isEmAndamento = tarefa.status === 'EM_ANDAMENTO';
              const isPausada = tarefa.status === 'PAUSADA';
              const isPendente = tarefa.status === 'PENDENTE';
              const isConcluida = tarefa.status === 'CONCLUIDA';

              const paradasDestaTarefa = paradas.filter(p => p.tarefa_id === tarefa.id);
              const tempoDecorridoMinutos = tarefa.hora_inicio
                ? calcularDiferencaMinutos(tarefa.hora_inicio, isConcluida ? tarefa.hora_fim : tempoCorrente)
                : 0;
              const tempoParadoMinutos = isConcluida
                ? tarefa.tempo_parado_minutos
                : paradasDestaTarefa.reduce((acc, p) => {
                    if (p.duracao_minutos) return acc + p.duracao_minutos;
                    if (p.hora_inicio) return acc + calcularDiferencaMinutos(p.hora_inicio, p.hora_fim || tempoCorrente);
                    return acc;
                  }, 0);
              const tempoProdutivoVivo = Math.max(0, tempoDecorridoMinutos - tempoParadoMinutos);

              const paradaAtiva = isPausada ? paradasDestaTarefa.find(p => p.hora_fim === null) : null;
              const tempoNaPausaMin = paradaAtiva ? calcularDiferencaMinutos(paradaAtiva.hora_inicio, tempoCorrente) : 0;

              const pecasProduzidas = tarefa.quantidade_produzida || 0;
              const pecasPlanejadas = tarefa.quantidade_planejada || 1;
              const progressoPercent = Math.min(100, Math.round((pecasProduzidas / pecasPlanejadas) * 100));

              return (
                <div
                  key={tarefa.id}
                  id={`card-tarefa-${tarefa.id}`}
                  className={`rounded-2xl border transition-all overflow-hidden ${
                    isEmAndamento
                      ? 'bg-slate-900 border-emerald-500 ring-2 ring-emerald-500/20 shadow-xl'
                      : isPausada
                      ? 'bg-slate-900 border-amber-500/80 ring-2 ring-amber-500/20 shadow-lg'
                      : isConcluida
                      ? 'bg-slate-900/60 border-slate-800 opacity-90'
                      : 'bg-slate-900 border-slate-700 shadow-md'
                  }`}
                >
                  {/* Faixa de Status Superior */}
                  <div
                    className={`px-4 py-2.5 flex items-center justify-between text-xs font-bold ${
                      isEmAndamento
                        ? 'bg-emerald-950/90 text-emerald-300 border-b border-emerald-800'
                        : isPausada
                        ? 'bg-amber-950/90 text-amber-300 border-b border-amber-800'
                        : isConcluida
                        ? 'bg-slate-800 text-slate-300 border-b border-slate-700'
                        : 'bg-slate-800 text-slate-400 border-b border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {isEmAndamento && (
                        <span className="flex h-2.5 w-2.5 relative">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                        </span>
                      )}
                      {isPausada && <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />}
                      {isConcluida && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                      {isPendente && <Clock className="w-4 h-4 text-slate-400" />}

                      <span className="uppercase tracking-wider">
                        {isEmAndamento
                          ? '🟢 EM ANDAMENTO'
                          : isPausada
                          ? `🟡 PAUSADA (${paradaAtiva?.motivo || 'Pausa'})`
                          : isConcluida
                          ? '✓ CONCLUÍDA'
                          : '⚪ PENDENTE'}
                      </span>
                    </div>

                    {/* Contador de Tempo */}
                    <div className="flex items-center gap-1 font-mono text-xs">
                      {isEmAndamento && (
                        <span className="text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded font-bold">
                          ⏱ {formatarMinutosHoras(tempoProdutivoVivo)} produtivo
                        </span>
                      )}
                      {isPausada && (
                        <span className="text-amber-400 bg-amber-950 px-2 py-0.5 rounded font-bold">
                          ⚠️ Pausado há {tempoNaPausaMin}min
                        </span>
                      )}
                      {isConcluida && (
                        <span className="text-slate-400">
                          {formatarMinutosHoras(tarefa.tempo_produtivo_minutos)} total
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Conteúdo Principal do Card */}
                  <div className="p-4 sm:p-5 space-y-4">
                    
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="bg-emerald-900/60 text-emerald-300 font-mono text-xs font-black px-2 py-0.5 rounded border border-emerald-700">
                            OP {tarefa.numero_op || '--'}
                          </span>
                          <span className="text-xs text-slate-400 font-medium">
                            {tarefa.cliente_nome}
                          </span>
                        </div>
                        <h2 className="text-lg sm:text-xl font-black text-white mt-1 leading-snug">
                          {tarefa.peca_nome}
                        </h2>
                        <p className="text-xs text-slate-400 font-mono">
                          Cód: {tarefa.peca_codigo || '--'}
                        </p>
                      </div>

                      <div className="text-right">
                        <div className="text-[10px] uppercase font-bold text-slate-400">Máquina</div>
                        <div className="text-xs sm:text-sm font-black text-amber-300 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700 mt-0.5 inline-block">
                          {tarefa.maquina_codigo || tarefa.maquina_nome || 'Torno 01'}
                        </div>
                      </div>
                    </div>

                    {/* Barra de Progresso de Peças da Ordem */}
                    <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80 space-y-1.5">
                      <div className="flex justify-between items-center text-xs font-bold">
                        <span className="text-slate-400">Peças Produzidas / Meta da OP:</span>
                        <span className="text-emerald-400 font-mono text-sm">
                          {pecasProduzidas} / {pecasPlanejadas} pçs ({progressoPercent}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                          style={{ width: `${progressoPercent}%` }}
                        />
                      </div>
                    </div>

                    {/* Botões de Apontamento Rápido em Tempo Real (+1, +5, -1) enquanto Usina */}
                    {isEmAndamento && (
                      <div className="bg-emerald-950/40 border border-emerald-700/60 p-3.5 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4" />
                            Apontamento Dinâmico de Peças (Ao Vivo)
                          </span>
                          <span className="text-[11px] text-emerald-400 font-bold">
                            Atualiza o Telão da Fábrica Instantaneamente
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          <button
                            onClick={() => handleIncrementarPecas(tarefa.id, 1)}
                            className="bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-slate-950 font-black py-2.5 rounded-xl text-sm transition-all shadow-md flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" /> +1 Peça
                          </button>
                          <button
                            onClick={() => handleIncrementarPecas(tarefa.id, 5)}
                            className="bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-slate-950 font-black py-2.5 rounded-xl text-sm transition-all shadow-md flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" /> +5 Peças
                          </button>
                          <button
                            onClick={() => handleIncrementarPecas(tarefa.id, 10)}
                            className="bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-800 text-white font-black py-2.5 rounded-xl text-sm transition-all shadow-md flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" /> +10 Peças
                          </button>
                          <button
                            onClick={() => handleIncrementarPecas(tarefa.id, -1)}
                            className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-2.5 rounded-xl text-xs transition-all border border-slate-700 flex items-center justify-center gap-1 cursor-pointer"
                            title="Corrigir / Subtrair 1 peça"
                          >
                            <Minus className="w-3.5 h-3.5" /> -1
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Observações da Tarefa */}
                    {tarefa.observacao && (
                      <div className="text-xs text-slate-300 bg-slate-800/40 p-2.5 rounded-lg border border-slate-700/60 flex items-start gap-2">
                        <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        <span>{tarefa.observacao}</span>
                      </div>
                    )}

                    {/* BOTÕES GRANDES DE CONTROLE INDUSTRIAL */}
                    <div className="pt-2">
                      {isPendente && (
                        <button
                          id={`btn-iniciar-tarefa-${tarefa.id}`}
                          onClick={() => iniciarTarefa(tarefa.id)}
                          className="w-full bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-slate-950 font-black text-base sm:text-lg uppercase py-4 rounded-xl shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Play className="w-6 h-6 fill-slate-950" />
                          [ INICIAR PRODUÇÃO ]
                        </button>
                      )}

                      {isEmAndamento && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <button
                            id={`btn-pausar-tarefa-${tarefa.id}`}
                            onClick={() => {
                              setTarefaParaPausar(tarefa);
                              setMotivoPausa('Setup');
                            }}
                            className="w-full bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-black text-sm sm:text-base uppercase py-3.5 rounded-xl shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Pause className="w-5 h-5 fill-slate-950" />
                            [ PAUSAR / SETUP ]
                          </button>

                          <button
                            id={`btn-concluir-tarefa-${tarefa.id}`}
                            onClick={() => abrirModalConcluir(tarefa)}
                            className="w-full bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-black text-sm sm:text-base uppercase py-3.5 rounded-xl shadow-lg shadow-blue-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <CheckCircle2 className="w-5 h-5" />
                            [ CONCLUIR ORDEM ]
                          </button>
                        </div>
                      )}

                      {isPausada && (
                        <button
                          id={`btn-retomar-tarefa-${tarefa.id}`}
                          onClick={() => retomarTarefa(tarefa.id)}
                          className="w-full bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-black text-base sm:text-lg uppercase py-4 rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <RotateCcw className="w-6 h-6" />
                          [ RETOMAR PRODUÇÃO ]
                        </button>
                      )}

                      {isConcluida && (
                        <button
                          onClick={() => setTarefaDetalhes(tarefa)}
                          className="w-full bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold text-xs uppercase py-2.5 rounded-xl border border-slate-700 transition-colors flex items-center justify-center gap-1.5"
                        >
                          Ver Histórico Completo de Produção
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                  </div>

                </div>
              );
            })
          )}
        </div>
      ) : (
        /* FILA GERAL DE OPS DISPONÍVEIS NA USINAGEM */
        <div className="space-y-3">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2 mb-1">
              <Flame className="w-4 h-4 text-amber-400" />
              Fila Geral de Ordens de Produção Disponíveis
            </h3>
            <p className="text-xs text-slate-400">
              Você pode assumir uma dessas tarefas para o seu torno diretamente clicando em <strong>"Puxar para Mim"</strong>.
            </p>
          </div>

          {tarefasDisponiveisChao.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500">
              Não há outras tarefas pendentes na fábrica. Todas estão atribuídas ou concluídas.
            </div>
          ) : (
            tarefasDisponiveisChao.map(tar => (
              <div
                key={tar.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-md"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="bg-emerald-950 text-emerald-300 font-mono text-xs font-black px-2 py-0.5 rounded border border-emerald-800">
                      OP {tar.numero_op}
                    </span>
                    <strong className="text-white text-sm">{tar.peca_nome}</strong>
                  </div>
                  <div className="text-xs text-slate-400 mt-1 flex items-center gap-3">
                    <span>Qtd: <strong className="text-white">{tar.quantidade_planejada} peças</strong></span>
                    <span>•</span>
                    <span>Máquina: <strong className="text-amber-300">{tar.maquina_codigo || 'Torno CNC'}</strong></span>
                  </div>
                </div>

                <button
                  onClick={() => handleAssumirTarefa(tar.id)}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black uppercase transition-all shadow-md flex items-center gap-1.5 cursor-pointer self-stretch sm:self-auto justify-center"
                >
                  <UserCheck className="w-4 h-4" />
                  Puxar para Mim
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL DE PAUSAR TAREFA */}
      {/* ==================================================================== */}
      {tarefaParaPausar && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden animate-slide-up sm:animate-fade-in">
            
            <div className="bg-amber-950/90 border-b border-amber-800/80 p-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-300 font-black text-base">
                <Pause className="w-5 h-5 fill-amber-300" />
                PAUSAR TAREFA (OP {tarefaParaPausar.numero_op})
              </div>
              <button
                onClick={() => setTarefaParaPausar(null)}
                className="text-slate-400 hover:text-white text-sm font-bold px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Selecione o Motivo da Parada:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {motivosPausaLista.map(motivo => (
                    <button
                      key={motivo}
                      type="button"
                      onClick={() => setMotivoPausa(motivo)}
                      className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer ${
                        motivoPausa === motivo
                          ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md'
                          : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-750'
                      }`}
                    >
                      {motivo}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  Observação / Detalhes (Opcional):
                </label>
                <textarea
                  value={obsPausa}
                  onChange={e => setObsPausa(e.target.value)}
                  placeholder="Ex: Aguardando ferramenta da afiação ou liberação de lote..."
                  rows={2}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setTarefaParaPausar(null)}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-sm py-3 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  id="btn-confirmar-pausa"
                  onClick={handleConfirmarPausa}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm uppercase py-3 rounded-xl shadow-lg transition-colors cursor-pointer"
                >
                  CONFIRMAR PAUSA
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL DE CONCLUIR TAREFA */}
      {/* ==================================================================== */}
      {tarefaParaConcluir && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden animate-slide-up sm:animate-fade-in">
            
            <div className="bg-blue-950/90 border-b border-blue-800/80 p-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-blue-300 font-black text-base">
                <CheckCircle2 className="w-5 h-5" />
                CONCLUIR APONTAMENTO (OP {tarefaParaConcluir.numero_op})
              </div>
              <button
                onClick={() => setTarefaParaConcluir(null)}
                className="text-slate-400 hover:text-white text-sm font-bold px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              
              <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Peça</div>
                  <div className="text-sm font-bold text-white">{tarefaParaConcluir.peca_nome}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Meta Planejada</div>
                  <div className="text-sm font-bold text-emerald-400">{tarefaParaConcluir.quantidade_planejada} peças</div>
                </div>
              </div>

              {/* Quantidade Produzida */}
              <div>
                <label className="block text-xs font-black text-slate-200 uppercase tracking-wider mb-1.5">
                  Quantidade Total Produzida (Peças Boas):
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQtdProduzidaInput(prev => Math.max(0, prev - 1))}
                    className="w-12 h-12 bg-slate-800 hover:bg-slate-700 rounded-xl text-lg font-bold text-white border border-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    id="input-qtd-produzida"
                    type="number"
                    min="0"
                    value={qtdProduzidaInput}
                    onChange={e => setQtdProduzidaInput(Math.max(0, parseInt(e.target.value) || 0))}
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-xl py-3 text-center text-xl font-black text-emerald-400 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setQtdProduzidaInput(prev => prev + 1)}
                    className="w-12 h-12 bg-slate-800 hover:bg-slate-700 rounded-xl text-lg font-bold text-white border border-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Refugos */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>Quantidade Refugada (Descarte):</span>
                  <span className="text-red-400 font-bold">{qtdRefugadaInput} pçs</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQtdRefugadaInput(prev => Math.max(0, prev - 1))}
                    className="w-10 h-10 bg-slate-800 hover:bg-slate-700 rounded-xl text-base font-bold text-white border border-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    id="input-qtd-refugada"
                    type="number"
                    min="0"
                    value={qtdRefugadaInput}
                    onChange={e => setQtdRefugadaInput(Math.max(0, parseInt(e.target.value) || 0))}
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-xl py-2.5 text-center text-base font-bold text-red-400 focus:outline-none focus:border-red-500"
                  />
                  <button
                    type="button"
                    onClick={() => setQtdRefugadaInput(prev => prev + 1)}
                    className="w-10 h-10 bg-slate-800 hover:bg-slate-700 rounded-xl text-base font-bold text-white border border-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {qtdRefugadaInput > 0 && (
                <div>
                  <label className="block text-xs font-bold text-red-300 uppercase tracking-wider mb-1">
                    Motivo do Refugo:
                  </label>
                  <select
                    id="select-motivo-refugo"
                    value={motivoRefugoInput}
                    onChange={e => setMotivoRefugoInput(e.target.value)}
                    className="w-full bg-slate-800 border border-red-900/60 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-red-500 cursor-pointer"
                  >
                    {motivosRefugoLista.map(motivo => (
                      <option key={motivo} value={motivo}>
                        {motivo}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Observação */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Observação da Produção:
                </label>
                <input
                  id="input-obs-conclusao"
                  type="text"
                  value={obsConclusao}
                  onChange={e => setObsConclusao(e.target.value)}
                  placeholder="Ex: Tolerância atingida, lote 100% inspecionado."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setTarefaParaConcluir(null)}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-sm py-3 rounded-xl transition-colors cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  id="btn-confirmar-conclusao"
                  onClick={handleConfirmarConclusao}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-sm uppercase py-3 rounded-xl shadow-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  CONFIRMAR & FINALIZAR
                </button>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL DETALHES DE TAREFA CONCLUÍDA */}
      {/* ==================================================================== */}
      {tarefaDetalhes && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
            
            <div className="bg-slate-800 p-4 flex items-center justify-between border-b border-slate-700">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Info className="w-4 h-4 text-emerald-400" />
                Detalhes do Apontamento • OP {tarefaDetalhes.numero_op}
              </h3>
              <button
                onClick={() => setTarefaDetalhes(null)}
                className="text-slate-400 hover:text-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div>
                  <span className="text-slate-400 block">Hora de Início:</span>
                  <span className="font-bold text-white">{formatarDataHora(tarefaDetalhes.hora_inicio)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Hora de Término:</span>
                  <span className="font-bold text-white">{formatarDataHora(tarefaDetalhes.hora_fim)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Tempo Produtivo:</span>
                  <span className="font-bold text-emerald-400">{formatarMinutosHoras(tarefaDetalhes.tempo_produtivo_minutos)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Tempo Parado:</span>
                  <span className="font-bold text-amber-400">{formatarMinutosHoras(tarefaDetalhes.tempo_parado_minutos)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Peças / Hora:</span>
                  <span className="font-bold text-white">{tarefaDetalhes.pecas_por_hora} pçs/h</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Valor / Hora:</span>
                  <span className="font-bold text-white">{formatarMoeda(tarefaDetalhes.valor_por_hora)}/h</span>
                </div>
              </div>

              {tarefaDetalhes.observacao && (
                <div>
                  <span className="font-bold text-slate-300 block mb-1">Observações:</span>
                  <p className="p-2.5 bg-slate-800 rounded-lg text-slate-300">{tarefaDetalhes.observacao}</p>
                </div>
              )}

              <button
                onClick={() => setTarefaDetalhes(null)}
                className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
