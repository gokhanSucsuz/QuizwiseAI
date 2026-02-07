
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { StudySet, SessionLog, StudyMode } from '../types';
import { getAllSets, getAllSessions, exportAllData, importAllData } from '../services/storage';
import { 
  BarChart3, TrendingUp, CheckCircle2, 
  Brain, AlertCircle, 
  Timer, History, Filter, Download, Upload, Loader2,
  LayoutDashboard, ClipboardCheck, Swords
} from 'lucide-react';
import { Link } from 'react-router-dom';

const Statistics: React.FC = () => {
  const [sets, setSets] = useState<StudySet[]>([]);
  const [sessions, setSessions] = useState<SessionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [selectedSetId, setSelectedSetId] = useState<string>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [setsData, sessionsData] = await Promise.all([
        getAllSets(),
        getAllSessions()
      ]);
      setSets(setsData);
      setSessions(sessionsData);
    } catch (e) {
      console.error("Veriler yüklenirken hata:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleExport = async () => {
    setProcessing(true);
    try {
      const data = await exportAllData();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `QuizWise_Yedek_${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      alert("Yedekleme sırasında bir hata oluştu.");
    } finally {
      setProcessing(false);
    }
  };

  const handleImportClick = () => fileInputRef.current?.click();

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProcessing(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        await importAllData(content);
        alert("Veriler başarıyla içe aktarıldı!");
        await fetchData();
      } catch (error) {
        alert("İçe aktarma hatası: Dosya biçimi geçersiz olabilir.");
      } finally {
        setProcessing(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const filteredSessions = useMemo(() => {
    if (selectedSetId === 'all') return sessions;
    return sessions.filter(s => s.setId === selectedSetId);
  }, [sessions, selectedSetId]);

  const stats = useMemo(() => {
    const modeStats: Record<StudyMode, { count: number, totalCorrect: number, totalIncorrect: number, totalDuration: number }> = {
      flashcards: { count: 0, totalCorrect: 0, totalIncorrect: 0, totalDuration: 0 },
      learn: { count: 0, totalCorrect: 0, totalIncorrect: 0, totalDuration: 0 },
      match: { count: 0, totalCorrect: 0, totalIncorrect: 0, totalDuration: 0 },
      test: { count: 0, totalCorrect: 0, totalIncorrect: 0, totalDuration: 0 },
      results: { count: 0, totalCorrect: 0, totalIncorrect: 0, totalDuration: 0 }
    };

    let totalDuration = 0;
    let totalCorrect = 0;
    let totalIncorrect = 0;

    filteredSessions.forEach(session => {
      const m = session.mode;
      if (modeStats[m]) {
        modeStats[m].count++;
        modeStats[m].totalCorrect += session.correctCount;
        modeStats[m].totalIncorrect += session.incorrectCount;
        modeStats[m].totalDuration += session.duration;
      }

      totalDuration += session.duration;
      totalCorrect += session.correctCount;
      totalIncorrect += session.incorrectCount;
    });

    let weakCards: { term: string, wrongCount: number, setName: string, id: string }[] = [];
    const setsToProcess = selectedSetId === 'all' ? sets : sets.filter(s => s.id === selectedSetId);
    
    setsToProcess.forEach(set => {
      set.cards.forEach(card => {
        if ((card.wrongCount || 0) > 0) {
          weakCards.push({ 
            term: card.term, 
            wrongCount: card.wrongCount || 0, 
            setName: set.title,
            id: set.id
          });
        }
      });
    });
    weakCards.sort((a, b) => b.wrongCount - a.wrongCount);

    return { modeStats, totalDuration, totalCorrect, totalIncorrect, weakCards: weakCards.slice(0, 8) };
  }, [filteredSessions, sets, selectedSetId]);

  const formatDuration = (seconds: number) => {
    if (seconds < 60) return `${seconds}sn`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}dk ${secs}sn`;
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="pt-32 pb-24 px-4 md:px-6 max-w-7xl mx-auto">
      <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleImportFile} />

      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-8 mb-12 md:mb-16 animate-in fade-in slide-in-from-top duration-700">
        <div>
          <div className="flex items-center gap-2 text-primary font-black uppercase tracking-[0.3em] text-[10px] mb-3">
            <BarChart3 size={14} fill="currentColor" /> Analitik Panel
          </div>
          <h1 className="text-4xl md:text-5xl font-black text-white leading-tight">İlerlemeni <span className="text-primary">Gör</span></h1>
          <p className="text-slate-400 mt-4 max-w-xl text-sm md:text-base">Hangi konuda daha iyisin, hangisinde eksiksin? Tüm veriler burada.</p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-4 w-full md:w-auto">
          <div className="w-full sm:w-64 relative">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 block flex items-center gap-2">
              <Filter size={12} /> Filtre
            </label>
            <select 
              value={selectedSetId}
              onChange={(e) => setSelectedSetId(e.target.value)}
              className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-primary transition-all appearance-none shadow-xl text-sm"
            >
              <option value="all">Tüm Setler</option>
              {sets.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </div>
          
          <div className="flex gap-2">
            <button 
              onClick={handleExport}
              disabled={processing}
              className="flex-1 sm:flex-none p-4 bg-slate-800 border border-white/10 rounded-xl text-slate-300 hover:text-white hover:border-primary transition-all shadow-xl group"
              title="Dışa Aktar"
            >
              {processing ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} className="group-hover:scale-110 transition-transform" />}
            </button>
            <button 
              onClick={handleImportClick}
              disabled={processing}
              className="flex-1 sm:flex-none p-4 bg-slate-800 border border-white/10 rounded-xl text-slate-300 hover:text-white hover:border-primary transition-all shadow-xl group"
              title="İçe Aktar"
            >
              {processing ? <Loader2 size={20} className="animate-spin" /> : <Upload size={20} className="group-hover:scale-110 transition-transform" />}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 mb-12">
        <div className="glow-card rounded-2xl md:rounded-3xl p-6 md:p-8 flex items-center gap-4 md:gap-6">
          <div className="w-12 h-12 md:w-16 md:h-16 rounded-xl md:rounded-2xl bg-primary/10 flex items-center justify-center text-primary border border-primary/20">
            <History size={28} />
          </div>
          <div>
            <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">OTURUM</div>
            <div className="text-xl md:text-3xl font-black text-white">{filteredSessions.length}</div>
          </div>
        </div>
        <div className="glow-card rounded-2xl md:rounded-3xl p-6 md:p-8 flex items-center gap-4 md:gap-6">
          <div className="w-12 h-12 md:w-16 md:h-16 rounded-xl md:rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 size={28} />
          </div>
          <div>
            <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">DOĞRU</div>
            <div className="text-xl md:text-3xl font-black text-white">{stats.totalCorrect}</div>
          </div>
        </div>
        <div className="glow-card rounded-2xl md:rounded-3xl p-6 md:p-8 flex items-center gap-4 md:gap-6 sm:col-span-2 md:col-span-1">
          <div className="w-12 h-12 md:w-16 md:h-16 rounded-xl md:rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-400 border border-amber-500/20">
            <Timer size={28} />
          </div>
          <div>
            <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">SÜRE</div>
            <div className="text-xl md:text-3xl font-black text-white">{formatDuration(stats.totalDuration)}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8 mb-12">
        <div className="lg:col-span-2 glow-card rounded-[1.5rem] md:rounded-[2.5rem] p-6 md:p-10">
          <h3 className="text-lg md:text-xl font-black text-white mb-8 md:mb-10 flex items-center gap-3">
            <LayoutDashboard className="text-primary" size={24} /> Mod Bazlı Analiz
          </h3>
          
          <div className="space-y-6 md:space-y-8">
            {[
              { id: 'learn', label: 'Öğrenme', icon: Brain, color: 'text-amber-400', bg: 'bg-amber-400/10' },
              { id: 'test', label: 'Test', icon: ClipboardCheck, color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
              { id: 'match', label: 'Eşleştirme', icon: Swords, color: 'text-blue-400', bg: 'bg-blue-400/10' },
            ].map(item => {
              const s = stats.modeStats[item.id as StudyMode];
              const totalAnswers = s.totalCorrect + s.totalIncorrect;
              const accuracy = totalAnswers > 0 ? Math.round((s.totalCorrect / totalAnswers) * 100) : 0;
              
              return (
                <div key={item.id} className="p-4 md:p-6 bg-white/5 rounded-2xl md:rounded-3xl border border-white/5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6">
                    <div className="flex items-center gap-4">
                      <div className={`p-3 rounded-xl ${item.bg} ${item.color}`}><item.icon size={20} /></div>
                      <div>
                        <div className="font-black text-white text-sm md:text-base">{item.label}</div>
                        <div className="text-[9px] md:text-[10px] text-slate-500 uppercase tracking-widest">{s.count} Seans</div>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between md:justify-end gap-8 border-t border-white/5 md:border-none pt-4 md:pt-0">
                      <div className="text-center md:text-right">
                        <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Doğruluk</div>
                        <div className={`text-lg md:text-xl font-black ${accuracy > 70 ? 'text-emerald-400' : 'text-slate-300'}`}>%{accuracy}</div>
                      </div>
                      <div className="text-center md:text-right min-w-[80px]">
                        <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Süre</div>
                        <div className="text-lg md:text-xl font-black text-white">{formatDuration(s.totalDuration)}</div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-1 glow-card rounded-[1.5rem] md:rounded-[2.5rem] p-6 md:p-10">
          <h3 className="text-lg md:text-xl font-black text-white mb-6 md:mb-8 flex items-center gap-3">
            <AlertCircle className="text-rose-400" size={24} /> Kritik Kelimeler
          </h3>
          <p className="text-slate-500 text-[10px] md:text-xs mb-6 md:mb-8 leading-relaxed">Seni en çok zorlayan, tekrar etmen gereken kartlar.</p>
          
          <div className="space-y-3 overflow-y-auto max-h-[300px] md:max-h-[480px] pr-2 custom-scrollbar">
            {stats.weakCards.length === 0 ? (
              <div className="text-center py-12 text-slate-600 italic text-sm">Harika! Henüz zayıf kartın yok.</div>
            ) : (
              stats.weakCards.map((card, i) => (
                <Link key={i} to={`/set/${card.id}`} className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5 hover:border-rose-400/30 transition-all group">
                  <div className="flex-1 min-w-0 mr-4">
                    <div className="font-bold text-white truncate group-hover:text-rose-400 text-sm md:text-base transition-colors">{card.term}</div>
                    <div className="text-[9px] text-slate-500 uppercase tracking-widest truncate">{card.setName}</div>
                  </div>
                  <div className="text-rose-400 font-black text-[10px] px-2.5 py-1 rounded-lg bg-rose-400/10 border border-rose-400/20 whitespace-nowrap">
                    {card.wrongCount} Hata
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="mt-8 md:mt-12">
        <h3 className="text-xl md:text-2xl font-black text-white mb-6 md:mb-8 flex items-center gap-3">
          <History className="text-primary" size={28} /> Son Aktiviteler
        </h3>
        <div className="overflow-hidden glow-card rounded-[1.5rem] md:rounded-[2.5rem]">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="px-6 md:px-8 py-5 md:py-6 text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest">Tarih</th>
                  <th className="px-6 md:px-8 py-5 md:py-6 text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest">Mod</th>
                  <th className="px-6 md:px-8 py-5 md:py-6 text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest text-center">Doğru / Yanlış</th>
                  <th className="px-6 md:px-8 py-5 md:py-6 text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest">Süre</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredSessions.sort((a,b) => b.timestamp - a.timestamp).slice(0, 10).map((session) => (
                  <tr key={session.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-6 md:px-8 py-5 md:py-6">
                      <div className="text-xs md:text-sm font-bold text-white">{new Date(session.timestamp).toLocaleDateString('tr-TR')}</div>
                      <div className="text-[9px] text-slate-500 uppercase">{new Date(session.timestamp).toLocaleTimeString('tr-TR', {hour:'2-digit', minute:'2-digit'})}</div>
                    </td>
                    <td className="px-6 md:px-8 py-5 md:py-6">
                      <span className="text-[8px] md:text-[9px] font-black uppercase px-2.5 py-1 rounded-lg bg-white/5 text-primary border border-white/10">
                        {session.mode === 'flashcards' ? 'Kartlar' : session.mode === 'learn' ? 'Öğren' : session.mode === 'test' ? 'Test' : 'Eşleştir'}
                      </span>
                    </td>
                    <td className="px-6 md:px-8 py-5 md:py-6 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <span className="text-emerald-400 font-black text-xs md:text-sm">{session.correctCount}</span>
                        <span className="text-slate-600 font-bold">/</span>
                        <span className="text-rose-400 font-black text-xs md:text-sm">{session.incorrectCount}</span>
                      </div>
                    </td>
                    <td className="px-6 md:px-8 py-5 md:py-6 text-xs md:text-sm font-bold text-slate-300">
                      {formatDuration(session.duration)}
                    </td>
                  </tr>
                ))}
                {filteredSessions.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-8 py-16 text-center text-slate-600 italic text-sm">Veri kaydı bulunamadı.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Statistics;
