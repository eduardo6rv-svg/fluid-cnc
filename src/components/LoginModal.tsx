import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Wrench, Shield, Layers, Lock, Mail, Sparkles, X, KeyRound, Building2 } from 'lucide-react';
import { UserRole } from '../types/database';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (tab: string) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose, onLoginSuccess }) => {
  const { loginComEmail, loginRapido, torneiros, adminCredentials, companySettings } = useApp();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setErro('Informe seu email corporativo ou login.');
      return;
    }
    setLoading(true);
    setErro('');

    const res = await loginComEmail(email, senha);
    setLoading(false);

    if (res.sucesso) {
      onClose();
      const emailLower = email.toLowerCase();
      if (emailLower.includes('torneiro') || torneiros.some(t => t.nome.toLowerCase().includes(emailLower))) {
        onLoginSuccess('torneiro');
      } else {
        onLoginSuccess('dashboard');
      }
    } else {
      setErro(res.erro || 'Falha ao autenticar. Verifique suas credenciais.');
    }
  };

  const handleQuickLogin = (role: UserRole, torneiroId?: string) => {
    loginRapido(role, torneiroId);
    onClose();
    if (role === 'TORNEIRO') {
      onLoginSuccess('torneiro');
    } else {
      onLoginSuccess('dashboard');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden text-slate-100">
        
        {/* Cabeçalho do Modal */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 p-6 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-slate-950 shadow-lg shadow-emerald-500/20 font-black">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight uppercase">
                {companySettings.nomeEmpresa || 'FLUID USINAGEM'}
              </h2>
              <p className="text-xs text-emerald-400 font-semibold">
                Login do Administrador & Operadores
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo com formulário */}
        <div className="p-6 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            {erro && (
              <div className="p-3 bg-red-950/70 border border-red-800 text-red-300 text-xs rounded-lg font-medium">
                {erro}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                Email ou Usuário Administrador
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  id="input-login-email"
                  type="text"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder={adminCredentials.email || 'admin@fluidusinagem.com.br'}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Senha
                </label>
                <span className="text-[10px] text-slate-500">
                  Padrão: <span className="font-mono text-emerald-400">{adminCredentials.senhaHash || 'admin123'}</span>
                </span>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  id="input-login-password"
                  type="password"
                  value={senha}
                  onChange={e => setSenha(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <button
              id="btn-submit-login"
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-sm uppercase py-3 rounded-xl shadow-lg shadow-emerald-600/20 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {loading ? 'Validando...' : 'ENTRAR COMO ADMINISTRADOR'}
            </button>
          </form>

          {/* Divisor com Acesso Rápido */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-slate-900 px-3 text-slate-400 font-bold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                ACESSO RÁPIDO DE 1 CLIQUE
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {/* Opção Administrador */}
            <button
              id="btn-quick-admin"
              type="button"
              onClick={() => handleQuickLogin('ADMINISTRADOR')}
              className="p-3 bg-slate-800/80 hover:bg-slate-750 border border-emerald-500/30 hover:border-emerald-500 rounded-xl text-left transition-all flex items-center justify-between group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white group-hover:text-emerald-300">
                    {adminCredentials.nome || 'Administrador Geral'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Acesso Total: Editar app, cadastros, tornos, OPs e metas
                  </div>
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-400">Acessar →</span>
            </button>

            {/* Opção Torneiro se houver cadastrado */}
            {torneiros.length > 0 && (
              <button
                id="btn-quick-torneiro"
                type="button"
                onClick={() => handleQuickLogin('TORNEIRO', torneiros[0]?.id)}
                className="p-3 bg-slate-800/80 hover:bg-slate-750 border border-amber-500/30 hover:border-amber-500 rounded-xl text-left transition-all flex items-center justify-between group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white group-hover:text-amber-300">
                      TORNEIRO: {torneiros[0]?.nome} ({torneiros[0]?.matricula})
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Apontamento móvel (Chão de Fábrica)
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-amber-400">Acessar →</span>
              </button>
            )}

            {/* Opção Líder */}
            <button
              id="btn-quick-lider"
              type="button"
              onClick={() => handleQuickLogin('LÍDER')}
              className="p-3 bg-slate-800/80 hover:bg-slate-750 border border-blue-500/30 hover:border-blue-500 rounded-xl text-left transition-all flex items-center justify-between group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white group-hover:text-blue-300">
                    LÍDER DE PRODUÇÃO
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Supervisão de máquinas e despacho
                  </div>
                </div>
              </div>
              <span className="text-xs font-bold text-blue-400">Acessar →</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
