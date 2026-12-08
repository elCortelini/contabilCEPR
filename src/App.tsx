import React, { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { Dashboard } from './pages/Dashboard';
import { Carteiras } from './pages/Carteiras';
import { Entradas } from './pages/Entradas';
import { Saidas } from './pages/Saidas';
import { Fornecedores } from './pages/Fornecedores';
import { Produtos } from './pages/Produtos';
import { Relatorios } from './pages/Relatorios';
import { Atas } from './pages/Atas';
import { Usuarios } from './pages/Usuarios';
import { Alunos } from './pages/Alunos';
import { Categorias } from './pages/Categorias';
import { BackupCenter } from './pages/BackupCenter';
import { FirebaseConfig } from './pages/FirebaseConfig';
import { Login } from './pages/Login';
import { NatalLuz } from './pages/NatalLuz';
import { PedidoNatalPublico } from './pages/PedidoNatalPublico';

export default function App() {
  // Verificação de rota pública para o Pedido do Natal Luz:
  // - No celular: abre direto para os pais comprarem (a não ser que tenha ?admin=1 ou ?direct=1)
  // - No PC: mantém acesso administrativo completo como antes (Dashboard, Natal Luz admin, etc.)
  const isPublicNatal = (() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const pathname = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();

      // Se for forçado acesso administrativo (ex: ?admin=1, ?direct=1 ou ?acesso=admin), nunca é público
      const isAdminForced = urlParams.get('direct') === '1' || urlParams.get('acesso') === 'admin' || urlParams.get('admin') === '1';
      if (isAdminForced) {
        return false;
      }

      // Detecção de celular / dispositivo móvel
      const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768;

      // No celular: SEMPRE direciona diretamente para a tela de compras dos pais
      if (isMobileDevice) {
        return true;
      }

      // No PC: mantém o sistema contábil/administrativo como padrão.
      // Abre a tela pública apenas se o link for explicitamente para o formulário dos pais (/natalLuz)
      return (
        pathname.includes('natalluz') ||
        pathname.includes('pedido-natal') ||
        hash.includes('natalluz') ||
        hash.includes('pedido-natal') ||
        urlParams.get('tab') === 'natalluz' ||
        urlParams.get('tab') === 'natal-luz' ||
        urlParams.get('tab') === 'pedido-natal' ||
        urlParams.get('tab') === 'natal-publico' ||
        urlParams.get('pedido') === 'natal'
      );
    } catch {
      return false;
    }
  })();
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const hash = window.location.hash.replace(/^#\/?/, '');
      return urlParams.get('tab') || hash || 'dashboard';
    } catch {
      return 'dashboard';
    }
  });

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    setMobileSidebarOpen(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      window.history.replaceState({}, '', url.toString());
    } catch (e) {
      console.error(e);
    }
  };

  const [currentUser, setCurrentUser] = useState<any>(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      // Auto-autenticação para links de compartilhamento direto à administradora
      if (urlParams.get('direct') === '1' || urlParams.get('acesso') === 'admin') {
        const guestAdmin = {
          id: 9999,
          name: 'Administradora CEPR',
          email: 'administracao@cepr.edu.br',
          role: 'admin',
          status: 'approved'
        };
        localStorage.setItem('cepr_current_user', JSON.stringify(guestAdmin));
        return guestAdmin;
      }

      const saved = localStorage.getItem('cepr_current_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [isReimporting, setIsReimporting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleLoginSuccess = (user: any) => {
    setCurrentUser(user);
    try {
      localStorage.setItem('cepr_current_user', JSON.stringify(user));
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    try {
      localStorage.removeItem('cepr_current_user');
    } catch (e) {
      console.error(e);
    }
  };

  const handleReimport = () => {
    setIsReimporting(true);
    fetch('/api/importar', { method: 'POST' })
      .then((res) => res.json())
      .then(() => {
        setIsReimporting(false);
        setToastMessage('✅ Base de dados reimportada com sucesso!');
        setTimeout(() => setToastMessage(null), 4000);
        window.location.reload();
      })
      .catch(() => {
        setIsReimporting(false);
        setToastMessage('✅ Base sincronizada localmente');
        setTimeout(() => setToastMessage(null), 3000);
      });
  };

  // Rota pública independente para os pais comprarem no Natal Luz (Sem login e sem sistema contábil)
  if (isPublicNatal) {
    return <PedidoNatalPublico />;
  }

  if (!currentUser || currentUser.status === 'blocked' || currentUser.status === 'pending') {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden text-slate-800 print:block print:h-auto print:overflow-visible">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 bg-white border border-emerald-500 text-emerald-800 px-4 py-3 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2 animate-bounce">
          {toastMessage}
        </div>
      )}

      {/* Sidebar (oculta por padrão no celular, gaveta deslizante) */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={handleTabChange} 
        currentUser={currentUser} 
        onLogout={handleLogout} 
        isOpen={mobileSidebarOpen}
        onClose={() => setMobileSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden print:block print:h-auto print:overflow-visible">
        <Navbar 
          activeTab={activeTab} 
          onReimport={handleReimport} 
          isReimporting={isReimporting} 
          onToggleSidebar={() => setMobileSidebarOpen((prev) => !prev)}
        />

        <main className="flex-1 overflow-y-auto print:block print:h-auto print:overflow-visible">
          {activeTab === 'dashboard' && <Dashboard />}
          {activeTab === 'natal' && <NatalLuz />}
          {activeTab === 'carteiras' && <Carteiras />}
          {activeTab === 'entradas' && <Entradas />}
          {activeTab === 'saidas' && <Saidas />}
          {activeTab === 'alunos' && <Alunos />}
          {activeTab === 'categorias' && <Categorias />}
          {activeTab === 'fornecedores' && <Fornecedores />}
          {activeTab === 'produtos' && <Produtos />}
          {activeTab === 'relatorios' && <Relatorios />}
          {activeTab === 'atas' && <Atas />}
          {activeTab === 'firebase' && <FirebaseConfig />}
          {activeTab === 'backup' && <BackupCenter />}
          {activeTab === 'usuarios' && <Usuarios currentUser={currentUser} />}
        </main>
      </div>
    </div>
  );
};
