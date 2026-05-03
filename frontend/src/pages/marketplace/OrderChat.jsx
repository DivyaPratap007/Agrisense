import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Send } from 'lucide-react';
import { marketplaceApi } from '../../api/endpoints';
import { useToast } from '../../context/ToastContext';

export default function OrderChat() {
  const { id } = useParams();
  const [messages, setMessages] = useState([]);
  const [content, setContent] = useState('');
  const { pushToast } = useToast();
  const bottomRef = useRef(null);

  const load = async () => {
    try {
      const data = await marketplaceApi.messages(id);
      setMessages(data);
    } catch (error) {
      pushToast(error.message, 'error');
    }
  };

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 5000);
    return () => window.clearInterval(timer);
  }, [id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async () => {
    if (!content.trim()) return;
    try {
      const message = await marketplaceApi.sendMessage(id, content.trim());
      setMessages((current) => [...current, message]);
      setContent('');
    } catch (error) {
      pushToast(error.message, 'error');
    }
  };

  return (
    <main className="mx-auto flex h-[calc(100vh-4rem)] max-w-4xl flex-col px-4 py-6">
      <h1 className="text-3xl font-extrabold">Order #{id} Chat</h1>
      <section className="panel mt-5 flex min-h-0 flex-1 flex-col rounded-md">
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((message) => (
            <article key={message.id} className="rounded-md bg-slate-100 p-3 dark:bg-white/10">
              <div className="flex justify-between gap-3 text-xs font-bold text-slate-500">
                <span>{message.sender?.name}</span>
                <span>{new Date(message.created_at).toLocaleString()}</span>
              </div>
              <p className="mt-2">{message.content}</p>
            </article>
          ))}
          <div ref={bottomRef} />
        </div>
        <div className="flex gap-2 border-t border-black/10 p-3 dark:border-white/10">
          <input className="field" value={content} onChange={(event) => setContent(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && send()} />
          <button className="btn-primary h-11 px-3" onClick={send}>
            <Send className="h-4 w-4" />
            Send
          </button>
        </div>
      </section>
    </main>
  );
}
