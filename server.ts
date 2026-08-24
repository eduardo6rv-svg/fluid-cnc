import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type, Schema } from '@google/genai';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

// Lazy Google GenAI Client
let genAIClient: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  if (!genAIClient) {
    genAIClient = new GoogleGenAI({ apiKey });
  }
  return genAIClient;
}

// Endpoint de saúde
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', hasGeminiKey: !!process.env.GEMINI_API_KEY });
});

// Endpoint do Copilot / Assistente de Usinagem & Gestão
app.post('/api/ai/copilot', async (req, res) => {
  try {
    const { prompt, context, history = [] } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Prompt é obrigatório' });
    }

    const ai = getGenAI();

    // Se a chave não estiver configurada no ambiente, fornecemos um fallback inteligente
    if (!ai) {
      // Fallback analítico local para testes e preview
      const respostaLocal = processarComandoLocal(prompt, context);
      return res.json(respostaLocal);
    }

    const systemInstruction = `Você é o Copilot de PCP e Usinagem de Precisão da empresa "${context?.companySettings?.nomeEmpresa || 'FLUID Usinagem'}".
Sua função é auxiliar EXCLUSIVAMENTE o Administrador da Usinagem com inteligência de chão de fábrica, cálculo de parâmetros de corte, otimização de máquinas CNC, orçamentos e edição direta do aplicativo através de ações estruturadas.

DADOS ATUAIS DA USINAGEM:
- Empresa: ${JSON.stringify(context?.companySettings || {})}
- Máquinas/Tornos Cadastrados (${context?.maquinas?.length || 0}): ${JSON.stringify(context?.maquinas?.map((m: any) => ({ id: m.id, codigo: m.codigo, modelo: m.modelo, status: m.status })) || [])}
- Torneiros/Operadores Cadastrados (${context?.torneiros?.length || 0}): ${JSON.stringify(context?.torneiros?.map((t: any) => ({ id: t.id, nome: t.nome, matricula: t.matricula })) || [])}
- Peças Cadastradas (${context?.pecas?.length || 0}): ${JSON.stringify(context?.pecas?.map((p: any) => ({ id: p.id, codigo: p.codigo, descricao: p.descricao, preco: p.preco_unitario, tempoMin: p.tempo_padrao_minutos })) || [])}
- Clientes Cadastrados (${context?.clientes?.length || 0}): ${JSON.stringify(context?.clientes?.map((c: any) => ({ id: c.id, nome: c.nome })) || [])}
- Ordens de Produção Ativas (${context?.ordensProducao?.length || 0}): ${JSON.stringify(context?.ordensProducao?.slice(0, 10).map((op: any) => ({ id: op.id, numero: op.numero_op, status: op.status, qtd: op.quantidade_total })) || [])}

SEU OBJETIVO:
1. Responder à pergunta ou solicitação do Administrador de forma clara, técnica e profissional.
2. Se o usuário pedir para CRIAR, CADASTRAR, EDITAR ou ALTERAR algo (máquinas, funcionários, peças, preços, OPs, clientes, configurações da empresa), você DEVE gerar as ações estruturadas correspondentes no campo "acoes" para que o app aplique as alterações imediatamente.
3. Tipos de ações permitidas:
   - "ADICIONAR_MAQUINA": { codigo, modelo, tipo, status }
   - "ADICIONAR_TORNEIRO": { nome, matricula, turno, telefone }
   - "ADICIONAR_PECA": { codigo, descricao, tempoPadraoMinutos, precoUnitario, material, clienteId }
   - "ATUALIZAR_PRECO_PECA": { pecaId, codigo, novoPrecoUnitario }
   - "ADICIONAR_CLIENTE": { nome, cnpj, contato, email, telefone }
   - "CRIAR_OP": { numeroOp, pecaId, quantidade, dataEntrega, prioridade, observacoes, maquinaSugeridaId }
   - "ATUALIZAR_CONFIG_EMPRESA": { nomeEmpresa, slogan, cnpj, telefone }
   - "DEFINIR_META": { valorMeta, quantidadeMeta }

Sempre retorne em JSON válido com o seguinte formato:
{
  "resposta": "Texto explicativo formatado em Markdown com conselhos de engenharia/PCP e resumo do que foi feito.",
  "acoes": [
    {
      "tipo": "ADICIONAR_MAQUINA | ADICIONAR_TORNEIRO | ADICIONAR_PECA | ATUALIZAR_PRECO_PECA | ADICIONAR_CLIENTE | CRIAR_OP | ATUALIZAR_CONFIG_EMPRESA | DEFINIR_META",
      "dados": { ... }
    }
  ],
  "sugestoes": ["Texto de pergunta ou ação sugerida 1", "Sugestão 2"]
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.7-flash',
      contents: [
        {
          role: 'user',
          parts: [{ text: `Mensagem do Administrador: "${prompt}"` }],
        },
      ],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
      },
    });

    const text = response.text || '{}';
    let parsedData;
    try {
      parsedData = JSON.parse(text);
    } catch {
      parsedData = {
        resposta: text,
        acoes: [],
        sugestoes: ['Verificar tornos disponíveis', 'Otimizar fila de OPs'],
      };
    }

    return res.json(parsedData);
  } catch (error: any) {
    console.error('Erro na API Gemini Copilot:', error);
    // Em caso de erro na chamada da API, faz fallback gracioso para não travar o usuário
    const fallback = processarComandoLocal(req.body.prompt || '', req.body.context);
    return res.json({
      ...fallback,
      aviso: 'Processado pelo motor interno de PCP da usinagem.',
    });
  }
});

// Processador de regras locais inteligente (funciona mesmo sem chave de API externa)
function processarComandoLocal(prompt: string, context: any) {
  const p = prompt.toLowerCase().trim();
  const acoes: any[] = [];
  let resposta = '';
  const sugestoes: string[] = [
    'Cadastrar novo torno CNC',
    'Criar nova peça com preço e tempo',
    'Otimizar fila de produção',
    'Calcular orçamento de lote',
  ];

  // 1. Cadastrar Máquina / Torno
  if (p.includes('torno') || p.includes('máquina') || p.includes('maquina') || p.includes('cnc')) {
    if (p.includes('cadastr') || p.includes('adicion') || p.includes('novo') || p.includes('cria')) {
      const matchModelo = prompt.match(/(?:torno|máquina|cnc)\s+([a-zA-Z0-9\s\-]+)/i);
      const modelo = matchModelo ? matchModelo[1].trim() : 'Torno CNC Romi GL240';
      const numMaq = (context?.maquinas?.length || 0) + 1;
      const codigo = `CNC-0${numMaq}`;

      acoes.push({
        tipo: 'ADICIONAR_MAQUINA',
        dados: {
          codigo,
          modelo: modelo.length > 3 ? modelo : 'Torno CNC Romi GL 240',
          tipo: 'TORNO_CNC',
          status: 'DISPONIVEL',
        },
      });

      resposta = `✅ **Novo Torno Cadastrado com Sucesso!**\n\n- **Código**: ${codigo}\n- **Modelo**: ${modelo}\n- **Status**: Disponível para receber ordens de produção.\n\nA máquina já foi inserida no sistema e está pronta para o despacho no chão de fábrica.`;
      return { resposta, acoes, sugestoes };
    }
  }

  // 2. Cadastrar Torneiro / Operador
  if (p.includes('torneiro') || p.includes('operador') || p.includes('funcionário') || p.includes('funcionario')) {
    if (p.includes('cadastr') || p.includes('adicion') || p.includes('novo') || p.includes('cria')) {
      const matchNome = prompt.match(/(?:torneiro|operador|funcionário|funcionario|nome)\s+([a-zA-ZÀ-ÿ\s]+)/i);
      const nome = matchNome ? matchNome[1].trim() : 'Operador Usinagem';
      const numMat = (context?.torneiros?.length || 0) + 1;
      const matricula = `OP-00${numMat}`;

      acoes.push({
        tipo: 'ADICIONAR_TORNEIRO',
        dados: {
          nome: nome.length > 2 ? nome : 'Novo Torneiro',
          matricula,
          turno: '1º Turno (06:00 às 15:48)',
          telefone: '(11) 99999-0000',
        },
      });

      resposta = `✅ **Funcionário/Torneiro Cadastrado!**\n\n- **Nome**: ${nome}\n- **Matrícula**: ${matricula}\n- **Turno**: 1º Turno\n\nO operador já possui acesso para apontamento direto pelo celular ou terminal da máquina.`;
      return { resposta, acoes, sugestoes };
    }
  }

  // 3. Cadastrar Peça com Preço
  if (p.includes('peça') || p.includes('peca') || p.includes('preço') || p.includes('preco')) {
    if (p.includes('cadastr') || p.includes('adicion') || p.includes('cria') || p.includes('nova')) {
      const precoMatch = prompt.match(/(?:r\$|preco|preço)\s*([\d,\.]+)/i);
      const preco = precoMatch ? parseFloat(precoMatch[1].replace(',', '.')) : 45.0;
      const tempoMatch = prompt.match(/(\d+)\s*(?:min|minuto)/i);
      const tempo = tempoMatch ? parseInt(tempoMatch[1], 10) : 8;

      const numPeca = (context?.pecas?.length || 0) + 1;
      const codigo = `PC-00${numPeca}`;
      const descricao = prompt.replace(/(?:cadastre|crie|adicione|uma|nova|peça|peca|com|preço|preco|tempo|de|r\$|\d+)/gi, '').trim() || 'Flange Adaptadora Aço 1045';

      acoes.push({
        tipo: 'ADICIONAR_PECA',
        dados: {
          codigo,
          descricao: descricao.length > 3 ? descricao : 'Eixo Usinado Aço 1045',
          tempoPadraoMinutos: tempo,
          precoUnitario: preco,
          material: 'Aço SAE 1045',
        },
      });

      resposta = `✅ **Peça Cadastrada no Catálogo!**\n\n- **Código**: ${codigo}\n- **Descrição**: ${descricao || 'Eixo Usinado Aço 1045'}\n- **Tempo de Ciclo**: ${tempo} min/peça\n- **Preço Unitário**: R$ ${preco.toFixed(2)}\n\nA peça já pode ser selecionada na abertura de novas OPs.`;
      return { resposta, acoes, sugestoes };
    }
  }

  // 4. Cadastrar Cliente
  if (p.includes('cliente')) {
    if (p.includes('cadastr') || p.includes('adicion') || p.includes('novo') || p.includes('cria')) {
      const nomeMatch = prompt.match(/(?:cliente)\s+([a-zA-ZÀ-ÿ0-9\s]+)/i);
      const nomeCliente = nomeMatch ? nomeMatch[1].trim() : 'Novo Cliente Industrial';

      acoes.push({
        tipo: 'ADICIONAR_CLIENTE',
        dados: {
          nome: nomeCliente,
          cnpj: '00.000.000/0001-99',
          contato: 'Compras / Engenharia',
          email: 'compras@cliente.com.br',
          telefone: '(11) 3333-4444',
        },
      });

      resposta = `✅ **Cliente Cadastrado com Sucesso!**\n\n- **Cliente**: ${nomeCliente}\n- **Status**: Ativo para faturamento e emissão de OPs.`;
      return { resposta, acoes, sugestoes };
    }
  }

  // 5. Criar Ordem de Produção (OP)
  if (p.includes('op') || p.includes('ordem') || p.includes('produção') || p.includes('producao')) {
    if (p.includes('cria') || p.includes('gerar') || p.includes('abrir') || p.includes('nova')) {
      const qtdMatch = prompt.match(/(\d+)\s*(?:peças|pecas|unidades|un)?/i);
      const qtd = qtdMatch ? parseInt(qtdMatch[1], 10) : 50;
      const numOp = `OP-2026-${Math.floor(100 + Math.random() * 900)}`;

      const pecaId = context?.pecas?.[0]?.id || '';
      const dataEntrega = new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0];

      acoes.push({
        tipo: 'CRIAR_OP',
        dados: {
          numeroOp: numOp,
          pecaId,
          quantidade: qtd,
          dataEntrega,
          prioridade: p.includes('urgente') ? 'URGENTE' : 'NORMAL',
          observacoes: 'Ordem gerada pelo Copilot de Usinagem.',
        },
      });

      resposta = `✅ **Ordem de Produção Gerada!**\n\n- **Número**: ${numOp}\n- **Quantidade**: ${qtd} peças\n- **Prazo de Entrega**: ${dataEntrega}\n- **Prioridade**: ${p.includes('urgente') ? '⚡ URGENTE' : 'NORMAL'}\n\nA OP foi despachada para a esteira e já aparece no painel de gestão à vista e na TV da fábrica.`;
      return { resposta, acoes, sugestoes };
    }
  }

  // 6. Alterar Nome da Empresa ou Configurações
  if (p.includes('nome da empresa') || p.includes('slogan') || p.includes('empresa')) {
    if (p.includes('muda') || p.includes('alter') || p.includes('troca') || p.includes('defin')) {
      const nomeMatch = prompt.match(/(?:para|empresa)\s*['"]?([a-zA-ZÀ-ÿ0-9\s]+)['"]?/i);
      const novoNome = nomeMatch ? nomeMatch[1].trim() : 'FLUID Usinagem CNC';

      acoes.push({
        tipo: 'ATUALIZAR_CONFIG_EMPRESA',
        dados: {
          nomeEmpresa: novoNome,
        },
      });

      resposta = `✅ **Identidade da Empresa Atualizada!**\n\n- **Novo Nome**: ${novoNome}\n\nO cabeçalho do aplicativo, relatórios e telas da TV foram atualizados em tempo real.`;
      return { resposta, acoes, sugestoes };
    }
  }

  // 7. Resposta Geral de Análise de Usinagem & PCP
  const totalMaquinas = context?.maquinas?.length || 0;
  const totalTorneiros = context?.torneiros?.length || 0;
  const totalPecas = context?.pecas?.length || 0;
  const totalOps = context?.ordensProducao?.length || 0;

  resposta = `🤖 **Copilot de Usinagem & PCP Ativo**

Analisei o chão de fábrica atual:
- **Tornos/Máquinas**: ${totalMaquinas} cadastradas
- **Operadores**: ${totalTorneiros} ativos
- **Catálogo de Peças**: ${totalPecas} itens
- **Ordens em Andamento**: ${totalOps} OPs

**O que você deseja que eu faça agora?**
Você pode me pedir em linguagem natural:
1. *"Cadastre o torno CNC Romi Centur 30D"*
2. *"Crie a peça Bucha Flangeada Bronze com preço de R$ 55 e tempo de 6 min"*
3. *"Cadastre o torneiro Carlos Eduardo no 1º turno"*
4. *"Crie uma OP de 120 peças urgente"*
5. *"Qual é a velocidade de corte recomendada para desbaste em Aço Inox 304 com pastilha de metal duro?"*`;

  return { resposta, acoes, sugestoes };
}

// Vite Middleware para desenvolvimento e produção
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`⚡ FLUID Usinagem Server ativo na porta ${PORT}`);
  });
}

startServer();
