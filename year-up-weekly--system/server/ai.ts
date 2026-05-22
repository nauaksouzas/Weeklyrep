import { GoogleGenAI } from "@google/genai";

export async function processAiChat(messages: any[], userMeta: any = {}) {
    if (!process.env.GEMINI_API_KEY) {
        return { role: "assistant", content: "Missing Gemini API Key." };
    }
    try {
        const gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const systemInstruction = `You are EchoTrack AI, the platform's intelligent assistant. Your outputs must be unique, clear, and easy to understand. You must respond ENTIRELY IN ENGLISH, regardless of the language the user speaks. Requesting user: ${userMeta.name} (${userMeta.email}), Role: ${userMeta.role}. Provide actionable, highly polished, and professional insights for the EchoTrack platform administration.`;
        
        const res = await gemini.models.generateContent({
            model: "gemini-2.5-flash",
            contents: messages.map((m: any) => {
                const parts: any[] = [{ text: m.content || "Empty" }];
                if (m.attachments && m.attachments.length > 0) {
                    for (const att of m.attachments) {
                        parts.push({
                            inlineData: {
                                mimeType: att.mimeType,
                                data: att.data
                            }
                        });
                    }
                }
                return {
                    role: m.role === 'user' ? 'user' : 'model',
                    parts
                };
            }),
            config: { systemInstruction }
        });
        return { role: "assistant", content: res.text };
    } catch (e: any) {
         console.error("Gemini error", e);
         return { role: "assistant", content: `Error (EchoTrack AI): ${e.message}`};
    }
}
