import React, { useEffect, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { MessageCircle, Plus, Send, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';

function timeLabel(value) {
  return new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 rounded-md bg-white px-3 py-2 shadow-sm dark:bg-[#101813]">
      <span className="h-2 w-2 animate-bounce rounded-full bg-forest [animation-delay:-0.2s]" />
      <span className="h-2 w-2 animate-bounce rounded-full bg-forest [animation-delay:-0.1s]" />
      <span className="h-2 w-2 animate-bounce rounded-full bg-forest" />
    </div>
  );
}

export default function ChatBot() {
  const { user } = useAuth();
  const {
    sessions,
    activeSession,
    messages,
    quickQuestions,
    language,
    setLanguage,
    loading,
    sendMessage,
    newSession,
    deleteSession,
    loadMessages,
  } = useChat();
  const [open, setOpen] = useState(false);
  const [showSessions, setShowSessions] = useState(false);
  const [draft, setDraft] = useState('');
  const [unread, setUnread] = useState(0);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (!open && messages.at(-1)?.role === 'assistant') {
      setUnread((count) => count + 1);
    }
  }, [messages, open]);

  useEffect(() => {
    if (open) setUnread(0);
  }, [open]);

  useEffect(() => {
    const handler = (event) => {
      setOpen(true);
      setDraft(event.detail || '');
    };
    window.addEventListener('agrisense-chat-prefill', handler);
    return () => window.removeEventListener('agrisense-chat-prefill', handler);
  }, []);

  if (!user) return null;

  const submit = async (value = draft) => {
    const text = value.trim();
    if (!text || loading) return;
    setDraft('');
    await sendMessage(text);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const switchLanguage = async (nextLanguage) => {
    setLanguage(nextLanguage);
    await newSession(nextLanguage);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      <div
        className={`mb-4 h-[520px] w-[calc(100vw-2.5rem)] max-w-[360px] overflow-hidden rounded-md border border-black/10 bg-[#f6f8f4] shadow-soft transition-all duration-300 dark:border-white/10 dark:bg-[#101813] ${
          open ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'
        }`}
        style={{ fontFamily: language === 'hi' ? "'Noto Sans Devanagari', 'DM Sans', sans-serif" : undefined }}
      >
        <header className="flex h-14 items-center justify-between border-b border-black/10 bg-white px-4 dark:border-white/10 dark:bg-white/10">
          <button className="text-left" onClick={() => setShowSessions((value) => !value)}>
            <span className="flex items-center gap-2 font-extrabold">
              AgriBot <span className="h-2.5 w-2.5 rounded-full bg-leaf" />
            </span>
            <span className="block max-w-40 truncate text-xs font-semibold text-slate-500 dark:text-slate-300">
              {activeSession?.title || 'Ready to help'}
            </span>
          </button>
          <div className="flex items-center gap-1">
            {['en', 'hi'].map((item) => (
              <button
                key={item}
                className={`rounded-md px-2 py-1 text-xs font-extrabold ${
                  language === item ? 'bg-forest text-white' : 'text-slate-500 hover:bg-forest/5 dark:text-slate-200 dark:hover:bg-white/10'
                }`}
                onClick={() => switchLanguage(item)}
              >
                {item.toUpperCase()}
              </button>
            ))}
            <button className="grid h-8 w-8 place-items-center rounded-md hover:bg-forest/5 dark:hover:bg-white/10" onClick={() => newSession(language)} aria-label="New chat">
              <Plus className="h-4 w-4" />
            </button>
            <button className="grid h-8 w-8 place-items-center rounded-md hover:bg-forest/5 dark:hover:bg-white/10" onClick={() => setOpen(false)} aria-label="Close chat">
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="relative h-[466px]">
          <aside
            className={`absolute inset-y-0 left-0 z-10 w-64 border-r border-black/10 bg-white p-3 transition-transform duration-300 dark:border-white/10 dark:bg-[#101813] ${
              showSessions ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <p className="mb-3 text-sm font-extrabold">Chats</p>
            <div className="space-y-2">
              {sessions.map((session) => (
                <div key={session.id} className="flex items-center gap-2 rounded-md border border-black/10 p-2 dark:border-white/10">
                  <button className="min-w-0 flex-1 text-left" onClick={() => { loadMessages(session); setShowSessions(false); }}>
                    <p className="truncate text-sm font-bold">{session.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-300">{new Date(session.last_message_at).toLocaleDateString('en-IN')}</p>
                  </button>
                  <button className="grid h-8 w-8 place-items-center rounded-md text-red-600 hover:bg-red-50" onClick={() => deleteSession(session.id)} aria-label="Delete chat">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {!sessions.length && <p className="text-sm text-slate-500 dark:text-slate-300">No chats yet.</p>}
            </div>
          </aside>

          <div className="flex h-full flex-col">
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {!messages.length && quickQuestions.length ? (
                <div className="space-y-2">
                  {quickQuestions.map((question) => (
                    <button
                      key={question}
                      className="rounded-full border border-forest/20 bg-white px-3 py-2 text-left text-sm font-bold text-forest shadow-sm transition hover:bg-forest/5 dark:border-white/10 dark:bg-white/10 dark:text-white"
                      onClick={() => submit(question)}
                    >
                      {question}
                    </button>
                  ))}
                </div>
              ) : null}

              {messages.map((message) => {
                const isUser = message.role === 'user';
                const clean = DOMPurify.sanitize(message.content);
                return (
                  <div key={message.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[82%] ${isUser ? 'text-right' : 'text-left'}`}>
                      <div className="flex items-start gap-2">
                        {!isUser && <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest text-xs font-extrabold text-white">A</span>}
                        <div
                          className={`rounded-md px-3 py-2 text-sm leading-relaxed ${
                            isUser ? 'bg-forest text-white' : 'bg-white text-slate-800 shadow-sm dark:bg-white/10 dark:text-white'
                          }`}
                          dangerouslySetInnerHTML={{ __html: clean }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{timeLabel(message.created_at)}</p>
                    </div>
                  </div>
                );
              })}
              {loading && <TypingIndicator />}
              <div ref={bottomRef} />
            </div>

            <div className="border-t border-black/10 bg-white p-3 dark:border-white/10 dark:bg-white/10">
              <div className="flex items-end gap-2">
                <textarea
                  className="max-h-24 min-h-11 flex-1 resize-none rounded-md border border-black/10 bg-white px-3 py-2 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/20 dark:border-white/10 dark:bg-[#101813]"
                  rows={1}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={language === 'hi' ? 'अपना सवाल लिखें...' : 'Ask AgriBot...'}
                />
                <button className="btn-primary h-11 px-3" disabled={loading || !draft.trim()} onClick={() => submit()} aria-label="Send message">
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <button
        className="relative grid h-[52px] w-[52px] place-items-center rounded-full bg-forest text-white shadow-soft transition hover:bg-[#123524]"
        onClick={() => setOpen((value) => !value)}
        aria-label="Open AgriBot"
      >
        <MessageCircle className="h-6 w-6" />
        {unread ? <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-xs font-extrabold">{unread}</span> : null}
      </button>
    </div>
  );
}
