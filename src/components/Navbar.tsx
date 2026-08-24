import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Wrench,
  Tv,
  LogOut,
  Database,
  CheckCircle2,
  AlertTriangle,
  User,
  Shield,
  Layers,
  Sparkles,
} from 'lucide-react';
import { UserRole } from '../types/database';

interface NavbarProps {
  currentTab?: string;
  setCurrentTab?: (tab: string) => void;
  openLoginModal?: () => void;
  onOpenTvMode?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab = 'dashboard',
  setCurrentTab = (_tab: string) => {},
  openLoginModal = () => {},
  onOpenTvMode,
}) => {
  const {
    currentUser,
    currentTorneiro,
    torneiros,
    loginRapido,
    logout,
    isSupabaseConnected,
    resetarParaDadosDemonstracao,
    companySettings,
    adminCredentials,
  } = useApp();

  const [showRoleDropdown, setShowRoleDropdown] = useState(false);

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'ADMINISTRADOR':
        return {
          bg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
          label: 'ADMINISTRADOR',
          icon: Shield,
        };
      case 'LÍDER':
        return {
          bg: 'bg-blue-100 text-blue-800 border-blue-300',
          label: 'LÍDER DE USINAGEM',
          icon: Layers,
        };
      case 'TORNEIRO':
        return {
          bg: 'bg-amber-100 text-amber-900 border-amber-300',
          label: 'TORNEIRO OPERADOR',
          icon: Wrench,
        };
      default:
        return {
          bg: 'bg-slate-100 text-slate-800 border-slate-300',
          label: 'USUÁRIO',
          icon: User,
        };
    }
  };

  const badge = currentUser ? getRoleBadge(currentUser.perfil) : null;

  return (
    <header className="bg-slate-900 text-slate-100 border-b border-slate-800 sticky top-0 z-40 shadow-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Logo & Nome da Aplicação */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setCurrentTab('dashboard')}>
            <div className="w-10 h-10 rounded-lg bg-emerald-500 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-emerald-500/20">
              <Wrench className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold tracking-tight text-white text-base sm:text-lg uppercase">
                  {companySettings.nomeEmpresa || 'GESTÃO À VISTA'}
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 hidden sm:inline-block">
                  {companySettings.slogan || 'USINAGEM'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium hidden md:block">
                Apontamento em Tempo Real • Chão de Fábrica
              </p>
            </div>
          </div>

          {/* Navegação Rápida Superior */}
          <div className="hidden lg:flex items-center space-x-1">
            <button
              id="btn-nav-dashboard"
              onClick={() => setCurrentTab('dashboard')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                currentTab === 'dashboard'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              Dashboard Geral
            </button>

            <button
              id="btn-nav-tv"
              onClick={() => (onOpenTvMode ? onOpenTvMode() : setCurrentTab('tv'))}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors flex items-center gap-1.5 ${
                currentTab === 'tv'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Tv className="w-3.5 h-3.5" />
              Modo TV Fábrica
            </button>

            <button
              id="btn-nav-tarefas-torneiro"
              onClick={() => setCurrentTab('torneiro')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors flex items-center gap-1.5 ${
                currentTab === 'torneiro'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              Minhas Tarefas (Celular)
            </button>

            {(currentUser?.perfil === 'ADMINISTRADOR' || currentUser?.perfil === 'LÍDER') && (
              <button
                id="btn-nav-gestao"
                onClick={() => setCurrentTab('gestao')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                  currentTab === 'gestao' || currentTab === 'cadastros'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                Cadastros & OPs
              </button>
            )}

            {currentUser?.perfil === 'ADMINISTRADOR' && (
              <button
                id="btn-nav-copilot"
                onClick={() => setCurrentTab('gestao')}
                className="px-3 py-1.5 rounded-md text-xs font-black transition-all flex items-center gap-1.5 bg-gradient-to-r from-emerald-600/30 to-teal-600/30 hover:from-emerald-600 hover:to-teal-600 text-emerald-300 hover:text-slate-950 border border-emerald-500/40 hover:border-emerald-400 shadow-sm cursor-pointer"
                title="Abrir Copilot de Inteligência Artificial para Gestão & Usinagem"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 group-hover:text-slate-950" />
                <span>Copilot IA</span>
              </button>
            )}

            <button
              id="btn-nav-relatorios"
              onClick={() => setCurrentTab('relatorios')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                currentTab === 'relatorios'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              Relatórios
            </button>
          </div>

          {/* Status do Supabase & Perfil Ativo */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            
            {/* Indicador Supabase / Local */}
            <div
              title={
                isSupabaseConnected
                  ? 'Conectado ao Supabase PostgreSQL'
                  : 'Operando em Modo Híbrido Resiliente (Local Storage + Pronto p/ Supabase)'
              }
              className={`flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium border ${
                isSupabaseConnected
                  ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">
                {isSupabaseConnected ? 'Supabase Conectado' : 'Banco Ativo'}
              </span>
              {isSupabaseConnected ? (
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              ) : (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              )}
            </div>

            {/* Menu de Perfil & Troca Rápida de Usuário */}
            {currentUser ? (
              <div className="relative">
                <button
                  id="btn-role-switcher"
                  onClick={() => setShowRoleDropdown(!showRoleDropdown)}
                  className="flex items-center gap-2 bg-slate-800 hover:bg-slate-750 px-2.5 py-1.5 rounded-lg border border-slate-700 text-left transition-colors"
                >
                  <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-white uppercase">
                    {currentUser.nome.charAt(0)}
                  </div>
                  <div className="hidden sm:block text-left">
                    <p className="text-xs font-bold text-slate-100 leading-tight">
                      {currentTorneiro ? currentTorneiro.nome : currentUser.nome}
                    </p>
                    <p className="text-[10px] text-slate-400 font-medium leading-tight">
                      {badge?.label}
                    </p>
                  </div>
                  <div className="text-slate-400 text-xs">▼</div>
                </button>

                {/* Dropdown de Troca Rápida de Perfil */}
                {showRoleDropdown && (
                  <div
                    className="absolute right-0 mt-2 w-72 bg-slate-900 rounded-xl shadow-2xl border border-slate-700 py-2 z-50 text-slate-200"
                    onClick={() => setShowRoleDropdown(false)}
                  >
                    <div className="px-4 py-2 border-b border-slate-800">
                      <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                        Trocar Perfil / Simular Usuário
                      </p>
                      <p className="text-xs text-slate-300 font-semibold mt-0.5">
                        {currentUser.nome}
                      </p>
                    </div>

                    <div className="py-1">
                      <button
                        onClick={() => {
                          loginRapido('ADMINISTRADOR');
                          setCurrentTab('dashboard');
                        }}
                        className={`w-full text-left px-4 py-2 text-xs flex items-center justify-between hover:bg-slate-800 ${
                          currentUser.perfil === 'ADMINISTRADOR' ? 'text-emerald-400 font-bold' : 'text-slate-300'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Shield className="w-3.5 h-3.5 text-emerald-400" />
                          Administrador (Acesso Total)
                        </span>
                        {currentUser.perfil === 'ADMINISTRADOR' && '✓'}
                      </button>

                      <button
                        onClick={() => {
                          loginRapido('LÍDER');
                          setCurrentTab('dashboard');
                        }}
                        className={`w-full text-left px-4 py-2 text-xs flex items-center justify-between hover:bg-slate-800 ${
                          currentUser.perfil === 'LÍDER' ? 'text-blue-400 font-bold' : 'text-slate-300'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Layers className="w-3.5 h-3.5 text-blue-400" />
                          Líder de Usinagem
                        </span>
                        {currentUser.perfil === 'LÍDER' && '✓'}
                      </button>

                      <div className="px-4 py-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        Torneiros (Chão de Fábrica):
                      </div>

                      {torneiros.map(tor => (
                        <button
                          key={tor.id}
                          onClick={() => {
                            loginRapido('TORNEIRO', tor.id);
                            setCurrentTab('torneiro');
                          }}
                          className={`w-full text-left px-4 py-1.5 text-xs flex items-center justify-between hover:bg-slate-800 ${
                            currentTorneiro?.id === tor.id ? 'text-amber-400 font-bold' : 'text-slate-300'
                          }`}
                        >
                          <span className="flex items-center gap-2 pl-2">
                            <Wrench className="w-3 h-3 text-amber-400" />
                            {tor.nome} ({tor.matricula})
                          </span>
                          {currentTorneiro?.id === tor.id && '✓'}
                        </button>
                      ))}
                    </div>

                    <div className="border-t border-slate-800 pt-1 mt-1">
                      <button
                        onClick={() => {
                          resetarParaDadosDemonstracao();
                          alert('Dados de demonstração restaurados com sucesso! (Incluindo OP 1254 do teste)');
                        }}
                        className="w-full text-left px-4 py-2 text-xs text-amber-300 hover:bg-slate-800 flex items-center gap-2"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Restaurar Dados de Teste
                      </button>

                      <button
                        onClick={openLoginModal}
                        className="w-full text-left px-4 py-2 text-xs text-slate-300 hover:bg-slate-800 flex items-center gap-2"
                      >
                        <User className="w-3.5 h-3.5" />
                        Tela de Login
                      </button>

                      <button
                        onClick={logout}
                        className="w-full text-left px-4 py-2 text-xs text-red-400 hover:bg-slate-800 flex items-center gap-2"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sair da Conta
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                id="btn-login-header"
                onClick={openLoginModal}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-3.5 py-2 rounded-lg transition-colors"
              >
                ENTRAR
              </button>
            )}
          </div>

        </div>
      </div>

      {/* Barra de Navegação Inferior para Mobile */}
      <div className="lg:hidden flex items-center justify-around bg-slate-950 border-t border-slate-800 py-2 px-1 text-xs">
        <button
          onClick={() => setCurrentTab('torneiro')}
          className={`flex flex-col items-center py-1 px-2 rounded ${
            currentTab === 'torneiro' ? 'text-amber-400 font-bold' : 'text-slate-400'
          }`}
        >
          <Wrench className="w-4 h-4 mb-0.5" />
          <span>Apontamento</span>
        </button>

        <button
          onClick={() => setCurrentTab('dashboard')}
          className={`flex flex-col items-center py-1 px-2 rounded ${
            currentTab === 'dashboard' ? 'text-emerald-400 font-bold' : 'text-slate-400'
          }`}
        >
          <Layers className="w-4 h-4 mb-0.5" />
          <span>Dashboard</span>
        </button>

        <button
          onClick={() => (onOpenTvMode ? onOpenTvMode() : setCurrentTab('tv'))}
          className={`flex flex-col items-center py-1 px-2 rounded ${
            currentTab === 'tv' ? 'text-blue-400 font-bold' : 'text-slate-400'
          }`}
        >
          <Tv className="w-4 h-4 mb-0.5" />
          <span>Modo TV</span>
        </button>

        {(currentUser?.perfil === 'ADMINISTRADOR' || currentUser?.perfil === 'LÍDER') && (
          <button
            onClick={() => setCurrentTab('gestao')}
            className={`flex flex-col items-center py-1 px-2 rounded ${
              currentTab === 'gestao' || currentTab === 'cadastros' ? 'text-purple-400 font-bold' : 'text-slate-400'
            }`}
          >
            <Shield className="w-4 h-4 mb-0.5" />
            <span>Cadastros</span>
          </button>
        )}

        <button
          onClick={() => setCurrentTab('relatorios')}
          className={`flex flex-col items-center py-1 px-2 rounded ${
            currentTab === 'relatorios' ? 'text-indigo-400 font-bold' : 'text-slate-400'
          }`}
        >
          <Database className="w-4 h-4 mb-0.5" />
          <span>Relatórios</span>
        </button>
      </div>
    </header>
  );
};
