export type UserRole = 'ADMINISTRADOR' | 'LÍDER' | 'TORNEIRO';

export type TaskStatus = 'PENDENTE' | 'EM_ANDAMENTO' | 'PAUSADA' | 'CONCLUIDA' | 'CANCELADA';

export type MachineStatus = 'PRODUZINDO' | 'PAUSADO' | 'DISPONIVEL' | 'MANUTENCAO';

export type OpPriority = 'BAIXA' | 'MEDIA' | 'ALTA' | 'URGENTE';

export type OpStatus = 'PLANEJADA' | 'EM_PRODUCAO' | 'CONCLUIDA' | 'CANCELADA';

export type PauseReason = 
  | 'Quebra de máquina'
  | 'Falta de material'
  | 'Falta de ferramenta'
  | 'Setup'
  | 'Ajuste'
  | 'Manutenção'
  | 'Aguardando qualidade'
  | 'Aguardando programação'
  | 'Troca de pastilha/ferramental'
  | 'Almoço / Refeição'
  | 'Outros';

export type ScrapReason =
  | 'Dimensional fora de tolerância'
  | 'Acabamento superficial rugoso'
  | 'Trinca / Falha de material'
  | 'Erro de programação / código G'
  | 'Desgaste / Quebra de ferramenta'
  | 'Erro de fixação / Usinagem excêntrica'
  | 'Setup inicial'
  | 'Outros';

export interface UserProfile {
  id: string;
  user_id: string;
  nome: string;
  email: string;
  perfil: UserRole;
  ativo: boolean;
  created_at: string;
}

export interface Torneiro {
  id: string;
  nome: string;
  user_id?: string;
  matricula: string;
  telefone?: string;
  turno?: string;
  ativo: boolean;
  created_at: string;
}

export interface Maquina {
  id: string;
  nome: string;
  codigo: string;
  tipo: string; // Torno CNC, Torno Convencional, etc.
  ativo: boolean;
  created_at: string;
}

export interface Cliente {
  id: string;
  nome: string;
  cnpj?: string;
  contato?: string;
  ativo: boolean;
  created_at: string;
}

export interface Peca {
  id: string;
  codigo: string;
  nome: string;
  descricao: string;
  valor_por_peca: number;
  tempo_padrao_minutos: number;
  ativo: boolean;
  created_at: string;
}

export interface OrdemProducao {
  id: string;
  numero_op: string;
  cliente_id: string;
  peca_id: string;
  quantidade_planejada: number;
  valor_por_peca: number;
  tempo_padrao_minutos: number;
  prioridade: OpPriority;
  prazo: string;
  status: OpStatus;
  observacoes?: string;
  created_at: string;
  // Joins
  cliente_nome?: string;
  peca_nome?: string;
  peca_codigo?: string;
}

export interface Tarefa {
  id: string;
  ordem_producao_id: string;
  torneiro_id: string;
  maquina_id: string;
  quantidade_planejada: number;
  quantidade_produzida: number;
  quantidade_refugada: number;
  valor_por_peca: number;
  tempo_padrao_minutos: number;
  status: TaskStatus;
  hora_inicio: string | null; // ISO string
  hora_fim: string | null; // ISO string
  tempo_total_minutos: number;
  tempo_parado_minutos: number;
  tempo_produtivo_minutos: number;
  valor_produzido: number;
  valor_previsto: number;
  eficiencia: number;
  pecas_por_hora: number;
  valor_por_hora: number;
  observacao: string | null;
  created_at: string;
  updated_at: string;
  // Campos virtuais / joins para exibição rápida
  numero_op?: string;
  peca_nome?: string;
  peca_codigo?: string;
  cliente_nome?: string;
  torneiro_nome?: string;
  maquina_nome?: string;
  maquina_codigo?: string;
}

export interface Parada {
  id: string;
  tarefa_id: string;
  motivo: PauseReason;
  hora_inicio: string; // ISO string
  hora_fim: string | null; // ISO string
  duracao_minutos: number;
  observacao: string | null;
  created_at: string;
}

export interface Refugo {
  id: string;
  tarefa_id: string;
  quantidade: number;
  motivo: ScrapReason | string;
  observacao: string | null;
  created_at: string;
}

export interface Meta {
  id: string;
  data: string; // YYYY-MM-DD
  valor_meta: number;
  quantidade_meta: number;
  created_at: string;
}

export interface Historico {
  id: string;
  usuario_id: string;
  tarefa_id?: string;
  acao: string;
  data_hora: string;
  detalhes: string;
  created_at: string;
  usuario_nome?: string;
}

export interface IndicadoresProducao {
  producaoHojeValor: number;
  metaValor: number;
  atingimentoPercent: number;
  pecasProduzidas: number;
  horasProdutivasMinutos: number;
  horasParadasMinutos: number;
  refugosQuantidade: number;
  eficienciaGeralMedia: number;
  valorPorHoraGeral: number;
}

export interface CompanySettings {
  nomeEmpresa: string;
  slogan: string;
  metaDiariaPadraoValor: number;
  metaDiariaPadraoPecas: number;
  logoTexto: string;
  telefoneContato?: string;
  emailContato?: string;
}

export interface AdminCredentials {
  id: string;
  nome: string;
  email: string;
  senhaHash: string; // Para validação de login
  cargo: string;
  telefone?: string;
}
