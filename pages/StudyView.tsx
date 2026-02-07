
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  ChevronLeft, ChevronRight, Layout, Brain, Swords, 
  ClipboardCheck, ArrowLeft, Loader2, Timer, Trophy,
  Target, Download, RefreshCw, Play, CheckCircle2, XCircle,
  Zap, ArrowRight, Edit3, HelpCircle, BookOpen, Star, AlertCircle,
  RotateCcw, Trash2
} from 'lucide-react';
import { StudySet, StudyMode, SessionLog, Flashcard } from '../types';
import FlashcardItem from '../components/FlashcardItem';
import { getSetById, saveSet, saveSession } from '../services/storage';

interface FeedbackState {
  status: 'correct' | 'incorrect' | null;
  selectedId: string | null;
}

interface MatchCard {
  id: string;
  text: string;
  type: 'term' | 'def';
  status: 'idle' | 'selected' | 'correct' | 'incorrect';
}

interface TestQuestion {
  cardId: string;
  question: string;
  correctAnswer: string;
  options: string[];
  userAnswer?: string;
  isCorrect?: boolean;
}

type LearnSubFilter = 'all' | 'new' | 'learning' | 'mastered';

const StudyView: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [set, setSet] = useState<StudySet | null>(null);
  const [mode, setMode] = useState<StudyMode>('flashcards');
  const [loading, setLoading] = useState(true);
  
  // Ortak State
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionResults, setSessionResults] = useState<{correct: string[], incorrect: string[]}>({correct: [], incorrect: []});
  const [feedback, setFeedback] = useState<FeedbackState>({ status: null, selectedId: null });
  const modeStartTimeRef = useRef<number>(Date.now());

  // Learn Mode State
  const [learnFilter, setLearnFilter] = useState<LearnSubFilter>('all');
  const [isLearnStarted, setIsLearnStarted] = useState(false);
  const [activeSessionCards, setActiveSessionCards] = useState<Flashcard[]>([]);
  
  // Test Mode State
  const [testQuestions, setTestQuestions] = useState<TestQuestion[]>([]);
  
  // Match Mode State
  const [isMatchActive, setIsMatchActive] = useState(false);
  const [shuffledMatchCards, setShuffledMatchCards] = useState<MatchCard[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<MatchCard | null>(null);
  const [isProcessingMatch, setIsProcessingMatch] = useState(false);
  const [matchTimer, setMatchTimer] = useState(0);

  useEffect(() => {
    fetchSet();
  }, [id]);

  const fetchSet = async () => {
    if (!id) return;
    try {
      const found = await getSetById(id);
      if (found) setSet(found);
      else navigate('/');
    } catch (error) { navigate('/'); }
    finally { setLoading(false); }
  };

  const resetSetProgress = async () => {
    if (!set) return;
    if (!confirm("Tüm kartların ilerlemesini (Biliyorum/Bilmiyorum durumlarını) sıfırlamak istediğinize emin misiniz?")) return;
    
    const resetCards = set.cards.map(c => ({
      ...c,
      status: 'new' as const,
      wrongCount: 0,
      lastStudiedAt: undefined
    }));
    
    const updatedSet = { ...set, cards: resetCards, bestTestScore: undefined, bestMatchTime: undefined };
    setSet(updatedSet);
    await saveSet(updatedSet);
    alert("İlerleme başarıyla sıfırlandı.");
  };

  const currentCard = useMemo(() => {
    if (mode === 'flashcards' && set) return set.cards[currentIndex];
    if (mode === 'learn' && isLearnStarted) return activeSessionCards[currentIndex];
    return null;
  }, [mode, set, currentIndex, isLearnStarted, activeSessionCards]);

  const updateCardProgress = async (cardId: string, isCorrect: boolean) => {
    if (!set) return;
    const updatedCards: Flashcard[] = set.cards.map(c => {
      if (c.id === cardId) {
        const wrongCount = (c.wrongCount || 0) + (isCorrect ? 0 : 1);
        const status: 'learning' | 'mastered' = isCorrect ? 'mastered' : 'learning';
        return { ...c, status, wrongCount, lastStudiedAt: Date.now() };
      }
      return c;
    });
    const updatedSet = { ...set, cards: updatedCards };
    setSet(updatedSet);
    await saveSet(updatedSet);
  };

  // --- LEARN MODE LOGIC ---
  const startLearnMode = (filter: LearnSubFilter) => {
    if (!set) return;
    const cardsToStudy = set.cards.filter(c => {
      if (filter === 'all') return true;
      if (filter === 'new') return !c.status || c.status === 'new';
      if (filter === 'learning') return c.status === 'learning';
      if (filter === 'mastered') return c.status === 'mastered';
      return true;
    });
    if (cardsToStudy.length === 0) return alert("Bu kategoride kart bulunamadı.");
    setActiveSessionCards(cardsToStudy);
    setLearnFilter(filter);
    setIsLearnStarted(true);
    setCurrentIndex(0);
    setSessionResults({correct: [], incorrect: []});
    modeStartTimeRef.current = Date.now();
    setMode('learn');
    // Fix: reset match timer when starting other study modes
    setMatchTimer(0);
    setIsMatchActive(false);
  };

  const restartLearnSession = () => {
    if (!confirm("Mevcut çalışmayı en baştan başlatmak istiyor musunuz?")) return;
    setCurrentIndex(0);
    setSessionResults({correct: [], incorrect: []});
    setFeedback({ status: null, selectedId: null });
    modeStartTimeRef.current = Date.now();
  };

  const handleLearnAnswer = async (cardId: string, isCorrect: boolean) => {
    if (feedback.status !== null) return;
    setFeedback({ status: isCorrect ? 'correct' : 'incorrect', selectedId: cardId });
    const newResults = {
      correct: isCorrect ? [...sessionResults.correct, cardId] : sessionResults.correct,
      incorrect: !isCorrect ? [...sessionResults.incorrect, cardId] : sessionResults.incorrect
    };
    setTimeout(async () => {
      await updateCardProgress(cardId, isCorrect);
      setSessionResults(newResults);
      setFeedback({ status: null, selectedId: null });
      if (currentIndex < activeSessionCards.length - 1) setCurrentIndex(prev => prev + 1);
      else {
        await finalizeSession('learn', newResults);
        setMode('results');
      }
    }, 600);
  };

  // --- TEST MODE LOGIC ---
  const startTestMode = () => {
    if (!set || set.cards.length < 4) return alert("Test modu için en az 4 kart gereklidir.");
    const questions: TestQuestion[] = set.cards.map(card => {
      const others = set.cards.filter(c => c.id !== card.id);
      const decoys = others.sort(() => 0.5 - Math.random()).slice(0, 3).map(c => c.explanation);
      const options = [card.explanation, ...decoys].sort(() => 0.5 - Math.random());
      return { cardId: card.id, question: card.term, correctAnswer: card.explanation, options };
    }).sort(() => 0.5 - Math.random());
    setTestQuestions(questions);
    setCurrentIndex(0);
    setSessionResults({correct: [], incorrect: []});
    setMode('test');
    modeStartTimeRef.current = Date.now();
    // Fix: reset match timer when starting other study modes
    setMatchTimer(0);
    setIsMatchActive(false);
  };

  const handleTestAnswer = async (answer: string) => {
    if (feedback.status !== null) return;
    const isCorrect = answer === testQuestions[currentIndex].correctAnswer;
    setFeedback({ status: isCorrect ? 'correct' : 'incorrect', selectedId: answer });
    const cardId = testQuestions[currentIndex].cardId;
    const newResults = {
      correct: isCorrect ? [...sessionResults.correct, cardId] : sessionResults.correct,
      incorrect: !isCorrect ? [...sessionResults.incorrect, cardId] : sessionResults.incorrect
    };
    setTimeout(async () => {
      await updateCardProgress(cardId, isCorrect);
      setSessionResults(newResults);
      setFeedback({ status: null, selectedId: null });
      if (currentIndex < testQuestions.length - 1) setCurrentIndex(prev => prev + 1);
      else {
        const score = Math.round((newResults.correct.length / testQuestions.length) * 100);
        if (set && (!set.bestTestScore || score > set.bestTestScore)) {
            await saveSet({...set, bestTestScore: score});
        }
        await finalizeSession('test', newResults);
        setMode('results');
      }
    }, 600);
  };

  // --- MATCH MODE LOGIC ---
  const startMatchMode = () => {
    if (!set || set.cards.length < 3) return alert("Eşleştirme için en az 3 kart gereklidir.");
    const pool = set.cards.sort(() => 0.5 - Math.random()).slice(0, 6);
    const poolWithUniqueIds = pool.map(c => ({...c})); // deep copy
    const terms: MatchCard[] = poolWithUniqueIds.map(c => ({ id: c.id, text: c.term, type: 'term', status: 'idle' }));
    const defs: MatchCard[] = poolWithUniqueIds.map(c => ({ id: c.id, text: c.explanation, type: 'def', status: 'idle' }));
    setShuffledMatchCards([...terms, ...defs].sort(() => 0.5 - Math.random()));
    setMatchTimer(0);
    setIsMatchActive(true);
    setSessionResults({correct: [], incorrect: []});
    setMode('match');
    modeStartTimeRef.current = Date.now();
  };

  useEffect(() => {
    let interval: any;
    if (isMatchActive && mode === 'match') interval = setInterval(() => setMatchTimer(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, [isMatchActive, mode]);

  const handleMatchClick = async (card: MatchCard) => {
    if (isProcessingMatch || card.status === 'correct' || (selectedMatch && selectedMatch.id === card.id && selectedMatch.type === card.type)) return;
    if (!selectedMatch) {
      setSelectedMatch(card);
      setShuffledMatchCards(prev => prev.map(c => (c.id === card.id && c.type === card.type) ? { ...c, status: 'selected' } : (c.status === 'incorrect' ? { ...c, status: 'idle' } : c)));
      return;
    }
    setIsProcessingMatch(true);
    const isCorrect = selectedMatch.id === card.id && selectedMatch.type !== card.type;
    if (isCorrect) {
      setShuffledMatchCards(prev => prev.map(c => (c.id === card.id) ? { ...c, status: 'correct' } : c));
      setSessionResults(prev => ({ ...prev, correct: [...prev.correct, card.id] }));
      await new Promise(r => setTimeout(r, 400));
      setShuffledMatchCards(prev => {
        const remaining = prev.filter(c => c.id !== card.id);
        if (remaining.length === 0) { 
            setIsMatchActive(false); 
            if (set && (!set.bestMatchTime || matchTimer < set.bestMatchTime)) {
                saveSet({...set, bestMatchTime: matchTimer});
            }
            setMode('results'); 
        }
        return remaining;
      });
    } else {
      setShuffledMatchCards(prev => prev.map(c => (c.id === card.id && c.type === card.type) || (c.id === selectedMatch.id && c.type === selectedMatch.type) ? { ...c, status: 'incorrect' } : c));
      await new Promise(r => setTimeout(r, 400));
      setShuffledMatchCards(prev => prev.map(c => c.status === 'incorrect' ? { ...c, status: 'idle' } : c));
    }
    setSelectedMatch(null);
    setIsProcessingMatch(false);
  };

  const finalizeSession = async (m: StudyMode, results: {correct: string[], incorrect: string[]}) => {
    const duration = Math.floor((Date.now() - modeStartTimeRef.current) / 1000);
    await saveSession({
      id: Math.random().toString(36).substr(2, 9),
      setId: id!,
      mode: m,
      timestamp: Date.now(),
      duration,
      correctCount: results.correct.length,
      incorrectCount: results.incorrect.length,
      totalCards: (m === 'test' ? testQuestions.length : m === 'learn' ? activeSessionCards.length : set?.cards.length || 0)
    });
  };

  if (loading || !set) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-10 h-10 text-primary animate-spin" /></div>;

  const statsBreakdown = {
    mastered: set.cards.filter(c => c.status === 'mastered').length,
    learning: set.cards.filter(c => c.status === 'learning').length,
    new: set.cards.filter(c => !c.status || c.status === 'new').length,
  };

  return (
    <div className="min-h-screen pb-24 pt-24 md:pt-32 px-4 md:px-6">
      <div className="max-w-6xl mx-auto">
        {/* Navigation Bar */}
        <div className="flex justify-between items-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 text-slate-400 hover:text-primary transition-all font-bold text-xs uppercase tracking-widest bg-white/5 px-5 py-3 rounded-xl border border-white/10">
            <ArrowLeft size={16} /> Kütüphane
          </Link>
          <div className="flex gap-3">
             <button 
               onClick={resetSetProgress} 
               className="p-3 bg-slate-800 text-slate-500 rounded-xl hover:text-rose-400 border border-white/5 transition-all flex items-center gap-2"
               title="İlerlemeyi Sıfırla"
             >
               <RefreshCw size={18} /> <span className="hidden sm:inline text-[9px] font-black uppercase tracking-widest">SIFIRLA</span>
             </button>
             <button onClick={() => navigate(`/edit/${id}`)} className="p-3 bg-slate-800 text-slate-400 rounded-xl hover:text-white border border-white/5 transition-all"><Edit3 size={18} /></button>
          </div>
        </div>

        {/* Set Info & Mode Selector */}
        <div className="glow-card rounded-[2rem] p-8 md:p-12 mb-10 overflow-hidden relative">
          <div className="flex flex-col lg:flex-row justify-between items-center gap-10">
            <div className="text-center lg:text-left flex-1">
              <h1 className="text-3xl md:text-5xl font-black text-white mb-6 tracking-tight">{set.title}</h1>
              <div className="flex flex-wrap gap-3 justify-center lg:justify-start">
                 <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[10px] font-black uppercase tracking-widest">
                   <CheckCircle2 size={14} /> {statsBreakdown.mastered} BİLİNEN
                 </div>
                 <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[10px] font-black uppercase tracking-widest">
                   <HelpCircle size={14} /> {statsBreakdown.learning} ZORLAYAN
                 </div>
                 <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-500/10 border border-slate-500/20 text-slate-500 text-[10px] font-black uppercase tracking-widest">
                   <BookOpen size={14} /> {statsBreakdown.new} YENİ
                 </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2 p-1.5 bg-slate-900/50 rounded-2xl border border-white/5">
              {[
                { id: 'flashcards', icon: Layout, label: 'KARTLAR', action: () => {setMode('flashcards'); setCurrentIndex(0); setMatchTimer(0); setIsMatchActive(false);} },
                { id: 'learn', icon: Brain, label: 'ÖĞREN', action: () => {setMode('learn'); setIsLearnStarted(false); setMatchTimer(0); setIsMatchActive(false);} },
                { id: 'test', icon: ClipboardCheck, label: 'TEST', action: () => { setMatchTimer(0); setIsMatchActive(false); startTestMode(); } },
                { id: 'match', icon: Swords, label: 'EŞLEŞ', action: () => startMatchMode() },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={m.action}
                  className={`flex items-center gap-2 px-6 py-3 rounded-xl text-[10px] font-black tracking-widest transition-all ${mode === m.id ? 'bg-primary text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
                >
                  <m.icon size={16} /> <span className="hidden sm:inline">{m.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* STUDY AREA */}
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 min-h-[500px]">
          
          {mode === 'flashcards' && (
            <div className="flex flex-col items-center">
              <div className="w-full max-w-4xl mb-12"><FlashcardItem card={set.cards[currentIndex]} mode={mode} /></div>
              <div className="flex items-center gap-8 bg-slate-800/50 p-4 rounded-3xl border border-white/5">
                 <button onClick={() => setCurrentIndex(p => Math.max(0, p-1))} disabled={currentIndex===0} className="p-4 rounded-2xl bg-white/5 text-slate-400 hover:text-white disabled:opacity-30"><ChevronLeft size={24}/></button>
                 <span className="text-xl font-black text-white">{currentIndex+1} / {set.cards.length}</span>
                 <button onClick={() => setCurrentIndex(p => Math.min(set.cards.length-1, p+1))} disabled={currentIndex===set.cards.length-1} className="p-4 rounded-2xl bg-white/5 text-slate-400 hover:text-white disabled:opacity-30"><ChevronRight size={24}/></button>
              </div>
            </div>
          )}

          {mode === 'learn' && !isLearnStarted && (
            <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
               <div className="md:col-span-2 text-center mb-4"><h2 className="text-2xl font-black text-white">Öğrenme Hedefi</h2></div>
               <button onClick={() => startLearnMode('learning')} className="glow-card p-8 rounded-3xl border-amber-500/20 hover:border-amber-500 text-left group">
                 <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500 mb-6 group-hover:scale-110 transition-transform"><HelpCircle size={28}/></div>
                 <h3 className="text-xl font-black text-white mb-2">Zorlandıklarım</h3>
                 <p className="text-sm text-slate-400">{statsBreakdown.learning} kelimeyi tekrar et.</p>
               </button>
               <button onClick={() => startLearnMode('new')} className="glow-card p-8 rounded-3xl border-primary/20 hover:border-primary text-left group">
                 <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-6 group-hover:scale-110 transition-transform"><BookOpen size={28}/></div>
                 <h3 className="text-xl font-black text-white mb-2">Yeni Kartlar</h3>
                 <p className="text-sm text-slate-400">Henüz çalışılmamış {statsBreakdown.new} kart.</p>
               </button>
               <button onClick={() => startLearnMode('mastered')} className="glow-card p-8 rounded-3xl border-emerald-500/20 hover:border-emerald-500 text-left group">
                 <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 mb-6 group-hover:scale-110 transition-transform"><Star size={28}/></div>
                 <h3 className="text-xl font-black text-white mb-2">Pekiştir</h3>
                 <p className="text-sm text-slate-400">Öğrendiğin {statsBreakdown.mastered} kelimeyi tazele.</p>
               </button>
               <button onClick={() => startLearnMode('all')} className="glow-card p-8 rounded-3xl border-white/10 hover:border-primary text-left group">
                 <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center text-white mb-6 group-hover:scale-110 transition-transform"><RotateCcw size={28}/></div>
                 <h3 className="text-xl font-black text-white mb-2">Tümünü Baştan Çalış</h3>
                 <p className="text-sm text-slate-400">Kategorize etmeden {set.cards.length} kelimeyi çalış.</p>
               </button>
            </div>
          )}

          {mode === 'learn' && isLearnStarted && currentCard && (
            <div className="max-w-4xl mx-auto flex flex-col items-center">
              <div className="w-full mb-6 flex justify-between items-center bg-slate-800/50 p-4 rounded-2xl border border-white/5">
                 <div className="flex items-center gap-4">
                    <button onClick={() => setIsLearnStarted(false)} className="text-slate-500 hover:text-white transition-all"><XCircle size={20}/></button>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{currentIndex + 1} / {activeSessionCards.length}</span>
                 </div>
                 <button onClick={restartLearnSession} className="flex items-center gap-2 text-[10px] font-black text-primary hover:text-white transition-all uppercase tracking-widest">
                    <RotateCcw size={14} /> Baştan Başlat
                 </button>
              </div>
              <div className={`w-full transition-all duration-300 rounded-[2.5rem] p-1.5 ${feedback.status === 'correct' ? 'ring-4 ring-emerald-500' : feedback.status === 'incorrect' ? 'ring-4 ring-rose-500' : ''}`}><FlashcardItem card={currentCard} mode={mode} /></div>
              <div className="mt-12 grid grid-cols-2 gap-6 w-full">
                 <button onClick={() => handleLearnAnswer(currentCard.id, false)} disabled={feedback.status !== null} className="bg-rose-500/10 border-2 border-rose-500/20 text-rose-400 py-8 rounded-[2rem] font-black text-lg hover:bg-rose-500/20 transition-all uppercase tracking-widest">BİLMİYORUM</button>
                 <button onClick={() => handleLearnAnswer(currentCard.id, true)} disabled={feedback.status !== null} className="bg-emerald-500/10 border-2 border-emerald-500/20 text-emerald-400 py-8 rounded-[2rem] font-black text-lg hover:bg-emerald-500/20 transition-all uppercase tracking-widest">BİLİYORUM</button>
              </div>
            </div>
          )}

          {mode === 'test' && testQuestions[currentIndex] && (
             <div className="max-w-4xl mx-auto">
                <div className="mb-12 flex justify-between items-center bg-slate-800 p-6 rounded-3xl border border-white/10">
                   <div className="text-slate-400 font-black uppercase text-xs tracking-widest">SORU {currentIndex + 1} / {testQuestions.length}</div>
                   <div className="w-48 h-2 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-primary transition-all duration-500" style={{width: `${((currentIndex + 1) / testQuestions.length) * 100}%`}}></div>
                   </div>
                </div>
                <div className="glow-card p-12 rounded-[2.5rem] mb-10 text-center relative overflow-hidden">
                   <div className="text-primary/20 absolute -top-10 -left-10"><Zap size={120} /></div>
                   <h2 className="text-4xl md:text-6xl font-black text-white relative z-10">{testQuestions[currentIndex].question}</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   {testQuestions[currentIndex].options.map((option, idx) => {
                      const isCorrect = option === testQuestions[currentIndex].correctAnswer;
                      const isSelected = feedback.selectedId === option;
                      let btnClass = "bg-slate-800 border-white/10 text-slate-200 hover:border-primary/50";
                      if (feedback.status) {
                        if (isCorrect) btnClass = "bg-emerald-500/20 border-emerald-500 text-emerald-400";
                        else if (isSelected) btnClass = "bg-rose-500/20 border-rose-500 text-rose-400 animate-error";
                      }
                      return (
                        <button key={idx} onClick={() => handleTestAnswer(option)} disabled={feedback.status !== null} className={`p-6 rounded-2xl border-2 font-bold text-lg text-left transition-all ${btnClass}`}>
                           <span className="text-xs font-black opacity-30 mr-4">{idx + 1}.</span> {option}
                        </button>
                      );
                   })}
                </div>
             </div>
          )}

          {mode === 'match' && (
             <div className="max-w-5xl mx-auto">
                <div className="flex justify-between items-center mb-10">
                   <div className="bg-slate-800 px-8 py-4 rounded-2xl flex items-center gap-4 border border-white/10 shadow-xl">
                      <Timer size={24} className="text-primary" /><span className="font-mono text-3xl font-black text-white">{matchTimer}s</span>
                   </div>
                   {set.bestMatchTime && <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest">EN İYİ: {set.bestMatchTime}s</div>}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                   {shuffledMatchCards.map((card, i) => (
                      <button key={`${card.id}-${card.type}-${i}`} onClick={() => handleMatchClick(card)} 
                        className={`h-32 md:h-44 flex items-center justify-center p-6 rounded-[2rem] border-2 font-black transition-all text-center text-sm md:text-base leading-tight
                          ${card.status === 'selected' ? 'border-primary bg-primary/10 text-white' : ''}
                          ${card.status === 'correct' ? 'animate-success' : ''}
                          ${card.status === 'incorrect' ? 'animate-error' : ''}
                          ${card.status === 'idle' ? 'border-white/5 bg-slate-800 text-slate-200 hover:border-primary/50 shadow-lg' : ''}
                        `}
                      >
                        {card.text}
                      </button>
                   ))}
                </div>
             </div>
          )}

          {mode === 'results' && (
             <div className="max-w-3xl mx-auto text-center glow-card rounded-[3rem] p-12 md:p-20">
                <div className="w-24 h-24 bg-primary/20 rounded-3xl flex items-center justify-center text-primary mx-auto mb-8"><Trophy size={48} /></div>
                <h2 className="text-4xl font-black text-white mb-8">Egzersiz Tamamlandı!</h2>
                
                <div className="grid grid-cols-2 gap-4 mb-10">
                   <div className="bg-emerald-500/10 p-8 rounded-3xl border border-emerald-500/20">
                     <div className="text-emerald-500 text-[10px] font-black uppercase tracking-widest mb-2">DOĞRU / TAMAM</div>
                     <div className="text-4xl font-black text-white">{sessionResults.correct.length}</div>
                   </div>
                   <div className="bg-rose-500/10 p-8 rounded-3xl border border-rose-500/20">
                     <div className="text-rose-500 text-[10px] font-black uppercase tracking-widest mb-2">HATA / ZORLUK</div>
                     <div className="text-4xl font-black text-white">{sessionResults.incorrect.length}</div>
                   </div>
                   {/* Fix: removed mode === 'match' check because inside this block 'mode' is narrowed to 'results' */}
                   {matchTimer > 0 && (
                     <div className="col-span-2 bg-primary/10 p-6 rounded-3xl border border-primary/20">
                       <div className="text-primary text-[10px] font-black uppercase tracking-widest mb-1">EŞLEŞTİRME SÜRESİ</div>
                       <div className="text-3xl font-black text-white">{matchTimer} Saniye</div>
                     </div>
                   )}
                </div>

                <div className="flex flex-col sm:flex-row gap-4">
                   <button 
                     onClick={() => {
                        if (modeStartTimeRef.current) {
                           // Öğren modunda ise aynı filtre ile yeniden başlat
                           startLearnMode(learnFilter);
                        } else {
                           setMode('flashcards');
                        }
                     }} 
                     className="flex-1 btn-primary py-5 rounded-2xl font-black uppercase text-xs flex items-center justify-center gap-2"
                   >
                     <RotateCcw size={16} /> AYNI MODLA YENİDEN ÇALIŞ
                   </button>
                   <button onClick={() => { setIsLearnStarted(false); setMode('flashcards'); }} className="flex-1 bg-white/5 border border-white/10 text-white py-5 rounded-2xl font-black uppercase text-xs hover:bg-white/10 transition-all">ANASAYFAYA DÖN</button>
                </div>
             </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudyView;
