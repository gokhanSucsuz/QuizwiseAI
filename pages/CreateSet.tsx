
import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, Sparkles, Loader2, Save, Image as ImageIcon, Wand2, RefreshCw, Upload, ArrowLeft, Zap, X } from 'lucide-react';
import { Flashcard } from '../types';
import { generateFlashcards, generateFlashcardImage, completeFlashcardData } from '../services/ai';
import { saveSet, getSetById } from '../services/storage';

const generateId = () => {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
  } catch (e) {}
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
};

const CreateSet: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [cards, setCards] = useState<Partial<Flashcard>[]>([
    { id: generateId(), term: '', definition: '', explanation: '', example: '', exampleTurkish: '' },
    { id: generateId(), term: '', definition: '', explanation: '', example: '', exampleTurkish: '' },
  ]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [imageGeneratingId, setImageGeneratingId] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [aiTopic, setAiTopic] = useState('');
  const [useProModel, setUseProModel] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeUploadId, setActiveUploadId] = useState<string | null>(null);

  // Düzenleme modunda veriyi yükle
  useEffect(() => {
    const loadSet = async () => {
      if (!id) return;
      setIsLoading(true);
      try {
        const set = await getSetById(id);
        if (set) {
          setTitle(set.title);
          setDescription(set.description);
          setCards(set.cards);
        } else {
          alert("Set bulunamadı.");
          navigate('/create');
        }
      } catch (error) {
        console.error("Set yüklenemedi:", error);
      } finally {
        setIsLoading(false);
      }
    };
    loadSet();
  }, [id, navigate]);

  const addCard = () => setCards(prev => [...prev, { id: generateId(), term: '', definition: '', explanation: '', example: '', exampleTurkish: '' }]);
  const removeCard = (id: string) => setCards(prev => prev.filter(c => c && c.id !== id));
  
  const updateCard = (id: string, field: keyof Flashcard, value: string | null) => {
    setCards(prev => prev.map(c => (c && c.id === id) ? { ...c, [field]: value } : c));
  };

  const handleAiComplete = async (id: string, term: string) => {
    if (!term.trim()) return alert("Önce bir kelime yazmalısın.");
    
    setCompletingId(id);
    try {
      const data = await completeFlashcardData(term);
      if (data) {
        setCards(prev => prev.map(c => c.id === id ? { ...c, ...data } : c));
      } else {
        alert("Üzgünüz, bu kelime için bilgi getirilemedi.");
      }
    } catch (e: any) {
      alert("Yapay zeka şu an yanıt veremiyor. Lütfen daha sonra tekrar deneyin.");
    } finally {
      setCompletingId(null);
    }
  };

  const handleGenerateImage = async (id: string, term: string, definition: string) => {
    if (!term) return alert("Görsel üretmek için önce bir kelime yazmalısın.");

    setImageGeneratingId(id);
    try {
      const url = await generateFlashcardImage(term, definition || '', useProModel);
      if (url) {
        updateCard(id, 'imageUrl', url);
      } else {
        alert("Görsel oluşturulamadı. Lütfen farklı bir kelime deneyin.");
      }
    } catch (error: any) {
      alert("Görsel servisi şu an meşgul.");
    } finally {
      setImageGeneratingId(null);
    }
  };

  const handleManualUploadClick = (id: string) => { 
    setActiveUploadId(id); 
    fileInputRef.current?.click(); 
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && activeUploadId) {
      const reader = new FileReader();
      reader.onloadend = () => { 
        updateCard(activeUploadId, 'imageUrl', reader.result as string); 
        setActiveUploadId(null); 
        e.target.value = ''; 
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = (id: string) => {
    updateCard(id, 'imageUrl', null);
  };

  const handleSave = async () => {
    if (!title.trim()) return alert('Sete bir başlık vermelisin.');
    const validCards = cards.filter(c => c && c.term?.trim());
    if (validCards.length < 1) return alert('En az bir kart eklemelisin.');
    
    setIsSaving(true);
    try {
      await saveSet({ 
        id: id || generateId(), 
        title, 
        description, 
        cards: validCards as Flashcard[], 
        createdAt: id ? (await getSetById(id))?.createdAt || Date.now() : Date.now()
      });
      navigate(id ? `/set/${id}` : '/');
    } catch (e) {
      alert("Kaydedilirken bir hata oluştu.");
    } finally { setIsSaving(false); }
  };

  const handleAiGenerate = async () => {
    if (!aiTopic.trim()) return;
    setIsGenerating(true);
    try {
      const generated = await generateFlashcards(aiTopic);
      if (generated && Array.isArray(generated) && generated.length > 0) {
        const withIds = generated.map(g => ({ ...g, id: generateId() }));
        setCards(prev => {
          const filtered = prev.filter(c => c && c.term?.trim());
          return [...filtered, ...withIds];
        });
      } else {
        alert("Konuyla ilgili kart üretilemedi.");
      }
    } catch (e) {
      alert("Yapay zeka şu an yoğun, lütfen birazdan tekrar deneyin.");
    } finally { setIsGenerating(false); }
  };

  if (isLoading) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">
      <Loader2 className="w-10 h-10 text-primary animate-spin" />
      <span className="text-primary font-black uppercase tracking-widest text-xs">Set Yükleniyor...</span>
    </div>
  );

  return (
    <div className="pt-24 md:pt-32 pb-32 px-4 md:px-6 max-w-5xl mx-auto">
      {/* Gizli Dosya Girişi */}
      <input 
        type="file" 
        ref={fileInputRef} 
        className="hidden" 
        accept="image/*" 
        onChange={handleFileChange} 
      />
      
      <div className="flex flex-col sm:flex-row items-center justify-between mb-8 gap-4">
        <button onClick={() => navigate(id ? `/set/${id}` : '/')} className="flex items-center gap-2 text-slate-400 hover:text-white transition-all font-bold text-xs uppercase tracking-widest">
           <ArrowLeft size={18} /> {id ? 'Vazgeç ve Geri Dön' : 'Geri Dön'}
        </button>
        <div className="flex items-center gap-4">
          <button 
            onClick={handleSave} 
            disabled={isSaving}
            className="btn-primary px-8 py-3 rounded-xl font-black uppercase tracking-widest text-xs flex items-center gap-2 disabled:opacity-50"
          >
            {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />} {id ? 'Güncellemeleri Kaydet' : 'Seti Kaydet'}
          </button>
        </div>
      </div>

      <div className="glow-card rounded-[2rem] p-8 md:p-12 mb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
          <div className="space-y-4">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-2">SET BAŞLIĞI</label>
            <input 
              type="text" 
              value={title} 
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: İngilizce Kelimeler"
              className="w-full bg-slate-900 border border-white/10 rounded-2xl px-6 py-4 text-white focus:border-primary outline-none transition-all text-lg font-bold"
            />
          </div>
          <div className="space-y-4">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-2">AÇIKLAMA</label>
            <input 
              type="text" 
              value={description} 
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Set hakkında kısa not..."
              className="w-full bg-slate-900 border border-white/10 rounded-2xl px-6 py-4 text-white focus:border-primary outline-none transition-all"
            />
          </div>
        </div>

        {!id && (
          <div className="bg-primary/5 border border-primary/20 rounded-3xl p-6 md:p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center text-primary">
                <Sparkles size={20} />
              </div>
              <div>
                <h3 className="font-black text-white text-sm uppercase tracking-widest">AI Sihirbazı</h3>
                <p className="text-slate-400 text-xs">Bir konu yazın, sizin için kartlar hazırlayalım.</p>
              </div>
            </div>
            
            <div className="flex flex-col md:flex-row gap-4">
              <input 
                type="text" 
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="Örn: Mutfak gereçleri, İş İngilizcesi..."
                className="flex-1 bg-slate-950/50 border border-white/10 rounded-2xl px-6 py-4 text-white focus:border-primary outline-none transition-all"
              />
              <button 
                onClick={handleAiGenerate}
                disabled={isGenerating || !aiTopic.trim()}
                className="bg-white text-slate-950 px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-primary hover:text-white transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isGenerating ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />} Oluştur
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-8">
        {cards.map((card, index) => (
          <div key={card.id} className="glow-card rounded-[2rem] p-8 md:p-10">
            <div className="flex items-center justify-between mb-8 border-b border-white/5 pb-6">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center text-primary font-black text-sm border border-white/10">
                  {index + 1}
                </div>
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">KART DETAYI</span>
              </div>
              <button onClick={() => removeCard(card.id!)} className="text-slate-500 hover:text-rose-400 transition-all">
                <Trash2 size={20} />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-3">
                <div className="aspect-square rounded-3xl bg-slate-950 border-2 border-dashed border-white/5 flex flex-col items-center justify-center gap-4 overflow-hidden group relative">
                  {card.imageUrl ? (
                    <>
                      <img src={card.imageUrl} className="w-full h-full object-cover transition-transform group-hover:scale-110" alt="Preview" />
                      {/* Görsel Yönetim Overlay */}
                      <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-3 p-4">
                        <button 
                          onClick={() => handleGenerateImage(card.id!, card.term!, card.definition!)}
                          disabled={imageGeneratingId === card.id}
                          className="w-full py-2 bg-primary/20 text-primary text-[9px] font-black rounded-lg border border-primary/30 hover:bg-primary hover:text-white transition-all flex items-center justify-center gap-2 uppercase"
                        >
                          {imageGeneratingId === card.id ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} AI ile Değiştir
                        </button>
                        <button 
                          onClick={() => handleManualUploadClick(card.id!)}
                          className="w-full py-2 bg-white/10 text-white text-[9px] font-black rounded-lg border border-white/20 hover:bg-white/20 transition-all flex items-center justify-center gap-2 uppercase"
                        >
                          <Upload size={12} /> Manuel Değiştir
                        </button>
                        <button 
                          onClick={() => handleRemoveImage(card.id!)}
                          className="w-full py-2 bg-rose-500/20 text-rose-400 text-[9px] font-black rounded-lg border border-rose-500/30 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center gap-2 uppercase"
                        >
                          <X size={12} /> Görseli Sil
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col gap-2 w-full px-4">
                      <button 
                        onClick={() => handleGenerateImage(card.id!, card.term!, card.definition!)}
                        disabled={imageGeneratingId === card.id}
                        className="w-full py-2.5 bg-primary/10 text-primary text-[10px] font-black rounded-xl border border-primary/20 hover:bg-primary hover:text-white transition-all uppercase flex items-center justify-center gap-2"
                      >
                        {imageGeneratingId === card.id ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} AI Görsel
                      </button>
                      <button 
                        onClick={() => handleManualUploadClick(card.id!)}
                        className="w-full py-2.5 bg-slate-800/50 text-slate-400 text-[10px] font-black rounded-xl border border-white/5 hover:bg-white/10 hover:text-white transition-all uppercase flex items-center justify-center gap-2"
                      >
                        <Upload size={14} /> Manuel Yükle
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-9 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2 flex gap-3">
                  <input 
                    type="text" 
                    value={card.term}
                    onChange={(e) => updateCard(card.id!, 'term', e.target.value)}
                    placeholder="İngilizce Kelime"
                    className="flex-1 bg-slate-900 border border-white/5 rounded-xl px-5 py-3 text-white font-bold"
                  />
                  <button 
                    onClick={() => handleAiComplete(card.id!, card.term!)}
                    disabled={completingId === card.id || !card.term?.trim()}
                    className="px-6 bg-slate-800 border border-white/10 rounded-xl text-primary font-black uppercase text-[10px] hover:bg-primary/10 transition-all flex items-center gap-2 disabled:opacity-30"
                  >
                    {completingId === card.id ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} fill="currentColor" />}
                    <span>TAMAMLA</span>
                  </button>
                </div>
                
                <input 
                  placeholder="İngilizce Tanım"
                  value={card.definition}
                  onChange={(e) => updateCard(card.id!, 'definition', e.target.value)}
                  className="bg-slate-900 border border-white/5 rounded-xl px-5 py-3 text-white"
                />
                <input 
                  placeholder="Türkçe Anlam"
                  value={card.explanation}
                  onChange={(e) => updateCard(card.id!, 'explanation', e.target.value)}
                  className="bg-slate-900 border border-white/5 rounded-xl px-5 py-3 text-primary font-bold"
                />
                <textarea 
                  placeholder="Örnek Cümle (EN)"
                  value={card.example}
                  onChange={(e) => updateCard(card.id!, 'example', e.target.value)}
                  className="bg-slate-900 border border-white/5 rounded-xl px-5 py-3 text-white h-20 resize-none"
                />
                <textarea 
                  placeholder="Örnek Cümle Çevirisi (TR)"
                  value={card.exampleTurkish}
                  onChange={(e) => updateCard(card.id!, 'exampleTurkish', e.target.value)}
                  className="bg-slate-900 border border-white/5 rounded-xl px-5 py-3 text-slate-400 h-20 resize-none"
                />
              </div>
            </div>
          </div>
        ))}

        <button 
          onClick={addCard}
          className="w-full py-8 border-2 border-dashed border-white/10 rounded-[2rem] text-slate-500 hover:text-primary hover:border-primary/50 transition-all font-black uppercase tracking-widest text-xs flex items-center justify-center gap-3"
        >
          <Plus size={24} /> Yeni Kart Ekle
        </button>
      </div>

      <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50">
        <button 
          onClick={handleSave} 
          disabled={isSaving}
          className="bg-primary text-white px-12 py-5 rounded-2xl font-black uppercase text-sm shadow-xl hover:scale-105 transition-all flex items-center gap-4 disabled:opacity-50"
        >
          {isSaving ? <Loader2 className="animate-spin" /> : <Save />} {id ? 'Seti Güncelle' : 'Çalışma Setini Kaydet'}
        </button>
      </div>
    </div>
  );
};

export default CreateSet;
