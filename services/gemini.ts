
import { GoogleGenAI, Type } from "@google/genai";
import { Flashcard } from "../types";

const cleanJsonString = (str: string) => {
  return str.replace(/```json|```/g, "").trim();
};

export const generateFlashcards = async (topic: string, count: number = 5): Promise<Partial<Flashcard>[]> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Sen profesyonel bir dil eğitmenisin. Şu konu hakkında ${count} adet İngilizce öğrenme kartı oluştur: ${topic}. 
      Her kart tam olarak şu yapıda olmalıdır:
      1. 'term': Hedef İngilizce kelime veya ifade.
      2. 'definition': Kelimenin İngilizce'deki tam karşılığı, en yakın eş anlamlısı (SADECE İNGİLİZCE KELİME VEYA KISA İFADE).
      3. 'explanation': Kelimenin Türkçe tam karşılığı ve varsa kısa dil bilgisi notu (SADECE TÜRKÇE).
      4. 'example': Kelimenin geçtiği doğal bir örnek cümle (SADECE İNGİLİZCE).
      5. 'exampleTurkish': Örnek cümlenin Türkçe tam çevirisi (SADECE TÜRKÇE).`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              term: { type: Type.STRING },
              definition: { type: Type.STRING },
              explanation: { type: Type.STRING },
              example: { type: Type.STRING },
              exampleTurkish: { type: Type.STRING }
            },
            required: ["term", "definition", "explanation", "example", "exampleTurkish"]
          }
        }
      }
    });

    return JSON.parse(cleanJsonString(response.text));
  } catch (error) {
    console.error("Gemini yanıtı ayrıştırılamadı", error);
    return [];
  }
};

export const generateFlashcardImage = async (term: string, definition: string, isPro: boolean = false): Promise<string | null> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = isPro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image';
  
  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: [
          {
            text: `Create a professional, educational illustration for a language learning flashcard. 
            The word is "${term}" (meaning: ${definition}). 
            Style: ${isPro ? 'Hyper-realistic 4K 3D render, vibrant colors, soft lighting, educational poster style.' : 'Minimalist flat vector illustration, clean lines.'} 
            Plain background, no text, labels or watermarks. Ensure the composition is centered and iconic like a Canva design.`,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
          ...(isPro ? { imageSize: "2K" } : {})
        }
      }
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error: any) {
    if (error.message?.includes("Requested entity was not found")) {
      throw new Error("KEY_EXPIRED");
    }
    console.error("Görsel oluşturma hatası:", error);
    return null;
  }
};
