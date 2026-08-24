import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { LoginModal } from './components/LoginModal';
import { TorneiroView } from './components/TorneiroView';
import { GestaoAVistaDashboard } from './components/GestaoAVistaDashboard';
import { TVModeView } from './components/TVModeView';
import { AdminCadastros } from './components/AdminCadastros';
import { RelatoriosView } from './components/RelatoriosView';

const MainContent: React.FC = () => {
  const { currentUser } = useApp();
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [isTvMode, setIsTvMode] = useState<boolean>(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);

  // Se o modo TV estiver aberto em tela cheia / overlay
  if (isTvMode || currentTab === 'tv') {
    return (
      <TVModeView
        onClose={() => {
          setIsTvMode(false);
          setCurrentTab('dashboard');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        openLoginModal={() => setIsLoginModalOpen(true)}
        onOpenTvMode={() => setIsTvMode(true)}
      />

      <main className="flex-1">
        {currentTab === 'dashboard' && (
          <GestaoAVistaDashboard onOpenTvMode={() => setIsTvMode(true)} />
        )}

        {currentTab === 'torneiro' && <TorneiroView />}

        {(currentTab === 'cadastros' || currentTab === 'gestao') && (
          <AdminCadastros />
        )}

        {currentTab === 'relatorios' && <RelatoriosView />}
      </main>

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={(tab) => {
          setCurrentTab(tab);
          setIsLoginModalOpen(false);
        }}
      />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainContent />
    </AppProvider>
  );
}
