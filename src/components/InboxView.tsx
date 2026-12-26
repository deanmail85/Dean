import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MessageSquare, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  markConversationRead,
  replyInConversation,
  subscribeConversationMessages,
} from '../services/firestoreService';
import {
  ChatMessageItem,
  ConversationThread,
  CurrencyCode,
  LanguageCode,
} from '../types/marketplace';
import {
  formatMessageClock,
  formatPrice,
  formatRelativeTime,
  getInitials,
  isConversationUnread,
} from '../utils/validation';

interface InboxViewProps {
  lang: LanguageCode;
  currency: CurrencyCode;
  threads: ConversationThread[];
  loadingThreads: boolean;
  initialConversationId: string | null;
  onRequireAuth: () => void;
}

export function InboxView({
  lang,
  currency,
  threads,
  loadingThreads,
  initialConversationId,
  onRequireAuth,
}: InboxViewProps) {
  const { user, profile } = useAuth();
  const isAr = lang === 'ar';

  const [selectedId, setSelectedId] = useState<string | null>(initialConversationId);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const lastMarkedKeyRef = useRef<string>('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user) {
      setSelectedId(null);
      setMessages([]);
      return;
    }
    if (initialConversationId && threads.some((t) => t.id === initialConversationId)) {
      setSelectedId(initialConversationId);
    } else if (threads.length > 0 && (!selectedId || !threads.some((t) => t.id === selectedId))) {
      setSelectedId(threads[0].id);
    }
  }, [user, threads, initialConversationId, selectedId]);

  const selectedThread = threads.find((t) => t.id === selectedId) || null;

  useEffect(() => {
    if (!user || !selectedId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeConversationMessages(selectedId, (items) => {
      setMessages(items);
    });
    return unsub;
  }, [user, selectedId]);

  // Mark currently open thread as read when unread (skip no-op writes)
  useEffect(() => {
    if (!user || !selectedThread) return;
    if (!isConversationUnread(selectedThread, user.uid)) return;

    const markKey = `${selectedThread.id}:${selectedThread.updatedAtMs}`;
    if (lastMarkedKeyRef.current === markKey) return;
    lastMarkedKeyRef.current = markKey;

    const role = selectedThread.buyerId === user.uid ? 'buyer' : 'seller';
    void markConversationRead(selectedThread.id, role).catch((err) =>
      console.error('Could not mark conversation as read:', err)
    );
  }, [user, selectedThread]);

  // Scroll to newest message when messages load or update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedThread) return;
    const text = replyText.trim();
    if (!text) return;

    setSending(true);
    try {
      await replyInConversation({
        conversationId: selectedThread.id,
        senderId: user.uid,
        senderName: profile?.displayName || user.displayName || 'Member',
        senderRole: selectedThread.buyerId === user.uid ? 'buyer' : 'seller',
        text,
      });
      setReplyText('');
    } finally {
      setSending(false);
    }
  };

  if (!user) {
    return (
      <section className="max-w-3xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center mx-auto">
          <MessageSquare className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          {isAr ? 'رسائلك مع البائعين والمشترين' : 'Your Marketplace Inbox'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          {isAr
            ? 'سجّل الدخول أو أنشئ حساباً جديداً لتبادل الرسائل والاتفاق على موعد التسليم المباشر.'
            : 'Create an account or sign in to chat with sellers, negotiate prices, and arrange hand-to-hand pickup.'}
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
        >
          {isAr ? 'إنشاء حساب / تسجيل الدخول' : 'Create Account or Sign In'}
        </button>
      </section>
    );
  }

  return (
    <section className="max-w-5xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
        {isAr ? 'الرسائل' : 'Inbox'}
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden min-h-[480px]">
        {/* Thread list */}
        <div className="md:col-span-4 border-b md:border-b-0 md:border-e border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {loadingThreads ? (
            <div className="p-8 text-center text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin mx-auto text-emerald-600" />
            </div>
          ) : threads.length === 0 ? (
            <div className="p-8 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {isAr ? 'لا توجد محادثات بعد' : 'No conversations yet'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAr
                  ? 'افتح أي إعلان وأرسل رسالة للبائع لبدء محادثة.'
                  : 'Open any listing and send a message to start chatting.'}
              </p>
            </div>
          ) : (
            threads.map((thread) => {
              const otherName =
                thread.buyerId === user.uid ? thread.sellerName : thread.buyerName;
              const active = thread.id === selectedId;
              const unread = isConversationUnread(thread, user.uid);
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => setSelectedId(thread.id)}
                  className={`w-full text-start p-4 transition-colors flex items-start gap-3 ${
                    active
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-slate-900 dark:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {getInitials(otherName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-sm truncate ${
                          unread
                            ? 'font-bold text-slate-950 dark:text-white'
                            : 'font-semibold text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {otherName}
                      </p>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        {formatRelativeTime(thread.updatedAtMs, lang)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
                      {thread.listingTitle} ·{' '}
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatPrice(thread.listingPriceUsd, currency, lang)}
                      </span>
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <p
                        className={`text-xs truncate ${
                          unread
                            ? 'font-semibold text-slate-800 dark:text-slate-200'
                            : 'text-slate-500 dark:text-slate-500'
                        }`}
                      >
                        {thread.lastMessage}
                      </p>
                      {unread && (
                        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                          {isAr ? 'جديد' : 'New'}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Message view */}
        <div className="md:col-span-8 flex flex-col">
          {selectedThread ? (
            <>
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {selectedThread.buyerId === user.uid
                      ? selectedThread.sellerName
                      : selectedThread.buyerName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedThread.listingTitle} ·{' '}
                    {formatPrice(selectedThread.listingPriceUsd, currency, lang)}
                  </p>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  {formatRelativeTime(selectedThread.updatedAtMs, lang)}
                </span>
              </div>

              <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px]">
                {messages.map((msg) => {
                  const mine = msg.senderId === user.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm space-y-1 ${
                          mine
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        <p className="leading-relaxed">{msg.text}</p>
                        <p
                          className={`text-[11px] tabular-nums ${
                            mine
                              ? 'text-emerald-100/90 text-end'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {formatMessageClock(msg.createdAtMs, lang)}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={handleReply}
                className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
              >
                <label htmlFor="inbox-reply" className="sr-only">
                  {isAr ? 'اكتب رسالة' : 'Write a reply'}
                </label>
                <input
                  id="inbox-reply"
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={isAr ? 'اكتب رسالتك هنا...' : 'Write a message...'}
                  className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <button
                  type="submit"
                  disabled={sending}
                  aria-label={isAr ? 'إرسال الرسالة' : 'Send message'}
                  className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">{isAr ? 'إرسال' : 'Send'}</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
              {isAr ? 'اختر محادثة لعرض الرسائل' : 'Select a conversation to view messages'}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
