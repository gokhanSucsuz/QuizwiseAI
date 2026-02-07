
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Plus, Terminal, LayoutDashboard, BarChart3, Sun, Moon } from 'lucide-react';
import { ThemeType } from '../App';

interface NavbarProps {
  currentTheme: ThemeType;
  onThemeChange: (theme: ThemeType) => void;
}

const Navbar: React.FC<NavbarProps> = ({ currentTheme, onThemeChange }) => {
  const location = useLocation();

  const toggleTheme = () => {
    onThemeChange(currentTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <nav className="fixed top-6 left-1/2 -translate-x-1/2 w-[95%] max-w-6xl z-50">
      <div className="bg-slate-900/80 backdrop-blur-3xl border border-white/10 rounded-2xl px-6 py-3 flex justify-between items-center shadow-[0_20px_50px_rgba(0,0,0,0.3)]">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="bg-primary p-2 rounded-lg text-white shadow-[0_0_15px_rgba(var(--primary),0.5)] group-hover:scale-110 transition-all">
            <Terminal size={20} strokeWidth={3} />
          </div>
          <span className="text-xl font-black text-white tracking-tighter uppercase">QuizWise</span>
        </Link>

        <div className="flex items-center gap-4">
          <div className="hidden lg:flex items-center gap-2 bg-white/5 rounded-xl p-1">
            <Link to="/" className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all ${location.pathname === '/' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>
              <LayoutDashboard size={14} className={location.pathname === '/' ? 'text-primary' : ''} /> Kütüphane
            </Link>
            <Link to="/stats" className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all ${location.pathname === '/stats' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}>
              <BarChart3 size={14} className={location.pathname === '/stats' ? 'text-primary' : ''} /> İstatistikler
            </Link>
          </div>
          
          <div className="h-6 w-[1px] bg-white/10 mx-1"></div>

          <button 
            onClick={toggleTheme}
            className="p-2.5 rounded-xl transition-all text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center"
            title={currentTheme === 'dark' ? 'Aydınlık Mod' : 'Karanlık Mod'}
          >
            {currentTheme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>

          <Link
            to="/create"
            className="bg-primary text-white px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_20px_rgba(var(--primary),0.4)] flex items-center gap-2"
          >
            <Plus size={18} strokeWidth={3} /> <span className="hidden sm:inline">Yeni Set</span>
          </Link>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
