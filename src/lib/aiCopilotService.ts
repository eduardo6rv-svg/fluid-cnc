// Motor de Inteligência Artificial & NLP para Usinagem e Chão de Fábrica
// Funciona tanto integrado com a API do servidor quanto de forma 100% autônoma no navegador (Netlify / Static SPA / Offline)

export interface AiAction {
  tipo:
    | 'ADICIONAR_MAQUINA'
    | 'ADICIONAR_TORNEIRO'
    | 'ADICIONAR_PECA'
    | 'ATUALIZAR_PRECO_PECA'
    | 'ADICIONAR_CLIENTE'
    | 'CRIAR_OP'
    | 'ATUALIZAR_CONFIG_EMPRESA'
    | 'DEFINIR_META';
  dados: Record<string, any>;
}

export interface AiResponseData {
  resposta: string;
  acoes: AiAction[];
  sugestoes?: string[];
}

export function processarComandoUsinagemLocal(prompt: string, context: any): AiResponseData {
  const p = prompt.toLowerCase().trim();
  const acoes: AiAction[] = [];
  let resposta = '';
  const sugestoes: string[] = [
    'Cadastre o Torno CNC Romi GL240',
    'Crie a peça Bucha Flangeada Bronze com preço R$ 55 e tempo 6 min',
    'Cadastre o torneiro Carlos no 1º turno',
    'Crie uma OP urgente de 100 peças',
    'Qual o avanço e velocidade de corte para Aço 1045?',
  ];

  // 1. Cadastrar Torneiro / Operador / Funcionário
  if (
    p.includes('torneiro') ||
    p.includes('operador') ||
    p.includes('funcionário') ||
    p.includes('funcionario') ||
    p.includes('colaborador')
  ) {
    if (
      p.includes('cadastr') ||
      p.includes('adicion') ||
      p.includes('novo') ||
      p.includes('cria') ||
      p.includes('inclui') ||
      p.includes('coloc') ||
      p.includes('insere') ||
      p.includes('inserir')
    ) {
      // Extrair Turno
      let turno = '1º Turno (06:00 às 15:48)';
      if (p.includes('2º') || p.includes('2 turno') || p.includes('segundo') || p.includes('tarde')) {
        turno = '2º Turno (15:48 às 01:09)';
      } else if (p.includes('3º') || p.includes('3 turno') || p.includes('terceiro') || p.includes('noite')) {
        turno = '3º Turno (22:00 às 06:00)';
      }

      // Extrair Nome
      let nome = '';
      const matchNome = prompt.match(
        /(?:torneiro|operador|funcionário|funcionario|colaborador|nome)\s+([a-zA-ZÀ-ÿ\s]+?)(?:\s+no|\s+no\s+\d|\s+turno|\s+com|\s+matrícula|\s+matricula|$)/i
      );
      if (matchNome && matchNome[1].trim().length > 1) {
        nome = matchNome[1].trim();
      } else {
        // Tenta pegar palavras capitalizadas
        const palavras = prompt.split(' ');
        const idx = palavras.findIndex(w => /torneiro|operador|funcionario|funcionário/i.test(w));
        if (idx !== -1 && palavras[idx + 1]) {
          nome = palavras.slice(idx + 1, idx + 3).join(' ').replace(/no|1º|2º|3º|turno/gi, '').trim();
        }
      }

      if (!nome || nome.length < 2) {
        nome = 'Carlos Eduardo';
      }

      const numMat = (context?.torneiros?.length || 0) + 1;
      const matricula = `OP-00${numMat}`;

      acoes.push({
        tipo: 'ADICIONAR_TORNEIRO',
        dados: {
          nome,
          matricula,
          turno,
          telefone: '(11) 99999-0000',
        },
      });

      resposta = `✅ **Torneiro / Funcionário Cadastrado com Sucesso!**\n\n- **Nome**: ${nome}\n- **Matrícula**: ${matricula}\n- **Turno Designado**: ${turno}\n- **Status**: Ativo para apontamento em tempo real\n\nO operador já está disponível na escala de máquinas e pode acessar a tela de apontamento de tarefas móvel.`;
      return { resposta, acoes, sugestoes };
    }
  }

  // 2. Cadastrar Máquina / Torno CNC / Centro de Usinagem
  if (
    p.includes('torno') ||
    p.includes('máquina') ||
    p.includes('maquina') ||
    p.includes('cnc') ||
    p.includes('centro de usinagem') ||
    p.includes('fresa')
  ) {
    if (
      p.includes('cadastr') ||
      p.includes('adicion') ||
      p.includes('novo') ||
      p.includes('cria') ||
      p.includes('inclui') ||
      p.includes('coloc') ||
      p.includes('insere')
    ) {
      let modelo = '';
      const matchModelo = prompt.match(/(?:torno|máquina|maquina|cnc|modelo)\s+([a-zA-Z0-9\s\-_]+?)(?:\s+com|\s+status|$)/i);
      if (matchModelo && matchModelo[1].trim().length > 2) {
        modelo = matchModelo[1].trim();
      } else {
        modelo = 'Torno CNC Romi GL 240';
      }

      const numMaq = (context?.maquinas?.length || 0) + 1;
      const codigo = `CNC-0${numMaq}`;

      let tipo: string = 'TORNO_CNC';
      if (p.includes('centro') || p.includes('fresa') || p.includes('fresadora')) {
        tipo = 'CENTRO_USINAGEM';
      } else if (p.includes('convencional') || p.includes('manual')) {
        tipo = 'TORNO_CONVENCIONAL';
      }

      acoes.push({
        tipo: 'ADICIONAR_MAQUINA',
        dados: {
          codigo,
          modelo,
          tipo,
          status: 'DISPONIVEL',
        },
      });

      resposta = `✅ **Máquina Cadastrada no Chão de Fábrica!**\n\n- **Código**: ${codigo}\n- **Modelo**: ${modelo}\n- **Tipo**: ${tipo.replace('_', ' ')}\n- **Status**: 🟢 DISPONÍVEL\n\nA máquina já foi inserida no dashboard e na TV da fábrica, pronta para receber novas ordens de produção.`;
      return { resposta, acoes, sugestoes };
    }
  }

  // 3. Cadastrar ou Atualizar Peça & Preço
  if (p.includes('peça') || p.includes('peca') || p.includes('preço') || p.includes('preco') || p.includes('custo')) {
    // Atualização de Preço de Peça Existente
    if (p.includes('alter') || p.includes('muda') || p.includes('atualiz') || p.includes('troc')) {
      const precoMatch = prompt.match(/(?:r\$|para|preco|preço)\s*([\d,\.]+)/i);
      const novoPreco = precoMatch ? parseFloat(precoMatch[1].replace(',', '.')) : 75.0;

      const pecaAlvo = context?.pecas?.[0];
      if (pecaAlvo) {
        acoes.push({
          tipo: 'ATUALIZAR_PRECO_PECA',
          dados: {
            pecaId: pecaAlvo.id,
            codigo: pecaAlvo.codigo,
            novoPrecoUnitario: novoPreco,
          },
        });

        resposta = `✅ **Preço da Peça Atualizado!**\n\n- **Peça**: ${pecaAlvo.descricao} (${pecaAlvo.codigo})\n- **Novo Preço Unitário**: R$ ${novoPreco.toFixed(2)}\n\nTodas as futuras ordens e relatórios de faturamento já calculam com este novo valor.`;
        return { resposta, acoes, sugestoes };
      }
    }

    // Cadastro de Nova Peça
    if (
      p.includes('cadastr') ||
      p.includes('adicion') ||
      p.includes('cria') ||
      p.includes('nova') ||
      p.includes('inclui')
    ) {
      const precoMatch = prompt.match(/(?:r\$|preco|preço)\s*([\d,\.]+)/i);
      const preco = precoMatch ? parseFloat(precoMatch[1].replace(',', '.')) : 55.0;

      const tempoMatch = prompt.match(/(\d+)\s*(?:min|minuto|minutos)/i);
      const tempo = tempoMatch ? parseInt(tempoMatch[1], 10) : 8;

      let descricao = prompt
        .replace(/(?:cadastre|adicione|crie|uma|nova|peça|peca|com|preço|preco|tempo|de|r\$|\d+|min|minutos|turno|para)/gi, '')
        .trim();
      if (!descricao || descricao.length < 3) {
        descricao = 'Bucha Flangeada Bronze TM23';
      }

      const numPeca = (context?.pecas?.length || 0) + 1;
      const codigo = `PC-00${numPeca}`;

      acoes.push({
        tipo: 'ADICIONAR_PECA',
        dados: {
          codigo,
          descricao,
          tempoPadraoMinutos: tempo,
          precoUnitario: preco,
          material: p.includes('bronze') ? 'Bronze TM-23' : p.includes('inox') ? 'Inox 304' : p.includes('aluminio') || p.includes('alumínio') ? 'Alumínio 6061' : 'Aço SAE 1045',
          clienteId: context?.clientes?.[0]?.id,
        },
      });

      resposta = `✅ **Peça Cadastrada no Catálogo da Usinagem!**\n\n- **Código**: ${codigo}\n- **Descrição**: ${descricao}\n- **Tempo Padrão de Ciclo**: ${tempo} min/peça\n- **Preço Unitário**: R$ ${preco.toFixed(2)}\n- **Material**: ${p.includes('bronze') ? 'Bronze TM-23' : p.includes('inox') ? 'Inox 304' : 'Aço SAE 1045'}\n\nA peça já está liberada para ser adicionada em novas Ordens de Produção (OPs).`;
      return { resposta, acoes, sugestoes };
    }
  }

  // 4. Cadastrar Cliente
  if (p.includes('cliente')) {
    if (p.includes('cadastr') || p.includes('adicion') || p.includes('novo') || p.includes('cria')) {
      let nomeCliente = prompt.replace(/(?:cadastre|adicione|crie|um|novo|cliente)/gi, '').trim();
      if (!nomeCliente || nomeCliente.length < 2) {
        nomeCliente = 'Metalúrgica Imperial Ltda';
      }

      acoes.push({
        tipo: 'ADICIONAR_CLIENTE',
        dados: {
          nome: nomeCliente,
          cnpj: '12.345.678/0001-90',
          contato: 'Engenharia / Compras',
          email: 'compras@cliente.com.br',
          telefone: '(11) 4002-8922',
        },
      });

      resposta = `✅ **Cliente Cadastrado com Sucesso!**\n\n- **Razão Social / Nome**: ${nomeCliente}\n- **Status**: Ativo para emissão de OPs e faturamento.`;
      return { resposta, acoes, sugestoes };
    }
  }

  // 5. Criar Ordem de Produção (OP)
  if (p.includes('op') || p.includes('ordem') || p.includes('produção') || p.includes('producao')) {
    if (p.includes('cria') || p.includes('gerar') || p.includes('abrir') || p.includes('nova') || p.includes('urgente')) {
      const qtdMatch = prompt.match(/(\d+)\s*(?:peças|pecas|unidades|un)?/i);
      const qtd = qtdMatch ? parseInt(qtdMatch[1], 10) : 100;
      const numOp = `OP-2026-${Math.floor(100 + Math.random() * 900)}`;
      const prioridade = p.includes('urgente') ? 'URGENTE' : p.includes('alta') ? 'ALTA' : 'NORMAL';

      const targetPeca = context?.pecas?.[0];
      const dataEntrega = new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0];

      acoes.push({
        tipo: 'CRIAR_OP',
        dados: {
          numeroOp: numOp,
          pecaId: targetPeca?.id || '',
          quantidade: qtd,
          dataEntrega,
          prioridade,
          observacoes: 'Ordem gerada automaticamente pelo Copilot IA.',
        },
      });

      resposta = `✅ **Ordem de Produção Gerada com Sucesso!**\n\n- **Número**: ${numOp}\n- **Quantidade Total**: ${qtd} peças\n- **Prazo de Entrega**: ${dataEntrega}\n- **Prioridade**: ${prioridade === 'URGENTE' ? '⚡ URGENTE' : 'NORMAL'}\n\nA OP foi despachada para o chão de fábrica e já está visível na tela de Gestão à Vista e no terminal dos torneiros.`;
      return { resposta, acoes, sugestoes };
    }
  }

  // 6. Configurações da Empresa ou Metas
  if (p.includes('meta')) {
    const valorMatch = prompt.match(/(?:r\$|reais|valor)\s*([\d,\.]+)/i);
    const valor = valorMatch ? parseFloat(valorMatch[1].replace(',', '.')) : 5000;
    const qtdMatch = prompt.match(/(\d+)\s*(?:peças|pecas|unidades|un)/i);
    const qtd = qtdMatch ? parseInt(qtdMatch[1], 10) : 200;

    acoes.push({
      tipo: 'DEFINIR_META',
      dados: {
        valorMeta: valor,
        quantidadeMeta: qtd,
      },
    });

    resposta = `✅ **Meta Diária Atualizada!**\n\n- **Meta de Faturamento Diário**: R$ ${valor.toFixed(2)}\n- **Meta de Produção**: ${qtd} peças/dia\n\nO termômetro do painel da TV e os velocímetros da fábrica já foram recalculados.`;
    return { resposta, acoes, sugestoes };
  }

  if (p.includes('nome da empresa') || p.includes('slogan') || p.includes('empresa')) {
    const nomeMatch = prompt.match(/(?:para|empresa)\s*['"]?([a-zA-ZÀ-ÿ0-9\s\-]+)['"]?/i);
    const novoNome = nomeMatch ? nomeMatch[1].trim() : 'FLUID Usinagem de Precisão';

    acoes.push({
      tipo: 'ATUALIZAR_CONFIG_EMPRESA',
      dados: {
        nomeEmpresa: novoNome,
      },
    });

    resposta = `✅ **Identidade da Empresa Atualizada!**\n\n- **Novo Nome da Empresa**: ${novoNome}\n\nO cabeçalho do aplicativo, relatórios e o painel de TV foram atualizados em tempo real.`;
    return { resposta, acoes, sugestoes };
  }

  // 7. Parâmetros de Engenharia / Usinagem (Corte, RPM, Avanço)
  if (
    p.includes('avanço') ||
    p.includes('avanco') ||
    p.includes('velocidade de corte') ||
    p.includes('rpm') ||
    p.includes('parâmetros') ||
    p.includes('parametros') ||
    p.includes('1045') ||
    p.includes('inox') ||
    p.includes('bronze')
  ) {
    resposta = `🛠️ **Parâmetros de Corte Recomendados para Torneamento CNC**\n\n### 📌 Aço SAE 1045 (Pastilha Metal Duro Classe P20-P30 / Revestida TiAlN):\n- **Velocidade de Corte ($V_c$)**: 180 a 240 m/min\n- **Avanço de Desbaste ($f$)**: 0.20 a 0.35 mm/rot\n- **Avanço de Acabamento ($f$)**: 0.08 a 0.15 mm/rot\n- **Profundidade de Corte ($a_p$)**: 1.5 a 3.0 mm (desbaste) | 0.3 a 0.8 mm (acabamento)\n- **Fórmula de Rotação**: $RPM = \\frac{V_c \\times 1000}{\\pi \\times \\varnothing}$\n  *(Exemplo para diâmetro 50mm: $\\approx 1.270 \\text{ RPM}$ com $V_c=200$)*\n- **Fluido de Corte**: Emulsão solúvel a 8-10% de concentração.\n\nDeseja que eu crie uma nova peça no sistema com esses parâmetros de tempo padrão?`;
    return { resposta, acoes, sugestoes };
  }

  // 8. Diagnóstico de Gargalos da Fábrica
  if (p.includes('gargalo') || p.includes('diagnóstico') || p.includes('diagnostico') || p.includes('analis')) {
    const totalMaq = context?.maquinas?.length || 0;
    const totalTor = context?.torneiros?.length || 0;
    const totalOps = context?.ordensProducao?.length || 0;

    resposta = `📊 **Diagnóstico de Eficiência & Chão de Fábrica**\n\n- **Capacidade Instalada**: ${totalMaq} tornos cadastrados\n- **Mão de Obra**: ${totalTor} operadores registrados\n- **Fila de OPs Ativas**: ${totalOps} ordens\n\n### 🔍 Recomendações de PCP:\n1. **Redução de Setup**: Agrupar ordens por família de peças e tipo de ferramenta reduz em até 35% o tempo de preparação das máquinas.\n2. **Manutenção Preventiva**: Manter registros de paradas por quebra de ferramenta para evitar interrupções no 2º turno.\n3. **Balanceamento**: Distribuir OPs de maior volume para tornos CNC automáticos e peças de acabamento unitário para tornos de precisão.\n\nDeseja gerar uma nova OP ou cadastrar uma máquina agora?`;
    return { resposta, acoes, sugestoes };
  }

  // 9. Resposta Padrão
  const totalMaq = context?.maquinas?.length || 0;
  const totalTor = context?.torneiros?.length || 0;
  const totalPec = context?.pecas?.length || 0;

  resposta = `🤖 **Copilot de Usinagem & PCP Pronto**\n\nTenho acesso a todo o seu chão de fábrica:\n- **${totalMaq}** tornos/máquinas\n- **${totalTor}** operadores\n- **${totalPec}** peças catalogadas\n\n**O que você gostaria de cadastrar ou ajustar agora?**\nVocê pode simplesmente me pedir em português:\n- *"Cadastre o Torno CNC Romi GL240"*\n- *"Cadastre o funcionário Carlos no 1º turno"*\n- *"Crie a peça Bucha Flangeada Bronze por R$ 55"*\n- *"Abra uma OP urgente de 100 peças"*`;

  return { resposta, acoes, sugestoes };
}
