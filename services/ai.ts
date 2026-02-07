
import { GoogleGenAI, Type } from "@google/genai";
import { Flashcard } from "../types";

const cleanJsonString = (str: string) => {
  try {
    return str.replace(/```json|```/g, "").trim();
  } catch (e) {
    return str;
  }
};

/**
 * Gemini kullanarak tek bir kelime için eksik alanları (tanım, örnek vb.) tamamlar.
 */
export const completeFlashcardData = async (term: string): Promise<Partial<Flashcard> | null> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `Sen profesyonel bir dil eğitmenisin. Şu İngilizce kelime/ifade için detayları tamamla: "${term}".
  Yanıtın SADECE geçerli bir JSON objesi olmalı. Alanlar:
  {
    "definition": "Kısa İngilizce tanım veya eş anlamlı",
    "explanation": "Türkçe karşılığı ve kısa dil bilgisi notu",
    "example": "Doğal bir İngilizce örnek cümle",
    "exampleTurkish": "Örnek cümlenin Türkçe çevirisi"
  }`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            definition: { type: Type.STRING },
            explanation: { type: Type.STRING },
            example: { type: Type.STRING },
            exampleTurkish: { type: Type.STRING }
          },
          required: ["definition", "explanation", "example", "exampleTurkish"]
        }
      }
    });

    const text = response.text;
    if (!text) return null;
    return JSON.parse(cleanJsonString(text));
  } catch (error) {
    console.error("Gemini Tamamlama Hatası:", error);
    return null;
  }
};

/**
 * Gemini kullanarak bir konu hakkında toplu kart üretir.
 */
export const generateFlashcards = async (topic: string, count: number = 5): Promise<Partial<Flashcard>[]> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `Sen profesyonel bir dil eğitmenisin. "${topic}" konusu hakkında ${count} adet İngilizce öğrenme kartı üret.
  Her kartta şunlar olmalı: term (İngilizce kelime), definition (İngilizce tanım), explanation (Türkçe anlam), example (İngilizce örnek), exampleTurkish (Türkçe çeviri).`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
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

    const text = response.text;
    if (!text) return [];
    return JSON.parse(cleanJsonString(text));
  } catch (error) {
    console.error("Gemini Toplu Üretim Hatası:", error);
    return [];
  }
};

/**
 * Gemini Flash Image kullanarak görsel üretir.
 */
export const generateFlashcardImage = async (term: string, definition: string, isPro: boolean = false): Promise<string | null> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = isPro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image';
  
  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: [{ text: `Professional educational illustration for the word: "${term}" (${definition}). Minimalist clean vector style, vivid colors, educational poster design, solid background.` }]
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
          ...(isPro ? { imageSize: "1K" } : {})
        }
      }
    });

    if (response.candidates?.[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    }
    return null;
  } catch (error: any) {
    console.error("Görsel Üretim Hatası:", error);
    return null;
  }
};
