import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Sparkles,
  Send,
  Bot,
  User,
  Wrench,
  Cpu,
  PlusCircle,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Zap,
  RotateCcw,
  Building2,
  Clock,
  DollarSign,
  Layers,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { processarComandoUsinagemLocal } from '../lib/aiCopilotService';

interface Message {
  id: string;
  sender: 'user' | 'ai';
  texto: string;
  timestamp: string;
  acoesExecutadas?: string[];
  sugestoes?: string[];
}

export const AdminAiCopilot: React.FC = () => {
  const {
    currentUser,
    companySettings,
    adminCredentials,
    maquinas,
    torneiros,
    pecas,
    clientes,
    ordensProducao,
    metas,
    salvarMaquina,
    salvarTorneiro,
    salvarPeca,
    salvarCliente,
    criarOrdemProducao,
    atualizarConfiguracoesEmpresa,
    salvarMetaDireta,
  } = useApp();

  const [inputPrompt, setInputPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'msg-welcome',
      sender: 'ai',
      texto: `👋 Olá, **${currentUser?.nome || 'Administrador'}**! Eu sou o seu **Copilot de Usinagem & PCP** com inteligência artificial integrada.\n\nEu posso **editar e cadastrar qualquer coisa no aplicativo** por você através de mensagens de texto, além de calcular orçamentos, parâmetros de corte e analisar a fila de produção.\n\nExperimente um comando rápido abaixo ou digite o que precisa!`,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      sugestoes: [
        'Cadastre o Torno CNC Romi GL240',
        'Crie a peça Bucha Flangeada Bronze com preço R$ 55 e tempo 6 min',
        'Cadastre o torneiro Carlos no 1º turno',
        'Crie uma OP urgente de 100 peças',
        'Qual o avanço e velocidade de corte para Aço 1045?',
      ],
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Execução de ações retornadas pela IA no estado do aplicativo
  const executarAcoes = async (acoes: any[]): Promise<string[]> => {
    const logsExecucao: string[] = [];

    for (const acao of acoes) {
      try {
        switch (acao.tipo) {
          case 'ADICIONAR_MAQUINA': {
            const { codigo, modelo, tipo } = acao.dados;
            const codFinal = codigo || `CNC-0${maquinas.length + 1}`;
            const modFinal = modelo || 'Torno CNC Romi GL240';
            await salvarMaquina({
              codigo: codFinal,
              nome: modFinal,
              tipo: tipo || 'Torno CNC',
              ativo: true,
            });
            logsExecucao.push(`Máquina "${modFinal}" (${codFinal}) cadastrada com sucesso.`);
            break;
          }

          case 'ADICIONAR_TORNEIRO': {
            const { nome, matricula, turno, telefone } = acao.dados;
            const nomeFinal = nome || 'Novo Torneiro';
            const matFinal = matricula || `OP-00${torneiros.length + 1}`;
            await salvarTorneiro({
              nome: nomeFinal,
              matricula: matFinal,
              turno: turno || '1º Turno (06:00 às 15:48)',
              telefone: telefone || '',
              ativo: true,
            });
            logsExecucao.push(`Torneiro "${nomeFinal}" (Matrícula: ${matFinal}) cadastrado com sucesso.`);
            break;
          }

          case 'ADICIONAR_PECA': {
            const { codigo, descricao, tempoPadraoMinutos, precoUnitario } = acao.dados;
            const codFinal = codigo || `PC-00${pecas.length + 1}`;
            const descFinal = descricao || 'Peça Usinada';
            const valorFinal = Number(precoUnitario) || 50.0;
            const tempoFinal = Number(tempoPadraoMinutos) || 10;
            await salvarPeca({
              codigo: codFinal,
              nome: descFinal,
              descricao: descFinal,
              tempo_padrao_minutos: tempoFinal,
              valor_por_peca: valorFinal,
              ativo: true,
            });
            logsExecucao.push(`Peça "${descFinal}" (${codFinal}) a R$ ${valorFinal.toFixed(2)} cadastrada.`);
            break;
          }

          case 'ATUALIZAR_PRECO_PECA': {
            const { pecaId, codigo, novoPrecoUnitario } = acao.dados;
            const pecaAlvo = pecas.find(p => p.id === pecaId || p.codigo === codigo) || pecas[0];
            if (pecaAlvo) {
              await salvarPeca(
                {
                  codigo: pecaAlvo.codigo,
                  nome: pecaAlvo.nome,
                  descricao: pecaAlvo.descricao,
                  tempo_padrao_minutos: pecaAlvo.tempo_padrao_minutos,
                  valor_por_peca: Number(novoPrecoUnitario) || pecaAlvo.valor_por_peca,
                  ativo: pecaAlvo.ativo,
                },
                pecaAlvo.id
              );
              logsExecucao.push(`Preço da peça "${pecaAlvo.descricao}" alterado para R$ ${Number(novoPrecoUnitario).toFixed(2)}.`);
            }
            break;
          }

          case 'ADICIONAR_CLIENTE': {
            const { nome, cnpj, contato } = acao.dados;
            const nomeFinal = nome || 'Cliente Industrial';
            await salvarCliente({
              nome: nomeFinal,
              cnpj: cnpj || '',
              contato: contato || '',
              ativo: true,
            });
            logsExecucao.push(`Cliente "${nomeFinal}" cadastrado no sistema.`);
            break;
          }

          case 'CRIAR_OP': {
            const { numeroOp, pecaId, quantidade, prioridade, observacoes } = acao.dados;
            const pecaAlvo = pecas.find(p => p.id === pecaId) || pecas[0];
            const qtd = Number(quantidade) || 50;
            const valorUnit = pecaAlvo ? pecaAlvo.valor_por_peca : 35.0;
            const tempoUnit = pecaAlvo ? pecaAlvo.tempo_padrao_minutos : 12;
            const numOpFinal = numeroOp || `OP-${Math.floor(1000 + Math.random() * 9000)}`;

            await criarOrdemProducao({
              numero_op: numOpFinal,
              cliente_id: clientes[0]?.id || 'cli-padrao',
              peca_id: pecaAlvo?.id || 'peca-padrao',
              quantidade_planejada: qtd,
              valor_por_peca: valorUnit,
              tempo_padrao_minutos: tempoUnit,
              prioridade: (prioridade as any) || 'NORMAL',
              prazo: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0],
              status: 'EM_PRODUCAO',
              observacoes: observacoes || 'Ordem gerada pelo Copilot IA',
            });
            logsExecucao.push(`Ordem de Produção "${numOpFinal}" com ${qtd} peças despachada.`);
            break;
          }

          case 'ATUALIZAR_CONFIG_EMPRESA': {
            atualizarConfiguracoesEmpresa(acao.dados);
            logsExecucao.push(`Configurações da empresa atualizadas.`);
            break;
          }

          case 'DEFINIR_META': {
            const { valorMeta, quantidadeMeta } = acao.dados;
            await salvarMetaDireta(Number(valorMeta) || 3500, Number(quantidadeMeta) || 150);
            logsExecucao.push(`Nova meta diária definida: R$ ${Number(valorMeta).toFixed(2)} / ${quantidadeMeta} peças.`);
            break;
          }
        }
      } catch (err) {
        console.error('Erro ao executar ação da IA:', err);
      }
    }

    return logsExecucao;
  };

  const handleEnviar = async (promptTexto?: string) => {
    const texto = (promptTexto || inputPrompt).trim();
    if (!texto || loading) return;

    const userMsg: Message = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      texto,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages(prev => [...prev, userMsg]);
    setInputPrompt('');
    setLoading(true);

    try {
      // Contexto completo do chão de fábrica para a IA
      const contextData = {
        companySettings,
        adminCredentials: { nome: adminCredentials.nome, email: adminCredentials.email },
        maquinas,
        torneiros,
        pecas,
        clientes,
        ordensProducao,
        metas,
      };

      let data: any = null;

      try {
        const res = await fetch('/api/ai/copilot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: texto,
            context: contextData,
          }),
        });

        if (res.ok) {
          data = await res.json();
        }
      } catch (fetchErr) {
        console.warn('API server indisponível (modo estático/Netlify). Utilizando motor inteligente local.');
      }

      // Se a API não respondeu ou está em ambiente estático (Netlify), processa no motor local
      if (!data || !data.resposta) {
        data = processarComandoUsinagemLocal(texto, contextData);
      }

      // Executar ações retornadas pela IA
      let acoesExecutadas: string[] = [];
      if (data.acoes && Array.isArray(data.acoes) && data.acoes.length > 0) {
        acoesExecutadas = await executarAcoes(data.acoes);
      }

      const aiMsg: Message = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        texto: data.resposta || 'Comando processado com sucesso.',
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        acoesExecutadas: acoesExecutadas.length > 0 ? acoesExecutadas : undefined,
        sugestoes: data.sugestoes,
      };

      setMessages(prev => [...prev, aiMsg]);
    } catch (error) {
      console.error('Erro ao processar:', error);
      // Fallback final garantido
      const contextData = { companySettings, maquinas, torneiros, pecas, clientes, ordensProducao, metas };
      const localData = processarComandoUsinagemLocal(texto, contextData);
      const acoesExecutadas = await executarAcoes(localData.acoes);

      const fallbackMsg: Message = {
        id: `ai-fb-${Date.now()}`,
        sender: 'ai',
        texto: localData.resposta,
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        acoesExecutadas: acoesExecutadas.length > 0 ? acoesExecutadas : undefined,
        sugestoes: localData.sugestoes,
      };
      setMessages(prev => [...prev, fallbackMsg]);
    } finally {
      setLoading(false);
    }
  };

  // Se não for administrador, não dá acesso
  if (currentUser?.perfil !== 'ADMINISTRADOR') {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center max-w-lg mx-auto my-8">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-4 font-bold">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-white mb-2">Acesso Restrito ao Administrador</h3>
        <p className="text-xs text-slate-400">
          O Copilot de Inteligência Artificial para edição total do aplicativo é exclusivo para usuários com perfil de <strong>ADMINISTRADOR</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col h-[700px]">
      {/* Cabeçalho do Copilot */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500 flex items-center justify-center text-slate-950 shadow-lg shadow-emerald-500/20 font-black">
              <Sparkles className="w-6 h-6" />
            </div>
            <span className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500 border-2 border-slate-900"></span>
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-white tracking-tight">
                Copilot IA • Usinagem & PCP
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">
                GEMINI 3.7 FLASH
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Edição total do aplicativo por linguagem natural • Exclusivo Administrador
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              setMessages([
                {
                  id: 'msg-cleared',
                  sender: 'ai',
                  texto: 'Conversa reiniciada. O que você gostaria de cadastrar ou ajustar no chão de fábrica?',
                  timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
                  sugestoes: [
                    'Cadastre um novo torno CNC',
                    'Crie uma peça com preço e tempo',
                    'Otimize a produção das OPs',
                  ],
                },
              ])
            }
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            title="Limpar Conversa"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Limpar</span>
          </button>
        </div>
      </div>

      {/* Área de Mensagens */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {messages.map(msg => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.sender === 'ai' && (
              <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-1">
                <Bot className="w-4 h-4" />
              </div>
            )}

            <div
              className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 text-xs leading-relaxed space-y-3 ${
                msg.sender === 'user'
                  ? 'bg-emerald-600 text-slate-950 font-medium rounded-tr-none shadow-lg shadow-emerald-600/10'
                  : 'bg-slate-950 border border-slate-800 text-slate-200 rounded-tl-none shadow-xl'
              }`}
            >
              {/* Texto da Mensagem */}
              <div className="whitespace-pre-wrap">{msg.texto}</div>

              {/* Badges de Ações Executadas Automaticamente */}
              {msg.acoesExecutadas && msg.acoesExecutadas.length > 0 && (
                <div className="p-3 bg-emerald-950/80 border border-emerald-800 rounded-xl space-y-1.5 mt-2">
                  <div className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    AÇÕES APLICADAS NO APLICATIVO EM TEMPO REAL:
                  </div>
                  <ul className="text-[11px] text-slate-300 space-y-1 pl-5 list-disc">
                    {msg.acoesExecutadas.map((log, idx) => (
                      <li key={idx} className="font-medium text-emerald-200">
                        {log}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Sugestões de próximos passos */}
              {msg.sugestoes && msg.sugestoes.length > 0 && (
                <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    Sugestões Rápidas:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.sugestoes.map((sug, sIdx) => (
                      <button
                        key={sIdx}
                        onClick={() => handleEnviar(sug)}
                        className="text-[11px] bg-slate-900 hover:bg-slate-850 hover:border-emerald-500/50 border border-slate-700 text-slate-300 hover:text-emerald-300 px-2.5 py-1 rounded-lg transition-all text-left cursor-pointer"
                      >
                        ⚡ {sug}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div
                className={`text-[10px] ${
                  msg.sender === 'user' ? 'text-emerald-950/70 text-right' : 'text-slate-500'
                }`}
              >
                {msg.timestamp}
              </div>
            </div>

            {msg.sender === 'user' && (
              <div className="w-8 h-8 rounded-xl bg-slate-800 text-slate-300 flex items-center justify-center shrink-0 mt-1">
                <User className="w-4 h-4" />
              </div>
            )}
          </motion.div>
        ))}

        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex gap-3 items-center text-xs text-emerald-400 bg-slate-950 border border-slate-800 rounded-2xl p-3.5 max-w-xs"
          >
            <div className="w-6 h-6 rounded-lg bg-emerald-500/20 flex items-center justify-center animate-spin">
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <span>Copilot pensando e aplicando no app...</span>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Atalhos Rápidos no rodapé */}
      <div className="px-4 py-2 bg-slate-950/60 border-t border-slate-800/80 flex items-center gap-2 overflow-x-auto text-[11px]">
        <span className="text-slate-500 font-bold uppercase tracking-wider text-[10px] shrink-0">
          Comandos:
        </span>
        <button
          onClick={() => handleEnviar('Cadastre o Torno CNC Romi GL240')}
          className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1 rounded-lg shrink-0 transition-colors border border-slate-700 cursor-pointer"
        >
          + Torno CNC
        </button>
        <button
          onClick={() => handleEnviar('Cadastre o Torneiro Roberto Lima no 1º turno')}
          className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1 rounded-lg shrink-0 transition-colors border border-slate-700 cursor-pointer"
        >
          + Funcionário
        </button>
        <button
          onClick={() => handleEnviar('Cadastre a peça Eixo Roscado Aço 1045 com preço de R$ 65 e tempo de 10 min')}
          className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1 rounded-lg shrink-0 transition-colors border border-slate-700 cursor-pointer"
        >
          + Peça & Preço
        </button>
        <button
          onClick={() => handleEnviar('Crie uma OP de 100 peças com prioridade urgente')}
          className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1 rounded-lg shrink-0 transition-colors border border-slate-700 cursor-pointer"
        >
          + OP Urgente
        </button>
        <button
          onClick={() => handleEnviar('Analise o chão de fábrica e me diga onde está o gargalo da produção')}
          className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1 rounded-lg shrink-0 transition-colors border border-slate-700 cursor-pointer"
        >
          📊 Diagnóstico Gargalos
        </button>
      </div>

      {/* Caixa de Entrada de Texto */}
      <div className="p-4 bg-slate-950 border-t border-slate-800">
        <form
          onSubmit={e => {
            e.preventDefault();
            handleEnviar();
          }}
          className="flex gap-2"
        >
          <input
            id="input-ai-copilot-prompt"
            type="text"
            value={inputPrompt}
            onChange={e => setInputPrompt(e.target.value)}
            disabled={loading}
            placeholder="Ex: 'Cadastre um torno Romi Centur 30D' ou 'Altere o preço da peça PC-001 para R$ 75'..."
            className="flex-1 bg-slate-800/90 border border-slate-700 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
          />
          <button
            id="btn-enviar-copilot"
            type="submit"
            disabled={loading || !inputPrompt.trim()}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-slate-950 font-black px-5 py-3 rounded-2xl shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline text-xs uppercase">Enviar</span>
          </button>
        </form>
      </div>
    </div>
  );
};
