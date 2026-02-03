
import { GoogleGenAI, Type } from "@google/genai";

// Use process.env.API_KEY directly as per guidelines
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const parseNaturalLanguageShift = async (text: string) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Estrai i turni di lavoro dal seguente testo in lingua italiana. 
      Testo: "${text}"
      Regole:
      1. Formato ore 24h (HH:mm).
      2. Se manca la data, usa oggi.
      3. Se un turno è indicato come spezzato (es. "mattina 8-12 e pomeriggio 14-18"), restituisci due oggetti separati per lo stesso giorno.
      4. Se un turno è indicato come durata (es. "8 ore"), imposta uno start fittizio alle 09:00 e calcola l'end.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              date: { type: Type.STRING, description: "Data in formato YYYY-MM-DD" },
              startTime: { type: Type.STRING, description: "Ora inizio HH:mm" },
              endTime: { type: Type.STRING, description: "Ora fine HH:mm" },
              label: { type: Type.STRING, description: "Breve descrizione (es. Mattina, Pomeriggio, Straordinario)" }
            },
            required: ["date", "startTime", "endTime"]
          }
        }
      }
    });

    // Safely extract text from the response property
    const jsonStr = (response.text || '').trim();
    if (!jsonStr) return null;
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error("Errore nel parsing AI:", error);
    return null;
  }
};
