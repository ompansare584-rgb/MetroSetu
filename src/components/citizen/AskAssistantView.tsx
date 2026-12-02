import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Loader2, MapPin, MessageSquare, RotateCcw } from 'lucide-react';
import { PUNE_METRO_STATIONS, UI_COPY } from '../../data/puneMetroData';
import { ChatMessage, LanguageCode } from '../../types/metro';

interface AskAssistantViewProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
}

export const AskAssistantView: React.FC<AskAssistantViewProps> = ({
  language,
  onLanguageChange,
  initialPrompt,
  onConsumeInitialPrompt,
}) => {
  const copy = UI_COPY[language];
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [stationFocus, setStationFocus] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const sentInitialRef = useRef<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      language,
      timestamp: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language,
          stationFocus,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Could not reach MetroSetu assistant.');
      }

      const assistantMsg: ChatMessage = {
        id: `m_${Date.now()}`,
        role: 'model',
        text: data.reply,
        language,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error. Please retry.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim() && sentInitialRef.current !== initialPrompt) {
      sentInitialRef.current = initialPrompt;
      void sendMessage(initialPrompt);
      onConsumeInitialPrompt?.();
    }
  }, [initialPrompt]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 pb-28 sm:pb-10">
      {/* Assistant Header Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#102B4E]">{copy.askTitle}</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{copy.askSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Language Switcher */}
          <div className="flex items-center bg-[#F3F6FA] p-1 rounded-xl border border-slate-200">
            {(['en', 'hi', 'mr'] as LanguageCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onLanguageChange(code)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  language === code
                    ? 'bg-[#102B4E] text-white'
                    : 'text-slate-600 hover:text-[#102B4E]'
                }`}
              >
                {code === 'en' ? 'English' : code === 'hi' ? 'हिन्दी' : 'मराठी'}
              </button>
            ))}
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setErrorMsg(null);
              }}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:text-[#102B4E] hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Chat
            </button>
          )}
        </div>
      </div>

      {/* Optional Station Context Selector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 mb-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-700 shrink-0">
          <MapPin className="w-4 h-4 text-[#2563EB]" />
          <span>Station context (optional):</span>
        </div>
        <select
          value={stationFocus}
          onChange={(e) => setStationFocus(e.target.value)}
          aria-label="Filter assistant context by station"
          className="flex-1 min-h-[44px] px-3 py-2 bg-[#F3F6FA] border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
        >
          <option value="">All Pune Metro Stations (Purple & Aqua Line)</option>
          {PUNE_METRO_STATIONS.map((s) => (
            <option key={s.id} value={s.name}>
              {s.name} — {s.line} ({s.stationType})
            </option>
          ))}
        </select>
      </div>

      {/* Conversation Container */}
      <div className="bg-white border border-slate-200 rounded-2xl flex flex-col min-h-[420px] max-h-[60vh]">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="py-4">
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-9 h-9 rounded-xl bg-[#102B4E] text-white flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#102B4E]">Verified Station Guide</p>
                  <p className="text-xs text-slate-500">
                    English · हिन्दी · मराठी
                  </p>
                </div>
              </div>
              <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                Ask about lifts, wheelchairs, Civil Court interchange routes, operating hours, Smart Card ticketing, or feeder buses across Pune Metro stations.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {copy.suggestedPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="text-left p-3.5 rounded-xl bg-[#F3F6FA] hover:bg-blue-50 border border-slate-200 hover:border-[#2563EB]/40 text-xs sm:text-sm text-slate-800 transition-colors min-h-[48px]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#F3F6FA] text-slate-800 border border-slate-200'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-[#F3F6FA] border border-slate-200 rounded-2xl px-4 py-3 inline-flex items-center gap-2 text-sm text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                <span>Checking verified Pune Metro guide...</span>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700">
              {errorMsg}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="border-t border-slate-200 p-3 sm:p-4 flex items-center gap-2.5 bg-white rounded-b-2xl"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={copy.askPlaceholder}
            maxLength={1500}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F3F6FA] border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            aria-label="Send question"
            className="min-h-[44px] min-w-[44px] px-4 py-2.5 rounded-xl bg-[#2563EB] text-white font-medium text-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowUp className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
