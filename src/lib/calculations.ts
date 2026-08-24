/**
 * Módulo de Cálculos Industriais para Gestão à Vista - Usinagem
 * 
 * Regras:
 * - VALOR PRODUZIDO = quantidade_produzida * valor_por_peca
 * - VALOR PREVISTO = quantidade_planejada * valor_por_peca
 * - TEMPO TOTAL = hora_fim - hora_inicio
 * - TEMPO PARADO = soma de todas as paradas
 * - TEMPO PRODUTIVO = tempo_total - tempo_parado
 * - VALOR POR HORA = valor_produzido / horas_produtivas
 * - PEÇAS POR HORA = quantidade_produzida / horas_produtivas
 * - TEMPO PADRÃO TOTAL = quantidade_produzida * tempo_padrao_minutos
 * - EFICIÊNCIA = (tempo_padrao_total / tempo_produtivo) * 100
 * - ATINGIMENTO DA META = (quantidade_produzida / quantidade_planejada) * 100
 */

import { Tarefa, Parada } from '../types/database';

export function calcularValorProduzido(quantidadeProduzida: number, valorPorPeca: number): number {
  if (!quantidadeProduzida || !valorPorPeca || quantidadeProduzida < 0 || valorPorPeca < 0) return 0;
  return Number((quantidadeProduzida * valorPorPeca).toFixed(2));
}

export function calcularValorPrevisto(quantidadePlanejada: number, valorPorPeca: number): number {
  if (!quantidadePlanejada || !valorPorPeca || quantidadePlanejada < 0 || valorPorPeca < 0) return 0;
  return Number((quantidadePlanejada * valorPorPeca).toFixed(2));
}

export function calcularDiferencaMinutos(horaInicio: string | Date | null, horaFim: string | Date | null): number {
  if (!horaInicio) return 0;
  const start = new Date(horaInicio).getTime();
  const end = horaFim ? new Date(horaFim).getTime() : Date.now();
  if (isNaN(start) || isNaN(end) || end < start) return 0;
  const diffMinutes = Math.floor((end - start) / (1000 * 60));
  return Math.max(0, diffMinutes);
}

export function calcularTempoParadoTotal(paradas: Parada[]): number {
  if (!paradas || paradas.length === 0) return 0;
  return paradas.reduce((acc, p) => {
    if (p.duracao_minutos && p.duracao_minutos > 0) {
      return acc + p.duracao_minutos;
    }
    if (p.hora_inicio) {
      return acc + calcularDiferencaMinutos(p.hora_inicio, p.hora_fim);
    }
    return acc;
  }, 0);
}

export function calcularTempoProdutivoMinutos(tempoTotalMinutos: number, tempoParadoMinutos: number): number {
  const produtivo = tempoTotalMinutos - tempoParadoMinutos;
  return Math.max(0, produtivo);
}

export function calcularValorPorHora(valorProduzido: number, tempoProdutivoMinutos: number): number {
  if (!valorProduzido || !tempoProdutivoMinutos || tempoProdutivoMinutos <= 0) return 0;
  const horasProdutivas = tempoProdutivoMinutos / 60;
  if (horasProdutivas <= 0) return 0;
  return Number((valorProduzido / horasProdutivas).toFixed(2));
}

export function calcularPecasPorHora(quantidadeProduzida: number, tempoProdutivoMinutos: number): number {
  if (!quantidadeProduzida || !tempoProdutivoMinutos || tempoProdutivoMinutos <= 0) return 0;
  const horasProdutivas = tempoProdutivoMinutos / 60;
  if (horasProdutivas <= 0) return 0;
  return Number((quantidadeProduzida / horasProdutivas).toFixed(1));
}

export function calcularTempoPadraoTotal(quantidadeProduzida: number, tempoPadraoMinutos: number): number {
  if (!quantidadeProduzida || !tempoPadraoMinutos || quantidadeProduzida < 0 || tempoPadraoMinutos < 0) return 0;
  return Number((quantidadeProduzida * tempoPadraoMinutos).toFixed(2));
}

export function calcularEficiencia(tempoPadraoTotalMinutos: number, tempoProdutivoMinutos: number): number {
  if (!tempoPadraoTotalMinutos || !tempoProdutivoMinutos || tempoProdutivoMinutos <= 0) return 0;
  const eficiencia = (tempoPadraoTotalMinutos / tempoProdutivoMinutos) * 100;
  return Number(eficiencia.toFixed(1));
}

export function calcularAtingimentoMeta(quantidadeProduzida: number, quantidadePlanejada: number): number {
  if (!quantidadePlanejada || quantidadePlanejada <= 0) return 0;
  const atingimento = (quantidadeProduzida / quantidadePlanejada) * 100;
  return Number(atingimento.toFixed(1));
}

export function calcularIndicadoresTarefa(
  tarefa: Tarefa,
  paradas: Parada[] = [],
  dataFimOpcional?: string | null
): {
  tempoTotalMinutos: number;
  tempoParadoMinutos: number;
  tempoProdutivoMinutos: number;
  valorProduzido: number;
  valorPrevisto: number;
  eficiencia: number;
  pecasPorHora: number;
  valorPorHora: number;
  tempoPadraoTotal: number;
  atingimento: number;
} {
  const horaFimEfetiva = dataFimOpcional !== undefined ? dataFimOpcional : (tarefa.hora_fim || null);
  const tempoTotalMinutos = tarefa.hora_inicio
    ? calcularDiferencaMinutos(tarefa.hora_inicio, horaFimEfetiva)
    : 0;

  const tempoParadoMinutos = calcularTempoParadoTotal(paradas);
  const tempoProdutivoMinutos = calcularTempoProdutivoMinutos(tempoTotalMinutos, tempoParadoMinutos);

  const valorProduzido = calcularValorProduzido(tarefa.quantidade_produzida, tarefa.valor_por_peca);
  const valorPrevisto = calcularValorPrevisto(tarefa.quantidade_planejada, tarefa.valor_por_peca);

  const tempoPadraoTotal = calcularTempoPadraoTotal(tarefa.quantidade_produzida, tarefa.tempo_padrao_minutos);
  const eficiencia = calcularEficiencia(tempoPadraoTotal, tempoProdutivoMinutos);

  const pecasPorHora = calcularPecasPorHora(tarefa.quantidade_produzida, tempoProdutivoMinutos);
  const valorPorHora = calcularValorPorHora(valorProduzido, tempoProdutivoMinutos);
  const atingimento = calcularAtingimentoMeta(tarefa.quantidade_produzida, tarefa.quantidade_planejada);

  return {
    tempoTotalMinutos,
    tempoParadoMinutos,
    tempoProdutivoMinutos,
    valorProduzido,
    valorPrevisto,
    eficiencia,
    pecasPorHora,
    valorPorHora,
    tempoPadraoTotal,
    atingimento,
  };
}

// Formatadores de Exibição Industrial
export function formatarMoeda(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || isNaN(valor)) return '--';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valor);
}

export function formatarMinutosHoras(minutosTotais: number | null | undefined): string {
  if (minutosTotais === null || minutosTotais === undefined || isNaN(minutosTotais)) return '--';
  const min = Math.max(0, Math.floor(minutosTotais));
  const horas = Math.floor(min / 60);
  const restoMin = min % 60;
  if (horas === 0) {
    return `${restoMin}min`;
  }
  return `${horas}h ${restoMin.toString().padStart(2, '0')}min`;
}

export function formatarPercentual(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || isNaN(valor) || valor === 0) return '--';
  return `${valor.toFixed(1)}%`;
}

export function formatarDataHora(dataIso: string | null | undefined): string {
  if (!dataIso) return '--';
  try {
    const data = new Date(dataIso);
    if (isNaN(data.getTime())) return '--';
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(data);
  } catch {
    return '--';
  }
}

export function formatarHoraApenas(dataIso: string | null | undefined): string {
  if (!dataIso) return '--';
  try {
    const data = new Date(dataIso);
    if (isNaN(data.getTime())) return '--';
    return new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(data);
  } catch {
    return '--';
  }
}
