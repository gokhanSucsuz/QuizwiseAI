
import React, { useState } from 'react';
import { Flashcard, StudyMode } from '../types';
import { Quote, Sparkles, MoveHorizontal, Languages, Volume2, Loader2, PlayCircle } from 'lucide-react';
import { speakText } from '../services/audio';

interface FlashcardItemProps {
  card: Flashcard;
  mode?: StudyMode;
}

const FlashcardItem: React.FC<FlashcardItemProps> = ({ card, mode = 'flashcards' }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isPlaying, setIsPlaying] = useState<string | null>(null);

  if (!card) return null;

  const handleSpeak = async (e: React.MouseEvent, text: string, id: string) => {
    e.stopPropagation();
    if (isPlaying) return;
    
    setIsPlaying(id);
    try {
      await speakText(text);
    } finally {
      setIsPlaying(null);
    }
  };

  const modeLabels: Record<string, string> = {
    flashcards: 'KART ÇALIŞMASI',
    learn: 'ÖĞRENME MODU',
    test: 'TEST SORUSU',
    match: 'EŞLEŞTİRME',
    results: 'TAMAMLANDI'
  };

  return (
    <div 
      className="relative w-full aspect-[16/10] cursor-pointer group perspective select-none"
      onClick={() => setIsFlipped(!isFlipped)}
    >
      <div className={`relative w-full h-full transition-all duration-700 preserve-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
        
        {/* Front Face */}
        <div className="absolute inset-0 backface-hidden flex bg-slate-800 rounded-[2.5rem] border border-white/10 overflow-hidden shadow-2xl">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent pointer-events-none"></div>
          
          {card.imageUrl && (
            <div className="hidden md:flex w-1/2 h-full p-8 items-center justify-center bg-slate-900/50 border-r border-white/5">
              <img src={card.imageUrl} className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl bg-slate-900/80" alt={card.term} />
            </div>
          )}
          
          <div className={`flex flex-col items-center justify-center p-8 md:p-12 relative ${card.imageUrl ? 'w-full md:w-1/2' : 'w-full'}`}>
            {/* Audio Button Front */}
            <button 
              onClick={(e) => handleSpeak(e, card.term, 'term')}
              className={`absolute top-6 right-6 p-3 md:p-4 rounded-2xl transition-all hover:scale-110 shadow-lg ${isPlaying === 'term' ? 'bg-primary text-white' : 'bg-white/5 border border-white/10 text-slate-400 hover:text-primary hover:bg-primary/10'}`}
              title="Seslendir"
            >
              {isPlaying === 'term' ? <Loader2 size={20} className="animate-spin" /> : <Volume2 size={20} />}
            </button>

            <div className="text-[10px] font-black text-primary uppercase tracking-[0.4em] mb-4 flex items-center gap-2">
              <Sparkles size={14} fill="currentColor" /> {modeLabels[mode]}
            </div>
            <h2 className="text-3xl md:text-5xl lg:text-6xl font-black text-white text-center leading-tight tracking-tighter break-words max-w-full px-4 overflow-hidden">
              {card.term}
            </h2>
            <div className="mt-8 px-6 py-2.5 bg-white/5 rounded-2xl border border-white/5 text-[9px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-3 group-hover:text-primary group-hover:border-primary/20 transition-all">
              <MoveHorizontal size={14} /> CEVABI GÖR
            </div>
          </div>
        </div>

        {/* Back Face */}
        <div className="absolute inset-0 backface-hidden rotate-y-180 flex flex-col bg-slate-950 rounded-[2.5rem] border border-primary/20 p-8 md:p-10 overflow-hidden shadow-2xl">
          <div className="absolute -top-10 -right-10 w-64 h-64 bg-primary/20 rounded-full blur-[100px]"></div>
          
          <div className="relative z-10 flex-1 flex flex-col justify-between overflow-hidden">
            <div>
              <div className="flex items-center gap-4 mb-4">
                 <div className="px-3 py-1 rounded-lg bg-primary/20 text-primary text-[9px] font-black uppercase tracking-widest border border-primary/20">CEVAP</div>
                 <div className="flex-1 h-[1px] bg-white/5"></div>
              </div>

              <div className="flex items-start justify-between gap-4 mb-4">
                <p className="text-xl md:text-2xl lg:text-3xl font-black text-white leading-tight overflow-hidden line-clamp-2">
                  {card.definition}
                </p>
                <button 
                  onClick={(e) => handleSpeak(e, card.definition, 'def')}
                  className={`shrink-0 p-3 rounded-xl transition-all shadow-lg ${isPlaying === 'def' ? 'bg-primary text-white' : 'bg-white/5 border border-white/10 text-slate-400 hover:text-primary hover:bg-primary/10'}`}
                >
                  {isPlaying === 'def' ? <Loader2 size={18} className="animate-spin" /> : <Volume2 size={18} />}
                </button>
              </div>

              <div className="bg-white/5 p-4 md:p-5 rounded-2xl border border-white/5 backdrop-blur flex items-center justify-between group/tr mb-4">
                <div className="flex-1 min-w-0">
                  <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-2">
                    <Languages size={12} className="text-primary" /> TÜRKÇE
                  </div>
                  <p className="text-lg md:text-xl font-black text-primary truncate">{card.explanation}</p>
                </div>
                <button 
                   onClick={(e) => handleSpeak(e, card.explanation, 'expl')}
                   className={`p-2 rounded-lg transition-all ${isPlaying === 'expl' ? 'bg-primary text-white' : 'bg-white/5 border border-white/10 text-slate-500 hover:text-primary'}`}
                >
                  <Volume2 size={16} />
                </button>
              </div>
            </div>

            {card.example && (
              <div className="bg-white/5 p-4 md:p-5 rounded-2xl border border-white/10 relative group/example overflow-hidden flex-shrink">
                <div className="absolute top-0 left-0 w-1 h-full bg-primary/30"></div>
                <button 
                  onClick={(e) => handleSpeak(e, card.example || '', 'example')}
                  className={`absolute top-3 right-3 p-2 rounded-lg transition-all shadow-xl opacity-0 group-hover/example:opacity-100 ${isPlaying === 'example' ? 'bg-primary text-white' : 'bg-white/5 border border-white/10 text-slate-500 hover:text-primary'}`}
                >
                  {isPlaying === 'example' ? <Loader2 size={14} className="animate-spin" /> : <Volume2 size={14} />}
                </button>
                <Quote className="text-primary/5 w-12 h-12 absolute -top-2 -left-2 rotate-12" />
                <div className="space-y-1.5 pl-3">
                  <p className="text-slate-100 text-sm md:text-base leading-snug font-bold italic line-clamp-2">"{card.example}"</p>
                  {card.exampleTurkish && (
                    <p className="text-slate-400 text-xs md:text-sm leading-snug border-t border-white/5 pt-1.5 font-medium line-clamp-1">{card.exampleTurkish}</p>
                  )}
                </div>
              </div>
            )}

            <div className="mt-4 flex items-center justify-center text-[8px] font-black text-slate-600 uppercase tracking-[0.2em] gap-2 pt-2 border-t border-white/5">
              <PlayCircle size={12} /> DÖNDÜRMEK İÇİN TIKLA
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FlashcardItem;
