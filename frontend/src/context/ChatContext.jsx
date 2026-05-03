import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { chatApi } from '../api/endpoints';
import { useAuth } from './AuthContext';

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [quickQuestions, setQuickQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [language, setLanguageState] = useState(() => localStorage.getItem('agrisense-chat-language') || 'en');

  const setLanguage = useCallback((value) => {
    const key = user?.id ? `agrisense-chat-language-${user.id}` : 'agrisense-chat-language';
    localStorage.setItem(key, value);
    setLanguageState(value);
  }, [user?.id]);

  const refreshSessions = useCallback(async () => {
    if (!user) return;
    const response = await chatApi.sessions();
    setSessions(response);
    if (!activeSession && response.length) {
      setActiveSession(response[0]);
    }
  }, [activeSession, user]);

  const loadMessages = useCallback(async (session) => {
    if (!session) return;
    setActiveSession(session);
    const response = await chatApi.messages(session.id);
    setMessages(response.items);
    setQuickQuestions(response.items.length ? [] : quickQuestions);
  }, [quickQuestions]);

  const newSession = useCallback(async (nextLanguage = language) => {
    if (!user) return null;
    const response = await chatApi.createSession(nextLanguage);
    const session = {
      id: response.session_id,
      title: `Chat ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`,
      language: nextLanguage,
      created_at: new Date().toISOString(),
      last_message_at: new Date().toISOString(),
    };
    setSessions((items) => [session, ...items]);
    setActiveSession(session);
    setMessages([]);
    setQuickQuestions(response.quick_questions || []);
    return session;
  }, [language, user]);

  const ensureSession = useCallback(async () => activeSession || newSession(language), [activeSession, language, newSession]);

  const sendMessage = useCallback(async (content) => {
    const text = content.trim();
    if (!text || loading) return;
    let session = await ensureSession();
    if (!session) return;

    const optimistic = {
      id: `pending-${Date.now()}`,
      session_id: session.id,
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages((items) => [...items, optimistic]);
    setQuickQuestions([]);
    setLoading(true);
    try {
      const response = await chatApi.sendMessage(session.id, text);
      if (response.session_id !== session.id) {
        session = { ...session, id: response.session_id };
        setActiveSession(session);
      }
      const assistant = {
        id: response.message_id,
        session_id: response.session_id,
        role: 'assistant',
        content: response.content,
        created_at: new Date().toISOString(),
      };
      setMessages((items) => [...items.filter((item) => item.id !== optimistic.id), { ...optimistic, id: `user-${Date.now()}` }, assistant]);
      refreshSessions();
    } catch {
      const assistant = {
        id: `error-${Date.now()}`,
        session_id: session.id,
        role: 'assistant',
        content: 'AgriBot is busy, please try again',
        created_at: new Date().toISOString(),
      };
      setMessages((items) => [...items.filter((item) => item.id !== optimistic.id), { ...optimistic, id: `user-${Date.now()}` }, assistant]);
    } finally {
      setLoading(false);
    }
  }, [ensureSession, loading, refreshSessions]);

  const deleteSession = useCallback(async (sessionId) => {
    await chatApi.deleteSession(sessionId);
    setSessions((items) => items.filter((item) => item.id !== sessionId));
    if (activeSession?.id === sessionId) {
      setActiveSession(null);
      setMessages([]);
      setQuickQuestions([]);
    }
  }, [activeSession]);

  useEffect(() => {
    if (user) {
      setLanguageState(localStorage.getItem(`agrisense-chat-language-${user.id}`) || 'en');
      refreshSessions().catch(() => {});
    } else {
      setSessions([]);
      setActiveSession(null);
      setMessages([]);
      setQuickQuestions([]);
    }
  }, [refreshSessions, user]);

  useEffect(() => {
    if (activeSession) {
      loadMessages(activeSession).catch(() => {});
    }
  }, [activeSession?.id]);

  const value = useMemo(
    () => ({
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
    }),
    [sessions, activeSession, messages, quickQuestions, language, setLanguage, loading, sendMessage, newSession, deleteSession, loadMessages],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used inside ChatProvider');
  }
  return context;
}
