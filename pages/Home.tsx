
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StudySet } from '../types';
import { Clock, ChevronRight, Layers, Trash2, TrendingUp, Zap, Edit3, CheckCircle2, HelpCircle, BookOpen } from 'lucide-react';
import { getAllSets, deleteSet } from '../services/storage';

const Home: React.FC = () => {
  const navigate = useNavigate();
  const [sets, setSets] = useState<StudySet[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSets = async () => {
    try {
      const data = await getAllSets();
      setSets(data.sort((a, b) => b.createdAt - a.createdAt));
    } catch (error) {
      console.error("Setler yüklenirken hata:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSets();
  }, []);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.preventDefault(); e.stopPropagation();
    if (confirm("Bu seti silmek istediğinizden emin misiniz?")) {
      try { await deleteSet(id); fetchSets(); } catch (error) { alert("Set silinirken hata."); }
    }
  };

  const handleEdit = (e: React.MouseEvent, id: string) => {
    e.preventDefault(); e.stopPropagation();
    navigate(`/edit/${id}`);
  };

  if (loading) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      <span className="text-primary font-black text-xs uppercase tracking-widest mt-4">Yükleniyor...</span>
    </div>
  );

  return (
    <div className="pt-32 pb-24 px-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-16">
        <div className="animate-in fade-in slide-in-from-left duration-700">
          <div className="flex items-center gap-2 text-primary font-black uppercase tracking-[0.3em] text-[10px] mb-3">
            <Zap size={14} fill="currentColor" /> Kişisel Kütüphanen
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-white mb-4">Potansiyelini <span className="text-primary">Açığa Çıkar.</span></h1>
          <p className="text-slate-400 max-w-md text-lg leading-relaxed">Modern arayüz ve yapay zeka desteğiyle öğrenme sürecini hızlandır.</p>
        </div>
        
        <div className="flex items-center gap-4 animate-in fade-in slide-in-from-right duration-700">
          <div className="bg-slate-800/50 backdrop-blur rounded-3xl p-5 border border-white/5 flex items-center gap-5 shadow-xl">
            <div className="w-14 h-14 rounded-2xl bg-primary/20 flex items-center justify-center text-primary border border-primary/20">
              <TrendingUp size={28} />
            </div>
            <div>
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Mevcut Setler</div>
              <div className="text-2xl font-black text-white">{sets.length} Birim</div>
            </div>
          </div>
        </div>
      </div>

      {sets.length === 0 ? (
        <div className="glow-card rounded-[2.5rem] p-24 text-center flex flex-col items-center border-dashed border-white/10 bg-slate-800/30">
          <div className="w-24 h-24 bg-primary/10 rounded-3xl flex items-center justify-center text-primary mb-8 border border-primary/20">
            <Layers size={48} />
          </div>
          <h2 className="text-3xl font-bold mb-4 text-white">Henüz bir setin yok.</h2>
          <p className="text-slate-400 mb-10 max-w-sm text-lg">Hemen bir konu belirle ve yapay zekanın senin için kartlar oluşturmasına izin ver.</p>
          <Link to="/create" className="btn-primary px-12 py-4 rounded-2xl font-black uppercase tracking-widest text-sm">
            İlk Setini Oluştur
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {sets.map((set, idx) => {
            const total = set.cards.length || 1;
            const mastered = set.cards.filter(c => c.status === 'mastered').length;
            const learning = set.cards.filter(c => c.status === 'learning').length;
            const masteredPercent = Math.round((mastered / total) * 100);
            const learningPercent = Math.round((learning / total) * 100);

            return (
              <Link key={set.id} to={`/set/${set.id}`} className="glow-card rounded-[2rem] p-8 flex flex-col group animate-in fade-in slide-in-from-bottom duration-500" style={{ animationDelay: `${idx * 100}ms` }}>
                <div className="flex justify-between items-start mb-8">
                  <div className="text-[10px] font-black text-primary px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/20 uppercase tracking-widest">
                    {set.cards.length} KART
                  </div>
                  <div className="flex gap-2">
                    <button onClick={(e) => handleEdit(e, set.id)} className="p-2 text-slate-500 hover:text-primary transition-all"><Edit3 size={18} /></button>
                    <button onClick={(e) => handleDelete(e, set.id)} className="p-2 text-slate-500 hover:text-rose-400 transition-all"><Trash2 size={18} /></button>
                  </div>
                </div>

                <h3 className="text-2xl font-bold text-white group-hover:text-primary transition-colors mb-2 leading-tight">{set.title}</h3>
                <p className="text-slate-400 text-sm line-clamp-1 mb-6">{set.description || 'Hemen çalışmaya başla.'}</p>

                <div className="mt-auto space-y-4">
                  {/* Multi-color Progress Bar */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                       <span className="text-emerald-500">%{masteredPercent}</span>
                       <span className="text-amber-500">%{learningPercent}</span>
                       <span className="text-slate-500">Çalışılmadı</span>
                    </div>
                    <div className="w-full h-2.5 bg-white/5 rounded-full overflow-hidden flex">
                      <div className="h-full bg-emerald-500 transition-all duration-700" style={{width: `${masteredPercent}%`}}></div>
                      <div className="h-full bg-amber-500 transition-all duration-700" style={{width: `${learningPercent}%`}}></div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-white/5">
                    <div className="flex gap-4">
                      <div className="flex items-center gap-1 text-[9px] font-black text-emerald-500 uppercase"><CheckCircle2 size={12}/> {mastered}</div>
                      <div className="flex items-center gap-1 text-[9px] font-black text-amber-500 uppercase"><HelpCircle size={12}/> {learning}</div>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center text-slate-500 group-hover:text-primary transition-all">
                      <ChevronRight size={18} />
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Home;
