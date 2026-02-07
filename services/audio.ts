
import { GoogleGenAI, Modality } from "@google/genai";

// Base64 decode helper
function decode(base64: string) {
  try {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  } catch (e) {
    return new Uint8Array();
  }
}

// PCM Decode function
async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

let audioContext: AudioContext | null = null;

/**
 * Tarayıcının yerel seslendirme sistemini (Web Speech API) kullanır.
 * Bu, API anahtarı geçersiz olduğunda veya internet olmadığında devreye girer.
 */
const speakWithBrowser = (text: string, lang: 'en-US' | 'tr-TR' = 'en-US') => {
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.9;
    utterance.onend = () => resolve(true);
    utterance.onerror = () => resolve(false);
    window.speechSynthesis.speak(utterance);
  });
};

/**
 * Gemini TTS kullanarak metni seslendirir.
 */
export const speakText = async (text: string, voiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr' = 'Kore') => {
  if (!text.trim()) return;

  // Önce Gemini API'yi dene
  try {
    const apiKey = process.env.API_KEY;
    if (!apiKey || apiKey === "undefined") throw new Error("API_KEY_MISSING");

    if (!audioContext) {
      audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    
    if (base64Audio && audioContext) {
      const audioBuffer = await decodeAudioData(
        decode(base64Audio),
        audioContext,
        24000,
        1
      );

      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContext.destination);
      source.start();
      
      return new Promise((resolve) => {
        source.onended = () => resolve(true);
      });
    } else {
      throw new Error("NO_AUDIO_DATA");
    }
  } catch (error) {
    // API hatası durumunda sessizce tarayıcı seslendirmesine geç
    console.warn("Gemini TTS kullanılamadı, tarayıcı sesine geçiliyor...");
    
    // Eğer metin ağırlıklı olarak Türkçe karakter içeriyorsa tr-TR kullan
    const isTurkish = /[çğıöşüİĞÖŞÜ]/.test(text);
    return speakWithBrowser(text, isTurkish ? 'tr-TR' : 'en-US');
  }
};
