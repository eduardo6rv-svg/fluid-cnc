/**
 * Schema SQL Completo para Supabase / PostgreSQL
 * 
 * Sistema: GESTÃO À VISTA - USINAGEM
 * Tabelas: users_profiles, torneiros, maquinas, clientes, pecas, ordens_producao, tarefas, paradas, refugos, metas, historico.
 * Inclui: Chaves Estrangeiras, Índices, Triggers de auditoria e Políticas de Segurança (Row Level Security - RLS).
 */

export const SUPABASE_SQL_SCHEMA = `-- ====================================================================
-- SISTEMA DE GESTÃO À VISTA - USINAGEM
-- SCHEMA DE BANCO DE DADOS POSTGRESQL / SUPABASE COM RLS E ÍNDICES
-- ====================================================================

-- 1. Habilitar extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Tabela: users_profiles (Perfis de Usuários)
CREATE TABLE IF NOT EXISTS users_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    nome VARCHAR(150) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    perfil VARCHAR(20) NOT NULL CHECK (perfil IN ('ADMINISTRADOR', 'LÍDER', 'TORNEIRO')),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Tabela: torneiros (Operadores de Usinagem)
CREATE TABLE IF NOT EXISTS torneiros (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(150) NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    matricula VARCHAR(50) UNIQUE NOT NULL,
    telefone VARCHAR(30),
    turno VARCHAR(30) DEFAULT '1º Turno',
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Tabela: maquinas (Tornos, Centros de Usinagem e Equipamentos)
CREATE TABLE IF NOT EXISTS maquinas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(100) NOT NULL,
    codigo VARCHAR(50) UNIQUE NOT NULL,
    tipo VARCHAR(80) NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Tabela: clientes
CREATE TABLE IF NOT EXISTS clientes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(150) NOT NULL,
    cnpj VARCHAR(30),
    contato VARCHAR(100),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Tabela: pecas (Catálogo de Peças Usinadas)
CREATE TABLE IF NOT EXISTS pecas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    codigo VARCHAR(50) UNIQUE NOT NULL,
    nome VARCHAR(150) NOT NULL,
    descricao TEXT,
    valor_por_peca NUMERIC(12, 2) NOT NULL CHECK (valor_por_peca >= 0),
    tempo_padrao_minutos NUMERIC(8, 2) NOT NULL CHECK (tempo_padrao_minutos >= 0),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Tabela: ordens_producao (OPs)
CREATE TABLE IF NOT EXISTS ordens_producao (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    numero_op VARCHAR(50) UNIQUE NOT NULL,
    cliente_id UUID NOT NULL REFERENCES clientes(id) ON DELETE RESTRICT,
    peca_id UUID NOT NULL REFERENCES pecas(id) ON DELETE RESTRICT,
    quantidade_planejada INTEGER NOT NULL CHECK (quantidade_planejada > 0),
    valor_por_peca NUMERIC(12, 2) NOT NULL CHECK (valor_por_peca >= 0),
    tempo_padrao_minutos NUMERIC(8, 2) NOT NULL CHECK (tempo_padrao_minutos >= 0),
    prioridade VARCHAR(20) NOT NULL DEFAULT 'MEDIA' CHECK (prioridade IN ('BAIXA', 'MEDIA', 'ALTA', 'URGENTE')),
    prazo DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PLANEJADA' CHECK (status IN ('PLANEJADA', 'EM_PRODUCAO', 'CONCLUIDA', 'CANCELADA')),
    observacoes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 8. Tabela: tarefas (Apontamento de Produção)
CREATE TABLE IF NOT EXISTS tarefas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ordem_producao_id UUID NOT NULL REFERENCES ordens_producao(id) ON DELETE CASCADE,
    torneiro_id UUID NOT NULL REFERENCES torneiros(id) ON DELETE RESTRICT,
    maquina_id UUID NOT NULL REFERENCES maquinas(id) ON DELETE RESTRICT,
    quantidade_planejada INTEGER NOT NULL CHECK (quantidade_planejada > 0),
    quantidade_produzida INTEGER NOT NULL DEFAULT 0 CHECK (quantidade_produzida >= 0),
    quantidade_refugada INTEGER NOT NULL DEFAULT 0 CHECK (quantidade_refugada >= 0),
    valor_por_peca NUMERIC(12, 2) NOT NULL CHECK (valor_por_peca >= 0),
    tempo_padrao_minutos NUMERIC(8, 2) NOT NULL CHECK (tempo_padrao_minutos >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE', 'EM_ANDAMENTO', 'PAUSADA', 'CONCLUIDA', 'CANCELADA')),
    hora_inicio TIMESTAMP WITH TIME ZONE,
    hora_fim TIMESTAMP WITH TIME ZONE,
    tempo_total_minutos NUMERIC(10, 2) DEFAULT 0,
    tempo_parado_minutos NUMERIC(10, 2) DEFAULT 0,
    tempo_produtivo_minutos NUMERIC(10, 2) DEFAULT 0,
    valor_produzido NUMERIC(12, 2) DEFAULT 0,
    valor_previsto NUMERIC(12, 2) DEFAULT 0,
    eficiencia NUMERIC(8, 2) DEFAULT 0,
    pecas_por_hora NUMERIC(8, 2) DEFAULT 0,
    valor_por_hora NUMERIC(12, 2) DEFAULT 0,
    observacao TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 9. Tabela: paradas (Interrupções de Usinagem)
CREATE TABLE IF NOT EXISTS paradas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tarefa_id UUID NOT NULL REFERENCES tarefas(id) ON DELETE CASCADE,
    motivo VARCHAR(100) NOT NULL,
    hora_inicio TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
    hora_fim TIMESTAMP WITH TIME ZONE,
    duracao_minutos NUMERIC(10, 2) DEFAULT 0,
    observacao TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 10. Tabela: refugos (Peças descartadas / Não-conformidades)
CREATE TABLE IF NOT EXISTS refugos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tarefa_id UUID NOT NULL REFERENCES tarefas(id) ON DELETE CASCADE,
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    motivo VARCHAR(150) NOT NULL,
    observacao TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 11. Tabela: metas (Metas Diárias / Mensais da Fábrica)
CREATE TABLE IF NOT EXISTS metas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    data DATE NOT NULL UNIQUE,
    valor_meta NUMERIC(14, 2) NOT NULL CHECK (valor_meta >= 0),
    quantidade_meta INTEGER NOT NULL CHECK (quantidade_meta >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 12. Tabela: historico (Trilha de Auditoria do Chão de Fábrica)
CREATE TABLE IF NOT EXISTS historico (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    usuario_id UUID REFERENCES users_profiles(id) ON DELETE SET NULL,
    tarefa_id UUID REFERENCES tarefas(id) ON DELETE CASCADE,
    acao VARCHAR(80) NOT NULL,
    data_hora TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    detalhes TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ====================================================================
-- ÍNDICES DE PERFORMANCE
-- ====================================================================

CREATE INDEX IF NOT EXISTS idx_tarefas_torneiro ON tarefas(torneiro_id);
CREATE INDEX IF NOT EXISTS idx_tarefas_maquina ON tarefas(maquina_id);
CREATE INDEX IF NOT EXISTS idx_tarefas_op ON tarefas(ordem_producao_id);
CREATE INDEX IF NOT EXISTS idx_tarefas_status ON tarefas(status);
CREATE INDEX IF NOT EXISTS idx_tarefas_created_at ON tarefas(created_at);
CREATE INDEX IF NOT EXISTS idx_tarefas_hora_inicio ON tarefas(hora_inicio);

CREATE INDEX IF NOT EXISTS idx_paradas_tarefa ON paradas(tarefa_id);
CREATE INDEX IF NOT EXISTS idx_refugos_tarefa ON refugos(tarefa_id);
CREATE INDEX IF NOT EXISTS idx_historico_tarefa ON historico(tarefa_id);
CREATE INDEX IF NOT EXISTS idx_historico_data_hora ON historico(data_hora);
CREATE INDEX IF NOT EXISTS idx_metas_data ON metas(data);

-- ====================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ====================================================================

-- Habilitar RLS em todas as tabelas
ALTER TABLE users_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE torneiros ENABLE ROW LEVEL SECURITY;
ALTER TABLE maquinas ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE pecas ENABLE ROW LEVEL SECURITY;
ALTER TABLE ordens_producao ENABLE ROW LEVEL SECURITY;
ALTER TABLE tarefas ENABLE ROW LEVEL SECURITY;
ALTER TABLE paradas ENABLE ROW LEVEL SECURITY;
ALTER TABLE refugos ENABLE ROW LEVEL SECURITY;
ALTER TABLE metas ENABLE ROW LEVEL SECURITY;
ALTER TABLE historico ENABLE ROW LEVEL SECURITY;

-- Funções auxiliares para RLS
CREATE OR REPLACE FUNCTION get_current_user_profile()
RETURNS VARCHAR AS $$
    SELECT perfil FROM users_profiles WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_current_torneiro_id()
RETURNS UUID AS $$
    SELECT id FROM torneiros WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER;

-- Políticas para 'tarefas'
-- Administrador e Líder têm visão e edição ampla
CREATE POLICY "Admin_Lider_All_Tarefas" ON tarefas
    FOR ALL
    USING (
        get_current_user_profile() IN ('ADMINISTRADOR', 'LÍDER')
    );

-- Torneiro só enxerga suas próprias tarefas
CREATE POLICY "Torneiro_Select_Proprias_Tarefas" ON tarefas
    FOR SELECT
    USING (
        torneiro_id = get_current_torneiro_id() OR get_current_user_profile() IN ('ADMINISTRADOR', 'LÍDER')
    );

-- Torneiro só pode atualizar o andamento de suas tarefas
CREATE POLICY "Torneiro_Update_Proprias_Tarefas" ON tarefas
    FOR UPDATE
    USING (
        torneiro_id = get_current_torneiro_id()
    )
    WITH CHECK (
        torneiro_id = get_current_torneiro_id()
    );

-- Políticas para 'paradas' e 'refugos'
CREATE POLICY "Permissao_Paradas" ON paradas
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM tarefas t
            WHERE t.id = paradas.tarefa_id
            AND (t.torneiro_id = get_current_torneiro_id() OR get_current_user_profile() IN ('ADMINISTRADOR', 'LÍDER'))
        )
    );

CREATE POLICY "Permissao_Refugos" ON refugos
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM tarefas t
            WHERE t.id = refugos.tarefa_id
            AND (t.torneiro_id = get_current_torneiro_id() OR get_current_user_profile() IN ('ADMINISTRADOR', 'LÍDER'))
        )
    );

-- Políticas de Leitura Pública para Cadastros de Apoio
CREATE POLICY "Leitura_Maquinas" ON maquinas FOR SELECT USING (true);
CREATE POLICY "Leitura_Pecas" ON pecas FOR SELECT USING (true);
CREATE POLICY "Leitura_Torneiros" ON torneiros FOR SELECT USING (true);
CREATE POLICY "Leitura_Metas" ON metas FOR SELECT USING (true);
CREATE POLICY "Leitura_Clientes" ON clientes FOR SELECT USING (true);
CREATE POLICY "Leitura_Ordens" ON ordens_producao FOR SELECT USING (true);
CREATE POLICY "Leitura_Historico" ON historico FOR SELECT USING (true);

-- Modificações restritas aos Administradores
CREATE POLICY "Admin_Modifica_Cadastros" ON maquinas FOR ALL USING (get_current_user_profile() = 'ADMINISTRADOR');
CREATE POLICY "Admin_Modifica_Pecas" ON pecas FOR ALL USING (get_current_user_profile() = 'ADMINISTRADOR');
CREATE POLICY "Admin_Modifica_Torneiros" ON torneiros FOR ALL USING (get_current_user_profile() = 'ADMINISTRADOR');
CREATE POLICY "Admin_Modifica_Metas" ON metas FOR ALL USING (get_current_user_profile() = 'ADMINISTRADOR');
CREATE POLICY "Admin_Modifica_Clientes" ON clientes FOR ALL USING (get_current_user_profile() = 'ADMINISTRADOR');
CREATE POLICY "Admin_Lider_Modifica_Ordens" ON ordens_producao FOR ALL USING (get_current_user_profile() IN ('ADMINISTRADOR', 'LÍDER'));

-- Inserção de Histórico liberada para qualquer usuário autenticado
CREATE POLICY "Insert_Historico" ON historico FOR INSERT WITH CHECK (true);

-- ====================================================================
-- GATILHOS E FUNÇÕES DE CÁLCULO NO SERVIDOR
-- ====================================================================

-- Função para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_tarefas_updated_at ON tarefas;
CREATE TRIGGER trigger_tarefas_updated_at
    BEFORE UPDATE ON tarefas
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- ====================================================================
-- DADOS INICIAIS DE DEMONSTRAÇÃO (SEED)
-- ====================================================================

-- Clientes
INSERT INTO clientes (id, nome, cnpj, contato, ativo)
VALUES 
  ('11111111-1111-1111-1111-111111111101', 'Indústria Mecânica Brasil S/A', '12.345.678/0001-90', 'Eng. Roberto (11) 98765-4321', true),
  ('11111111-1111-1111-1111-111111111102', 'Metalúrgica Aliança Ltda', '98.765.432/0001-10', 'Carlos Compras (19) 99123-8877', true),
  ('11111111-1111-1111-1111-111111111103', 'Auto Peças Votorantim', '45.678.901/0001-22', 'Mariana PCP (15) 98111-2233', true)
ON CONFLICT (id) DO NOTHING;

-- Peças (Incluindo o exemplo de teste do prompt: Eixo 32 mm, R$ 18,00, 2.4 min)
INSERT INTO pecas (id, codigo, nome, descricao, valor_por_peca, tempo_padrao_minutos, ativo)
VALUES
  ('22222222-2222-2222-2222-222222222201', 'EX-32MM', 'Eixo 32 mm', 'Eixo usinado em aço SAE 1045 com canal de chaveta e retífica', 18.00, 2.40, true),
  ('22222222-2222-2222-2222-222222222202', 'FL-80MM', 'Flange Guia 80 mm', 'Flange com 4 furos roscados M8 e rebaixo para vedação', 34.50, 4.50, true),
  ('22222222-2222-2222-2222-222222222203', 'BU-25MM', 'Bucha Bronze TM23', 'Bucha autolubrificante com ranhuras espirais internas', 26.00, 3.20, true),
  ('22222222-2222-2222-2222-222222222204', 'PF-M16', 'Pino Roscado Especial M16', 'Pino usinado sextavado em aço inox 316L', 14.20, 1.80, true)
ON CONFLICT (codigo) DO NOTHING;

-- Máquinas (Torno 01, Torno 02, Torno 03...)
INSERT INTO maquinas (id, nome, codigo, tipo, ativo)
VALUES
  ('33333333-3333-3333-3333-333333333301', 'Torno CNC Romi Centur 30D', 'TORNO 01', 'Torno CNC', true),
  ('33333333-3333-3333-3333-333333333302', 'Torno CNC Nardini Logic 175', 'TORNO 02', 'Torno CNC', true),
  ('33333333-3333-3333-3333-333333333303', 'Torno Convencional Clever L-1640', 'TORNO 03', 'Torno Convencional', true),
  ('33333333-3333-3333-3333-333333333304', 'Torno CNC Mazak Quick Turn', 'TORNO 04', 'Torno CNC Alta Produção', true)
ON CONFLICT (codigo) DO NOTHING;

-- Torneiros
INSERT INTO torneiros (id, nome, matricula, telefone, turno, ativo)
VALUES
  ('44444444-4444-4444-4444-444444444401', 'João Silva', 'MAT-101', '(11) 99876-1122', '1º Turno (06:00 - 15:48)', true),
  ('44444444-4444-4444-4444-444444444402', 'Carlos Eduardo', 'MAT-102', '(11) 98765-3344', '1º Turno (06:00 - 15:48)', true),
  ('44444444-4444-4444-4444-444444444403', 'Marcos Vinicius', 'MAT-103', '(11) 97654-5566', '2º Turno (15:48 - 01:09)', true),
  ('44444444-4444-4444-4444-444444444404', 'Lucas Ferreira', 'MAT-104', '(11) 96543-7788', '1º Turno (06:00 - 15:48)', true)
ON CONFLICT (matricula) DO NOTHING;

-- Ordens de Produção (OP 1254 do teste, OP 1255, OP 1256)
INSERT INTO ordens_producao (id, numero_op, cliente_id, peca_id, quantidade_planejada, valor_por_peca, tempo_padrao_minutos, prioridade, prazo, status, observacoes)
VALUES
  ('55555555-5555-5555-5555-555555555501', '1254', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222201', 50, 18.00, 2.40, 'ALTA', CURRENT_DATE, 'EM_PRODUCAO', 'Lote piloto com tolerância h6 no diâmetro 32mm'),
  ('55555555-5555-5555-5555-555555555502', '1255', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222202', 30, 34.50, 4.50, 'URGENTE', CURRENT_DATE + INTERVAL '1 day', 'EM_PRODUCAO', 'Peças para montagem imediata de redutor'),
  ('55555555-5555-5555-5555-555555555503', '1256', '11111111-1111-1111-1111-111111111103', '22222222-2222-2222-2222-222222222203', 100, 26.00, 3.20, 'MEDIA', CURRENT_DATE + INTERVAL '3 days', 'PLANEJADA', 'Bucha para entrega semanal programada')
ON CONFLICT (numero_op) DO NOTHING;

-- Metas
INSERT INTO metas (id, data, valor_meta, quantidade_meta)
VALUES
  ('66666666-6666-6666-6666-666666666601', CURRENT_DATE, 3500.00, 160)
ON CONFLICT (data) DO NOTHING;
`;
