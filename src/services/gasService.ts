import { GoogleGenAI, Type, FunctionDeclaration } from "@google/genai";

const getGASUrl = () => {
  return (import.meta as any).env?.VITE_GAS_WEB_APP_URL || process.env.VITE_GAS_WEB_APP_URL || "";
};

export const registerUserFunction: FunctionDeclaration = {
  name: "registerUser",
  parameters: {
    type: Type.OBJECT,
    description: "Registers a new user with their name and email in the system (Google Sheets).",
    properties: {
      nis: { type: Type.STRING, description: "The student's ID number (NIS)." },
      name: { type: Type.STRING, description: "The user's full name." },
      email: { type: Type.STRING, description: "The user's email address." },
      chatId: { type: Type.STRING, description: "The unique chat session ID." },
    },
    required: ["nis", "name", "email", "chatId"],
  },
};

export const getMoodleRemindersFunction: FunctionDeclaration = {
  name: "getMoodleReminders",
  parameters: {
    type: Type.OBJECT,
    description: "Fetches upcoming tasks, assignments, or exams from Moodle for the registered user.",
    properties: {
      email: { type: Type.STRING, description: "The user's registered email address." },
    },
    required: ["email"],
  },
};

export const checkUserRegistrationFunction: FunctionDeclaration = {
  name: "checkUserRegistration",
  parameters: {
    type: Type.OBJECT,
    description: "Checks if the user is already registered in the system using their unique chatId.",
    properties: {
      chatId: { type: Type.STRING, description: "The unique chat session ID." },
    },
    required: ["chatId"],
  },
};

export async function callGAS(action: string, data: any) {
  const gasUrl = getGASUrl();
  if (!gasUrl) {
    return { error: "GAS Web App URL not configured." };
  }

  try {
    const response = await fetch("/api/gas-proxy", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ 
        url: gasUrl,
        payload: { action, ...data }
      }),
    });
    
    if (!response.ok) {
      throw new Error("Server proxy error");
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Error calling GAS proxy:", error);
    return { error: "Gagal terhubung ke layanan integrasi EduRemind." };
  }
}
