import React, { useEffect, useRef, useState } from 'react';
import { MessageSquareHeart, Send, X, Sparkles, Bot, Loader2 } from 'lucide-react';
import { ChatMessage, CurrencyCode, GeneratedTrip, RoomBooking, TravelExpense } from '../types';
import { generateLiveAIResponse } from '../data/chatbotEngine';

interface AIChatbotProps {
  activeTrip: GeneratedTrip | null;
  currency: CurrencyCode;
  bookings: RoomBooking[];
  expenses: TravelExpense[];
}

const QUICK_PROMPTS = [
  'How can I optimize my budget?',
  'Compare train, bus, airways & ships',
  'Suggest room shelters nearby',
  'Best local food & restaurants',
];

export const AIChatbot: React.FC<AIChatbotProps> = ({
  activeTrip,
  currency,
  bookings,
  expenses,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-ai',
      sender: 'ai',
      text: 'Hi! I am **Yatrivora AI**. Ask me about **any destination** (e.g., *"places in Ooty"*, *"restaurants in Jaipur"*, *"from Delhi to Manali"*) and I will fetch live details from the internet!',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen, isThinking]);

  const sendMessageText = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isThinking) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: now,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);

    try {
      const aiReplyText = await generateLiveAIResponse(trimmed, {
        activeTrip,
        currency,
        bookingsCount: bookings.length,
        bookings,
        expenses,
      });

      const aiMsg: ChatMessage = {
        id: `a-${Date.now() + 1}`,
        sender: 'ai',
        text: aiReplyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiMsg]);
    } finally {
      setIsThinking(false);
    }
  };

  const renderMessageFormatted = (text: string) => {
    const tokenRegex = /(\*\*.*?\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
    return text.split(tokenRegex).map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={idx}>{part.slice(2, -2)}</strong>;
      }
      const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (linkMatch) {
        return (
          <a
            key={idx}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1B6B5F] underline font-semibold hover:text-[#E05A47]"
          >
            {linkMatch[1]}
          </a>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessageText(input);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {isOpen && (
        <div className="mb-3 w-[calc(100vw-2.5rem)] sm:w-96 bg-white rounded-3xl shadow-2xl border border-[#0F1E1C]/15 overflow-hidden flex flex-col max-h-[75vh]">
          {/* Header */}
          <div className="bg-[#0F1E1C] text-white px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#E05A47] flex items-center justify-center">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <div>
                <h4 className="font-semibold text-sm flex items-center gap-1.5">
                  Yatrivora AI Assistant
                  <Sparkles className="w-3.5 h-3.5 text-[#F4C983]" />
                </h4>
                <p className="text-[11px] text-white/65">
                  {activeTrip ? `Context: ${activeTrip.destination}` : 'Ready for trip advice'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-full hover:bg-white/10 text-white/75 cursor-pointer"
              aria-label="Close AI chatbot"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF8F5]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.sender === 'user'
                      ? 'bg-[#0F1E1C] text-white rounded-br-sm'
                      : 'bg-white border border-[#0F1E1C]/10 text-[#0F1E1C] rounded-bl-sm shadow-2xs'
                  }`}
                >
                  {renderMessageFormatted(m.text)}
                </div>
                <span className="text-[10px] text-[#0F1E1C]/40 mt-1 px-1">
                  {m.timestamp}
                </span>
              </div>
            ))}

            {isThinking && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm bg-white border border-[#0F1E1C]/10 px-3.5 py-2.5 text-xs text-[#0F1E1C]/70 flex items-center gap-2 shadow-2xs">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E05A47]" />
                  Searching live places & map data...
                </div>
              </div>
            )}
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 py-2 bg-white border-t border-[#0F1E1C]/8 flex gap-1.5 overflow-x-auto">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessageText(q)}
                className="shrink-0 px-2.5 py-1 rounded-full bg-[#FAF8F5] hover:bg-[#E05A47]/10 border border-[#0F1E1C]/10 text-[11px] font-medium text-[#0F1E1C]/80 cursor-pointer transition-colors"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-[#0F1E1C]/10 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask AI about places, stays, fares..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF8F5] border border-[#0F1E1C]/12 text-xs focus:outline-none focus:ring-2 focus:ring-[#E05A47]/40"
            />
            <button
              type="submit"
              className="w-9 h-9 rounded-xl bg-[#E05A47] hover:bg-[#C84331] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        onClick={() => setIsOpen((v) => !v)}
        className="ml-auto flex items-center gap-2.5 px-4 py-3.5 rounded-full bg-[#0F1E1C] hover:bg-[#19302D] text-white shadow-xl shadow-[#0F1E1C]/25 border border-white/15 transition-all cursor-pointer"
      >
        <div className="w-7 h-7 rounded-full bg-[#E05A47] flex items-center justify-center">
          <MessageSquareHeart className="w-4 h-4 text-white" />
        </div>
        <span className="text-xs sm:text-sm font-semibold pr-1">
          {isOpen ? 'Hide Yatrivora AI' : 'Ask Yatrivora AI'}
        </span>
      </button>
    </div>
  );
};
