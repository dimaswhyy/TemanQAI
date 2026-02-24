import React, { useState, useEffect, useRef } from 'react';
import { Send, User, Bot, Loader2, Calendar, BookOpen, Settings } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import Markdown from 'react-markdown';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { startChat, handleToolCalls } from '../services/geminiService';

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
}

export default function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(true);
  const [chatId] = useState(() => {
    const saved = localStorage.getItem('edu_remind_chat_id');
    if (saved) return saved;
    const newId = uuidv4();
    localStorage.setItem('edu_remind_chat_id', newId);
    return newId;
  });
  
  const chatRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio) {
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasApiKey(selected);
      }
    };
    checkKey();
  }, []);

  const handleSelectKey = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      setHasApiKey(true);
      // Re-initialize chat with new key
      chatRef.current = await startChat(chatId);
    }
  };

  useEffect(() => {
    const initChat = async () => {
      chatRef.current = await startChat(chatId);
    };
    initChat();
  }, [chatId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: Message = {
      id: uuidv4(),
      role: 'user',
      text: input,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      if (!chatRef.current) {
        chatRef.current = await startChat(chatId);
      }

      let response = await chatRef.current.sendMessage({ message: input });
      
      // Handle potential tool calls
      let toolResults = await handleToolCalls(response, chatId);
      
      // Loop to handle multiple tool calls if the model requests more after receiving results
      while (toolResults && toolResults.length > 0) {
        response = await chatRef.current.sendMessage({ 
          message: toolResults 
        });
        toolResults = await handleToolCalls(response, chatId);
      }

      const modelMsg: Message = {
        id: uuidv4(),
        role: 'model',
        text: response.text || "I'm sorry, I couldn't process that.",
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, modelMsg]);
    } catch (error: any) {
      console.error("Chat error:", error);
      let errorMessage = "Sorry, I encountered an error. Please try again.";
      
      const errorStr = JSON.stringify(error);
      if (errorStr.includes("RESOURCE_EXHAUSTED") || errorStr.includes("429") || error.message?.includes("quota")) {
        errorMessage = "⚠️ **Quota limit reached.**\n\nThe shared API key for this app has reached its limit. To continue chatting, please click the **'Connect My API Key'** button below. You will need a Google Cloud project with the Gemini API enabled.";
        setHasApiKey(false);
      }

      setMessages(prev => [...prev, {
        id: uuidv4(),
        role: 'model',
        text: errorMessage,
        timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#131314] text-[#e3e3e3] font-sans">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#2d2d2d] bg-[#1e1f20]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
            <Bot size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">TemanQ AI</h1>
            <p className="text-xs text-[#9e9e9e] font-mono">ID: {chatId.slice(0, 8)}...</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button className="p-2 hover:bg-[#2d2d2d] rounded-full transition-colors">
            <Calendar size={20} className="text-[#9e9e9e]" />
          </button>
          <button className="p-2 hover:bg-[#2d2d2d] rounded-full transition-colors">
            <BookOpen size={20} className="text-[#9e9e9e]" />
          </button>
          <button className="p-2 hover:bg-[#2d2d2d] rounded-full transition-colors">
            <Settings size={20} className="text-[#9e9e9e]" />
          </button>
        </div>
      </header>

      {/* Chat Area */}
      <main 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 scroll-smooth"
      >
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-6 max-w-2xl mx-auto">
            <div className="w-20 h-20 bg-[#1e1f20] rounded-3xl flex items-center justify-center shadow-2xl border border-[#2d2d2d]">
              <Bot size={40} className="text-blue-400" />
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-bold text-white">Hello! I'm TemanQ</h2>
              <p className="text-[#9e9e9e] text-lg">
                I can help you manage your Moodle tasks, remind you of exams, and answer your questions.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full mt-8">
              {[
                "Halo! Aku mau daftar",
                "Apa saja deadline tugas terdekat?",
                "Ada kegiatan apa di Moodle besok?",
                "Cek tugas kursus Matematika"
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => setInput(suggestion)}
                  className="p-4 bg-[#1e1f20] hover:bg-[#2d2d2d] border border-[#2d2d2d] rounded-xl text-left text-sm transition-all hover:scale-[1.02]"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              "flex gap-4 max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-2 duration-300",
              msg.role === 'user' ? "flex-row-reverse" : "flex-row"
            )}
          >
            <div className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
              msg.role === 'user' ? "bg-blue-600" : "bg-[#1e1f20] border border-[#2d2d2d]"
            )}>
              {msg.role === 'user' ? <User size={16} /> : <Bot size={16} className="text-blue-400" />}
            </div>
            <div className={cn(
              "flex flex-col space-y-1",
              msg.role === 'user' ? "items-end" : "items-start"
            )}>
              <div className={cn(
                "px-4 py-3 rounded-2xl text-[15px] leading-relaxed",
                msg.role === 'user' 
                  ? "bg-[#2d2d2d] text-white rounded-tr-none" 
                  : "bg-transparent text-[#e3e3e3] prose prose-invert max-w-none"
              )}>
                {msg.role === 'user' ? (
                  msg.text
                ) : (
                  <div className="space-y-4">
                    <Markdown>{msg.text}</Markdown>
                    {msg.text.includes("Quota limit reached") && (
                      <button 
                        onClick={handleSelectKey}
                        className="mt-2 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-2"
                      >
                        <Settings size={14} />
                        Connect My API Key
                      </button>
                    )}
                  </div>
                )}
              </div>
              <span className="text-[10px] text-[#757575] px-1">
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-4 max-w-4xl mx-auto">
            <div className="w-8 h-8 rounded-full bg-[#1e1f20] border border-[#2d2d2d] flex items-center justify-center shrink-0">
              <Bot size={16} className="text-blue-400" />
            </div>
            <div className="flex items-center gap-2 text-[#9e9e9e]">
              <Loader2 size={16} className="animate-spin" />
              <span className="text-sm italic">Thinking...</span>
            </div>
          </div>
        )}
      </main>

      {/* Input Area */}
      <footer className="p-4 md:p-6 bg-[#131314]">
        <div className="max-w-4xl mx-auto relative">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Ask EduRemind anything..."
            className="w-full bg-[#1e1f20] text-white rounded-3xl py-4 pl-6 pr-14 border border-[#2d2d2d] focus:border-blue-500 focus:outline-none resize-none transition-all placeholder-[#757575]"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-blue-600 hover:bg-blue-500 disabled:bg-[#2d2d2d] disabled:text-[#757575] text-white rounded-full transition-all"
          >
            <Send size={20} />
          </button>
        </div>
        <p className="text-center text-[10px] text-[#757575] mt-4">
          TemanQ AI can make mistakes. Check important info. Integrated with Moodle & Google Sheets. Powered by Std. Golden Hour
        </p>
      </footer>
    </div>
  );
}
