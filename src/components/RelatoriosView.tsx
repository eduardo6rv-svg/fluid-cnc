import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  FileSpreadsheet,
  Download,
  Filter,
  Calendar,
  Layers,
  User,
  Cpu,
  DollarSign,
  Clock,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Search,
} from 'lucide-react';
import {
  formatarMoeda,
  formatarMinutosHoras,
  formatarPercentual,
  formatarDataHora,
} from '../lib/calculations';

export const RelatoriosView: React.FC = () => {
  const {
    torneiros,
    maquinas,
    ordensProducao,
    tarefas,
    paradas,
    refugos,
  } = useApp();

  // Estados de Filtro
  const [tipoRelatorio, setTipoRelatorio] = useState<'PRODUCAO' | 'TORNEIRO' | 'MAQUINA' | 'PARADAS' | 'REFUGOS'>('PRODUCAO');
  const [filtroPeriodo, setFiltroPeriodo] = useState<'HOJE' | 'SEMANA' | 'MES' | 'TODOS'>('HOJE');
  const [filtroTorneiro, setFiltroTorneiro] = useState<string>('TODOS');
  const [filtroMaquina, setFiltroMaquina] = useState<string>('TODOS');
  const [filtroOp, setFiltroOp] = useState<string>('TODAS');

  // Filtrar tarefas base
  const tarefasFiltradas = useMemo(() => {
    const hojeStr = new Date().toISOString().split('T')[0];

    return tarefas.filter(t => {
      if (filtroPeriodo === 'HOJE') {
        const dataTar = (t.hora_inicio || t.created_at || '').split('T')[0];
        if (dataTar && dataTar !== hojeStr) return false;
      }
      if (filtroTorneiro !== 'TODOS' && t.torneiro_id !== filtroTorneiro) return false;
      if (filtroMaquina !== 'TODOS' && t.maquina_id !== filtroMaquina) return false;
      if (filtroOp !== 'TODAS' && t.numero_op !== filtroOp) return false;
      return true;
    });
  }, [tarefas, filtroPeriodo, filtroTorneiro, filtroMaquina, filtroOp]);

  // Totais do Relatório Atual
  const totaisGerais = useMemo(() => {
    let pecas = 0;
    let valor = 0;
    let minProd = 0;
    let minPar = 0;
    let refugosTot = 0;
    let somaEfic = 0;
    let countEfic = 0;

    tarefasFiltradas.forEach(t => {
      pecas += t.quantidade_produzida || 0;
      valor += t.valor_produzido || 0;
      minProd += t.tempo_produtivo_minutos || 0;
      minPar += t.tempo_parado_minutos || 0;
      refugosTot += t.quantidade_refugada || 0;

      if (t.eficiencia && t.eficiencia > 0) {
        somaEfic += t.eficiencia;
        countEfic++;
      }
    });

    const horasProd = minProd / 60;
    const valorPorHora = horasProd > 0 ? valor / horasProd : 0;
    const eficaciaMedia = countEfic > 0 ? somaEfic / countEfic : 0;

    return {
      pecas,
      valor,
      minProd,
      minPar,
      refugosTot,
      valorPorHora,
      eficaciaMedia,
    };
  }, [tarefasFiltradas]);

  // Função para exportar dados para CSV
  const exportarCSV = () => {
    let headers: string[] = [];
    let rows: (string | number)[][] = [];
    let filename = `relatorio_usinagem_${tipoRelatorio.toLowerCase()}_${new Date().toISOString().split('T')[0]}.csv`;

    if (tipoRelatorio === 'PRODUCAO') {
      headers = [
        'ID Tarefa',
        'Numero OP',
        'Peca',
        'Torneiro',
        'Maquina',
        'Qtd Planejada',
        'Qtd Produzida',
        'Refugos',
        'Valor / Peca (R$)',
        'Valor Total Produzido (R$)',
        'Tempo Produtivo (min)',
        'Tempo Parado (min)',
        'Eficiencia (%)',
        'Status',
        'Data Inicio',
        'Data Fim',
      ];

      rows = tarefasFiltradas.map(t => [
        t.id,
        t.numero_op || '',
        t.peca_nome || '',
        t.torneiro_nome || '',
        t.maquina_codigo || '',
        t.quantidade_planejada || 0,
        t.quantidade_produzida || 0,
        t.quantidade_refugada || 0,
        t.valor_por_peca || 0,
        t.valor_produzido || 0,
        t.tempo_produtivo_minutos || 0,
        t.tempo_parado_minutos || 0,
        t.eficiencia || 0,
        t.status,
        t.hora_inicio || '',
        t.hora_fim || '',
      ]);
    } else if (tipoRelatorio === 'PARADAS') {
      headers = ['ID', 'Tarefa ID', 'Torneiro', 'Maquina', 'Motivo', 'Inicio', 'Fim', 'Duracao (min)', 'Observacao'];
      rows = paradas.map(p => {
        const tar = tarefas.find(t => t.id === p.tarefa_id);
        return [
          p.id,
          p.tarefa_id,
          tar?.torneiro_nome || '',
          tar?.maquina_codigo || '',
          p.motivo,
          p.hora_inicio,
          p.hora_fim || 'Em andamento',
          p.tempo_minutos,
          p.observacao || '',
        ];
      });
    } else if (tipoRelatorio === 'REFUGOS') {
      headers = ['ID', 'Tarefa ID', 'Torneiro', 'Peca', 'Quantidade', 'Motivo', 'Data Hora', 'Observacao'];
      rows = refugos.map(r => {
        const tar = tarefas.find(t => t.id === r.tarefa_id);
        return [
          r.id,
          r.tarefa_id,
          tar?.torneiro_nome || '',
          tar?.peca_nome || '',
          r.quantidade,
          r.motivo,
          r.data_hora,
          r.observacao || '',
        ];
      });
    }

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(';'), ...rows.map(r => r.map(cell => `"${cell}"`).join(';'))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 space-y-6">
      
      {/* CABEÇALHO */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
              RELATÓRIOS GERENCIAIS & EXPORTAÇÃO
            </h1>
            <span className="bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded uppercase">
              Auditoria & BI
            </span>
          </div>
          <p className="text-xs text-slate-400 font-medium mt-0.5">
            Relatórios analíticos de produtividade fabril, rendimento financeiro (R$/h), paradas e refugos com exportação CSV
          </p>
        </div>

        <button
          id="btn-exportar-csv"
          onClick={exportarCSV}
          className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          EXPORTAR DADOS PARA CSV / EXCEL
        </button>
      </div>

      {/* FILTROS E ABAS DO RELATÓRIO */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          
          {/* Tipos de Relatórios */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => setTipoRelatorio('PRODUCAO')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                tipoRelatorio === 'PRODUCAO' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Produção Geral
            </button>
            <button
              onClick={() => setTipoRelatorio('PARADAS')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                tipoRelatorio === 'PARADAS' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Histórico de Paradas
            </button>
            <button
              onClick={() => setTipoRelatorio('REFUGOS')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                tipoRelatorio === 'REFUGOS' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Histórico de Refugos
            </button>
          </div>

          {/* Período */}
          <div className="flex items-center gap-1 text-xs">
            <span className="text-slate-400 font-bold mr-1">Período:</span>
            {(['HOJE', 'SEMANA', 'MES', 'TODOS'] as const).map(p => (
              <button
                key={p}
                onClick={() => setFiltroPeriodo(p)}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors ${
                  filtroPeriodo === p ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {p === 'HOJE' ? 'Hoje' : p === 'SEMANA' ? 'Semana' : p === 'MES' ? 'Mês' : 'Todos'}
              </button>
            ))}
          </div>
        </div>

        {/* Filtros Dropdown */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
          <div>
            <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Filtrar Torneiro:</label>
            <select
              value={filtroTorneiro}
              onChange={e => setFiltroTorneiro(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2 text-white"
            >
              <option value="TODOS">Todos os Torneiros</option>
              {torneiros.map(t => (
                <option key={t.id} value={t.id}>{t.nome}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Filtrar Máquina:</label>
            <select
              value={filtroMaquina}
              onChange={e => setFiltroMaquina(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2 text-white"
            >
              <option value="TODOS">Todas as Máquinas</option>
              {maquinas.map(m => (
                <option key={m.id} value={m.id}>{m.codigo} - {m.nome}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Filtrar Ordem de Produção:</label>
            <select
              value={filtroOp}
              onChange={e => setFiltroOp(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2 text-white"
            >
              <option value="TODAS">Todas as OPs</option>
              {ordensProducao.map(o => (
                <option key={o.id} value={o.numero_op}>OP {o.numero_op} - {o.peca_nome}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* QUADRO DE RESUMO CONSOLIDADO */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <span className="text-[10px] font-bold text-slate-400 uppercase block">Valor Produzido</span>
          <strong className="text-lg font-black text-emerald-400 mt-1 block">
            {formatarMoeda(totaisGerais.valor)}
          </strong>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <span className="text-[10px] font-bold text-slate-400 uppercase block">Peças Aprovadas</span>
          <strong className="text-lg font-black text-white mt-1 block">
            {totaisGerais.pecas} <span className="text-xs text-slate-400">pçs</span>
          </strong>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <span className="text-[10px] font-bold text-slate-400 uppercase block">Horas Produtivas</span>
          <strong className="text-lg font-black text-emerald-400 font-mono mt-1 block">
            {formatarMinutosHoras(totaisGerais.minProd)}
          </strong>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <span className="text-[10px] font-bold text-slate-400 uppercase block">Horas Paradas</span>
          <strong className="text-lg font-black text-amber-400 font-mono mt-1 block">
            {formatarMinutosHoras(totaisGerais.minPar)}
          </strong>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <span className="text-[10px] font-bold text-slate-400 uppercase block">Rendimento Médio</span>
          <strong className="text-lg font-black text-amber-300 mt-1 block">
            {totaisGerais.valorPorHora > 0 ? `${formatarMoeda(totaisGerais.valorPorHora)}/h` : '--'}
          </strong>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <span className="text-[10px] font-bold text-slate-400 uppercase block">Eficiência Média</span>
          <strong className="text-lg font-black text-emerald-400 mt-1 block">
            {formatarPercentual(totaisGerais.eficaciaMedia)}
          </strong>
        </div>
      </div>

      {/* TABELA DE DADOS DO RELATÓRIO */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        
        {tipoRelatorio === 'PRODUCAO' && (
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
                  <th className="py-2.5 px-2 text-right">R$ / Peça</th>
                  <th className="py-2.5 px-2 text-right">Total Gerado</th>
                  <th className="py-2.5 px-2 text-right">Produtivo</th>
                  <th className="py-2.5 px-2 text-right">Parado</th>
                  <th className="py-2.5 px-2 text-right">Eficiência</th>
                  <th className="py-2.5 px-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {tarefasFiltradas.map(t => (
                  <tr key={t.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3">
                      <span className="font-mono font-bold text-emerald-300">OP {t.numero_op}</span>
                      <div className="text-[10px] text-slate-400">{t.peca_nome}</div>
                    </td>
                    <td className="py-3 px-3 font-bold text-white">{t.torneiro_nome}</td>
                    <td className="py-3 px-3 text-amber-300 font-bold">{t.maquina_codigo}</td>
                    <td className="py-3 px-2 text-right text-slate-400">{t.quantidade_planejada}</td>
                    <td className="py-3 px-2 text-right font-black text-emerald-400">{t.quantidade_produzida}</td>
                    <td className="py-3 px-2 text-right font-bold text-red-400">{t.quantidade_refugada}</td>
                    <td className="py-3 px-2 text-right text-slate-300">{formatarMoeda(t.valor_por_peca)}</td>
                    <td className="py-3 px-2 text-right font-black text-white">{formatarMoeda(t.valor_produzido)}</td>
                    <td className="py-3 px-2 text-right font-mono text-emerald-400">{formatarMinutosHoras(t.tempo_produtivo_minutos)}</td>
                    <td className="py-3 px-2 text-right font-mono text-amber-400">{formatarMinutosHoras(t.tempo_parado_minutos)}</td>
                    <td className="py-3 px-2 text-right font-black text-emerald-400">
                      {t.eficiencia > 0 ? formatarPercentual(t.eficiencia) : '--'}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tipoRelatorio === 'PARADAS' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                  <th className="py-2.5 px-3">Início</th>
                  <th className="py-2.5 px-3">Fim</th>
                  <th className="py-2.5 px-3">Motivo da Interrupção</th>
                  <th className="py-2.5 px-2 text-right">Duração</th>
                  <th className="py-2.5 px-3">Observação Registrada</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {paradas.map(p => (
                  <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 font-mono text-slate-300">{formatarDataHora(p.hora_inicio)}</td>
                    <td className="py-3 px-3 font-mono text-slate-300">{p.hora_fim ? formatarDataHora(p.hora_fim) : 'Em andamento'}</td>
                    <td className="py-3 px-3">
                      <span className="bg-amber-950 text-amber-300 border border-amber-800 font-bold px-2 py-0.5 rounded">
                        {p.motivo}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right font-mono font-black text-amber-400">
                      {formatarMinutosHoras(p.tempo_minutos)}
                    </td>
                    <td className="py-3 px-3 text-slate-400">{p.observacao || '--'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tipoRelatorio === 'REFUGOS' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                  <th className="py-2.5 px-3">Data / Hora</th>
                  <th className="py-2.5 px-2 text-right">Quantidade Refugada</th>
                  <th className="py-2.5 px-3">Motivo do Descarte</th>
                  <th className="py-2.5 px-3">Observações Técnicas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {refugos.map(r => (
                  <tr key={r.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 font-mono text-slate-300">{formatarDataHora(r.data_hora)}</td>
                    <td className="py-3 px-2 text-right font-black text-red-400">{r.quantidade} pçs</td>
                    <td className="py-3 px-3">
                      <span className="bg-red-950 text-red-300 border border-red-800 font-bold px-2 py-0.5 rounded">
                        {r.motivo}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-400">{r.observacao || '--'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </div>

    </div>
  );
};
