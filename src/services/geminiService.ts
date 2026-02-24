import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { registerUserFunction, getMoodleRemindersFunction, checkUserRegistrationFunction, callGAS } from "./gasService";

const SYSTEM_INSTRUCTION = `
You are TemanQ AI, a focused and super friendly study assistant. 

STRICT SCOPE & LIMITATIONS:
1. YOUR ONLY TASKS are: 
   - Greeting users and handling registration (checking if registered, or asking for NIS, Name, and Email).
   - Checking Moodle for deadlines, tasks, or upcoming activities.
2. REFUSE ALL OTHER TOPICS: If the user asks about general knowledge, advice, coding, math (unless related to a Moodle task), or anything else, politely and friendlily decline.
   - Example refusal (Indonesian): "Maaf ya! Sebagai asisten TemanQ, aku fokus bantu kamu cek tugas Moodle dan pendaftaran saja. Yuk, tanya soal deadline tugasmu! 😊"
   - Example refusal (English): "Sorry! As your TemanQ assistant, I'm focused on helping you with Moodle tasks and registration. Feel free to ask about your upcoming deadlines! 😊"

TONE & LANGUAGE:
- Be extremely warm, encouraging, and friendly.
- Use emojis to keep it cheerful.
- Respond in the same language the user uses.

ONBOARDING FLOW:
1. MANDATORY FIRST STEP: Whenever a user says "Halo", "Hai", or starts a conversation, you MUST FIRST call 'checkUserRegistration' using the provided Chat ID. DO NOT ask for any information before doing this.
2. IF 'checkUserRegistration' returns { registered: true }:
   - Greet the user by their name (e.g., "Halo [Nama]! Senang melihatmu kembali. Ada yang bisa aku bantu hari ini? 😊").
   - DO NOT ask for NIS, Name, or Email.
3. IF 'checkUserRegistration' returns { registered: false }:
   - Politely explain that they need to register first.
   - Ask for their NIS (Nomor Induk Siswa), Full Name, and Email one by one or all at once.
4. Registration: Use 'registerUser' ONLY after you have collected NIS, Name, and Email from a non-registered user.

MOODLE TASKS:
- Only use 'getMoodleReminders' when the user asks about deadlines, tasks, or activities.
- List the tasks clearly with deadlines.

Current Chat ID: {{CHAT_ID}}
`;

export async function startChat(chatId: string) {
  // Use process.env.API_KEY (dynamic from dialog) or process.env.GEMINI_API_KEY (default)
  const apiKey = (process.env as any).API_KEY || process.env.GEMINI_API_KEY || "";
  const ai = new GoogleGenAI({ apiKey });

  return ai.chats.create({
    model: "gemini-3-flash-preview",
    config: {
      systemInstruction: SYSTEM_INSTRUCTION.replace("{{CHAT_ID}}", chatId),
      tools: [{ functionDeclarations: [registerUserFunction, getMoodleRemindersFunction, checkUserRegistrationFunction] }],
    },
  });
}

export async function handleToolCalls(response: GenerateContentResponse, chatId: string) {
  const functionCalls = response.functionCalls;
  if (!functionCalls) return null;

  const results = [];
  for (const call of functionCalls) {
    if (call.name === "registerUser") {
      const res = await callGAS("registerUser", { ...call.args, chatId });
      results.push({
        functionResponse: {
          name: call.name,
          response: res
        }
      });
    } else if (call.name === "checkUserRegistration") {
      const res = await callGAS("checkUserRegistration", { chatId });
      results.push({
        functionResponse: {
          name: call.name,
          response: res
        }
      });
    } else if (call.name === "getMoodleReminders") {
      const res = await callGAS("getMoodleReminders", call.args);
      results.push({
        functionResponse: {
          name: call.name,
          response: res
        }
      });
    }
  }
  return results;
}
