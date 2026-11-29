import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  X, 
  Minus, 
  Send, 
  Bot, 
  RotateCcw, 
  GripHorizontal, 
  EyeOff, 
  Move, 
  MessageSquare, 
  ExternalLink, 
  ChevronRight, 
  Check,
  Brain,
  Edit3,
  CheckCircle2,
  Loader2,
  Settings,
  History,
  Bookmark,
  Trash2,
  Package,
  Sliders
} from 'lucide-react';
import { auth, db } from '../lib/firebase';
import { doc, getDoc, collection, query, where, limit, getDocs } from 'firebase/firestore';
import { submitInChatTrainingPair } from '../lib/aiTraining';
import { 
  loadAiChatMemory, 
  recordConversationSnippet, 
  updateUserAiPreferences, 
  resetAiChatMemory 
} from '../lib/aiMemoryService';
import { 
  fetchUserChatTurns, 
  saveUserChatMessage, 
  saveAssistantChatReply, 
  clearUserChatHistory 
} from '../lib/chatHistoryService';
import { AiChatMemory, OrderStatusContext } from '../types/aiMemory';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  isOrderLookup?: boolean;
}

interface AiChatWidgetProps {
  onNavigate?: (pageId: string) => void;
  defaultOpen?: boolean;
}

const INITIAL_SUGGESTIONS = [
  { label: '🎁 Gift Finder Under $40', query: 'What are your best gifts for an adventurer under $40?' },
  { label: '🎲 Dungeon Master Gifts', query: 'What do you recommend as an epic gift for a D&D Dungeon Master?' },
  { label: '🎨 Young Artist Designs', query: 'Tell me about the Young Artists Collection and which designs are available.' },
  { label: '📜 Status of My Order', query: 'What is the status of my previous order?' },
  { label: '📦 Shipping & Delivery', query: 'How long does shipping take and is it free?' },
  { label: '📏 Sizing & Fit Guide', query: 'How do your hoodies and graphic tees fit?' },
  { label: '🛡️ 30-Day Guarantee', query: 'What is the 30-Day Realm Guarantee?' }
];

export default function AiChatWidget({ onNavigate, defaultOpen = false }: AiChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [isDismissed, setIsDismissed] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: "Hail traveler! I am the **Forge Scribe AI**, your personal artisan guide. Ask me anything about our mythic hoodies, sizing, delivery speeds, or tracking an order!",
      timestamp: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);

  // In-chat teaching state
  const [teachingMsgId, setTeachingMsgId] = useState<string | null>(null);
  const [teachPrompt, setTeachPrompt] = useState<string>('');
  const [teachReply, setTeachReply] = useState<string>('');
  const [isTeaching, setIsTeaching] = useState<boolean>(false);
  const [teachSuccessMsgId, setTeachSuccessMsgId] = useState<string | null>(null);

  // Firestore Cross-Session AI Memory & Preferences
  const [aiMemory, setAiMemory] = useState<AiChatMemory | null>(null);
  const [showMemoryPanel, setShowMemoryPanel] = useState<boolean>(false);
  const [isClearingMemory, setIsClearingMemory] = useState<boolean>(false);
  const [prefSaveStatus, setPrefSaveStatus] = useState<string | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState<boolean>(false);
  const [historyCount, setHistoryCount] = useState<number>(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load persistent AI memory and fetch last 5-10 conversation turns from Firestore on mount & auth change
  useEffect(() => {
    let isMounted = true;

    // Helper to fetch the current user's last 5-10 conversation turns from Firestore using their uid
    const loadUserChatHistoryTurns = async (uid: string) => {
      try {
        const turns = await fetchUserChatTurns(uid, 8); // 8 turns (5-10 turns range)
        if (turns && turns.length > 0 && isMounted) {
          setMessages((prev) => {
            const initialWelcome = prev.find(m => m.id === 'welcome') || {
              id: 'welcome',
              role: 'assistant',
              text: "Hail traveler! I am the **Forge Scribe AI**, your personal artisan guide. Ask me anything about our mythic hoodies, sizing, delivery speeds, or tracking an order!",
              timestamp: new Date()
            };
            const existingIds = new Set(prev.map(m => m.id));
            const newTurns = turns.filter(t => !existingIds.has(t.id) && t.id !== 'welcome');
            if (newTurns.length === 0) return prev;
            return [initialWelcome, ...turns];
          });
          setHistoryCount(turns.length);
          setHistoryLoaded(true);
        }
      } catch (err) {
        console.warn("Could not fetch user conversation turns from Firestore:", err);
      }
    };

    loadAiChatMemory().then((mem) => {
      if (isMounted) setAiMemory(mem);
    });

    if (auth.currentUser?.uid) {
      loadUserChatHistoryTurns(auth.currentUser.uid);
    }

    const unsubscribeAuth = auth.onAuthStateChanged((user) => {
      loadAiChatMemory().then((mem) => {
        if (isMounted) setAiMemory(mem);
      });
      if (user?.uid) {
        loadUserChatHistoryTurns(user.uid);
      }
    });

    const handleMemoryEvent = (e: any) => {
      if (e.detail && isMounted) {
        setAiMemory(e.detail);
      }
    };
    window.addEventListener('fantasy_forge_ai_memory_updated', handleMemoryEvent);

    return () => {
      isMounted = false;
      unsubscribeAuth();
      window.removeEventListener('fantasy_forge_ai_memory_updated', handleMemoryEvent);
    };
  }, []);

  const handleUpdatePrefSize = async (size: string) => {
    try {
      setPrefSaveStatus('Saving...');
      const updated = await updateUserAiPreferences({ hoodieSize: size, topSize: size });
      setAiMemory(updated);
      setPrefSaveStatus(`Saved size ${size}`);
      setTimeout(() => setPrefSaveStatus(null), 2500);
    } catch (err) {
      console.warn("Failed updating size preference:", err);
      setPrefSaveStatus(null);
    }
  };

  const handleUpdatePrefFit = async (fit: string) => {
    try {
      setPrefSaveStatus('Saving...');
      const updated = await updateUserAiPreferences({ fitPreference: fit });
      setAiMemory(updated);
      setPrefSaveStatus(`Saved fit preference`);
      setTimeout(() => setPrefSaveStatus(null), 2500);
    } catch (err) {
      console.warn("Failed updating fit preference:", err);
      setPrefSaveStatus(null);
    }
  };

  const handleClearMemory = async () => {
    if (window.confirm("Clear all remembered conversation history, chat_history turns, and order preferences from Firestore?")) {
      setIsClearingMemory(true);
      try {
        const reset = await resetAiChatMemory();
        setAiMemory(reset);
        if (auth.currentUser?.uid) {
          await clearUserChatHistory(auth.currentUser.uid);
        }
        setMessages([
          {
            id: 'welcome',
            role: 'assistant',
            text: "Hail traveler! I am the **Forge Scribe AI**, your personal artisan guide. Ask me anything about our mythic hoodies, sizing, delivery speeds, or tracking an order!",
            timestamp: new Date()
          }
        ]);
        setHistoryLoaded(false);
        setHistoryCount(0);
      } catch (err) {
        console.warn("Failed clearing memory:", err);
      } finally {
        setIsClearingMemory(false);
      }
    }
  };

  // Auto-scroll messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isLoading]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setHasUnread(false);
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Listen for global custom event to open chat (e.g. from footer link or customer support button)
  useEffect(() => {
    const handleOpenChat = () => {
      setIsDismissed(false);
      setIsOpen(true);
    };
    window.addEventListener('open-forge-scribe-chat', handleOpenChat);
    return () => window.removeEventListener('open-forge-scribe-chat', handleOpenChat);
  }, []);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading) return;

    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      role: 'user',
      text,
      timestamp: new Date()
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!textToSend) setInputValue('');
    setIsLoading(true);

    // Persist new user message as a document in chat_history sub-collection keyed by user's UID
    let userMsgDocId: string | null = null;
    const currentUser = auth.currentUser;
    if (currentUser?.uid) {
      saveUserChatMessage(currentUser.uid, text).then((docId) => {
        userMsgDocId = docId;
      }).catch((saveErr) => {
        console.warn("Notice: could not save message to chat_history sub-collection:", saveErr);
      });
    }

    try {
      // Gather customer context if authenticated
      const user = auth.currentUser;
      let customerContext: any = {
        isAuthenticated: !!user,
        email: user?.email || undefined,
        displayName: user?.displayName || user?.email?.split('@')[0] || undefined,
        recentOrders: []
      };

      if (user) {
        try {
          // 1. Check user profile orders array
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            const uData = userDoc.data();
            if (Array.isArray(uData.orders) && uData.orders.length > 0) {
              customerContext.recentOrders = uData.orders.slice(-3).map((o: any) => ({
                id: o.id || o.orderId,
                date: o.date || o.createdAt,
                status: o.status || 'Processing',
                total: o.total || 0,
                itemCount: Array.isArray(o.items) ? o.items.length : 1,
                itemsSummary: Array.isArray(o.items) ? o.items.map((it: any) => `${it.quantity || 1}x ${it.name}`).join(', ') : 'Adventure Gear',
                carrier: o.shipping?.carrier || 'USPS Ground Advantage'
              }));
            }
          }

          // 2. Also check orders collection scoped to user ID with limit(5)
          if (!customerContext.recentOrders.length) {
            const ordersCol = collection(db, 'orders');
            let qSnap = await getDocs(query(ordersCol, where('userId', '==', user.uid), limit(5)));
            
            // Fallback by email if userId had no results
            if (qSnap.empty && user.email) {
              qSnap = await getDocs(query(ordersCol, where('shipping.email', '==', user.email), limit(5)));
            }

            if (!qSnap.empty) {
              customerContext.recentOrders = qSnap.docs.map(d => {
                const od = d.data();
                return {
                  id: d.id,
                  date: od.createdAt ? (od.createdAt.seconds ? new Date(od.createdAt.seconds * 1000).toLocaleDateString() : String(od.createdAt)) : 'Recent',
                  status: od.status || 'Processing',
                  total: od.total || 0,
                  itemCount: Array.isArray(od.items) ? od.items.length : 1,
                  itemsSummary: Array.isArray(od.items) ? od.items.map((it: any) => `${it.quantity || 1}x ${it.name}`).join(', ') : 'Adventure Gear',
                  carrier: od.shipping?.carrier || 'USPS Ground Advantage'
                };
              });
            }
          }
        } catch (ctxErr) {
          console.warn("Notice: could not attach orders context:", ctxErr);
        }
      }

      // Build conversation history for context (5-10 turns = up to 12-14 messages)
      const history = messages.slice(-12).map((m) => ({
        role: m.role === 'user' ? ('user' as const) : ('model' as const),
        text: m.text
      }));

      // Gather cross-session Firestore memory context
      const memoryContext = {
        previousSnippets: aiMemory?.conversationSnippets?.slice(0, 6) || [],
        userPreferences: aiMemory?.preferences,
        orderStatusContext: aiMemory?.orderStatusContext
      };

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history,
          customerContext,
          memoryContext
        })
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      const reply = data.reply || "I am currently reviewing the guild archives. Please ask again in a moment!";

      const botMessage: ChatMessage = {
        id: `bot-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        role: 'assistant',
        text: reply,
        timestamp: new Date(),
        isOrderLookup: text.toLowerCase().includes('order') || text.toLowerCase().includes('track') || text.includes('ORD-')
      };

      setMessages((prev) => [...prev, botMessage]);
      if (!isOpen) setHasUnread(true);

      // Persist assistant reply to chat_history sub-collection
      if (currentUser?.uid) {
        saveAssistantChatReply(currentUser.uid, reply, userMsgDocId).catch((replyErr) => {
          console.warn("Notice: could not save assistant reply to chat_history sub-collection:", replyErr);
        });
      }

      // Persist conversation snippet & extracted context into Firestore
      let explicitOrder: OrderStatusContext | undefined;
      if (customerContext.recentOrders && customerContext.recentOrders.length > 0) {
        const latest = customerContext.recentOrders[0];
        explicitOrder = {
          lastOrderNumber: latest.id,
          lastOrderStatus: latest.status,
          lastOrderDate: latest.date,
          lastOrderItems: latest.itemsSummary,
          carrier: latest.carrier
        };
      }

      recordConversationSnippet({
        userQuery: text,
        assistantReply: reply,
        explicitOrderContext: explicitOrder
      }).then((updatedMem) => {
        setAiMemory(updatedMem);
      }).catch((memErr) => {
        console.warn("Could not save snippet to Firestore memory:", memErr);
      });
    } catch (err) {
      console.warn("Forge Scribe AI client notice:", err);
      const fallbackReply = "Our standard USPS shipping takes 3–5 business days across the US (free on orders over $75!), all apparel is crafted true to size in unisex sizing, and every treasure is protected by our 30-Day Realm Guarantee. Feel free to ask about sizing or order tracking!";
      if (currentUser?.uid) {
        saveAssistantChatReply(currentUser.uid, fallbackReply, userMsgDocId).catch(() => {});
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-fallback-${Date.now()}`,
          role: 'assistant',
          text: fallbackReply,
          timestamp: new Date()
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartTeaching = (assistantMsg: ChatMessage, previousUserMsg?: ChatMessage) => {
    setTeachingMsgId(assistantMsg.id);
    setTeachPrompt(previousUserMsg?.text || 'What is the status of my previous order?');
    setTeachReply(assistantMsg.text);
  };

  const handleSaveTeaching = async (msgId: string) => {
    if (!teachPrompt.trim() || !teachReply.trim() || isTeaching) return;
    setIsTeaching(true);
    try {
      await submitInChatTrainingPair({
        userQuery: teachPrompt.trim(),
        idealReply: teachReply.trim(),
        category: teachPrompt.toLowerCase().includes('order') ? 'order_status' : 'general',
        keywords: [teachPrompt.trim().toLowerCase().slice(0, 30)],
        isActive: true
      });

      // Update local message with the ideal answer
      setMessages(prev => prev.map(m => m.id === msgId ? { ...m, text: teachReply.trim() } : m));
      setTeachingMsgId(null);
      setTeachSuccessMsgId(msgId);
      setTimeout(() => setTeachSuccessMsgId(null), 4000);
    } catch (err) {
      console.error("Failed saving in-chat training:", err);
    } finally {
      setIsTeaching(false);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: 'welcome-reset',
        role: 'assistant',
        text: "The guild scrolls have been cleared! How may I assist your quest today, adventurer?",
        timestamp: new Date()
      }
    ]);
  };

  // Helper to render basic markdown formatting: **bold**, bullets, links
  const renderFormattedText = (content: string) => {
    const lines = content.split('\n');
    return lines.map((line, lIdx) => {
      const isBullet = line.trim().startsWith('•') || line.trim().startsWith('-');
      const cleanLine = isBullet ? line.trim().replace(/^[•\-]\s*/, '') : line;

      // Parse bold **text**
      const parts = cleanLine.split(/(\*\*.*?\*\*)/g);

      return (
        <div key={lIdx} className={`${isBullet ? 'flex items-start gap-1.5 pl-2 my-0.5' : 'my-1'}`}>
          {isBullet && <span className="text-amber-400 select-none">•</span>}
          <div className="flex-1 leading-relaxed">
            {parts.map((part, pIdx) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return (
                  <strong key={pIdx} className="font-semibold text-amber-200">
                    {part.slice(2, -2)}
                  </strong>
                );
              }
              return <span key={pIdx}>{part}</span>;
            })}
          </div>
        </div>
      );
    });
  };

  // If the user dismissed/hid the widget completely, render only an ultra-discrete edge tab to restore
  if (isDismissed) {
    return (
      <motion.button
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        onClick={() => setIsDismissed(false)}
        className="fixed bottom-4 right-0 z-40 bg-stone-900/90 hover:bg-stone-800 text-amber-400 border-l border-t border-b border-amber-500/30 pl-2.5 pr-2 py-1.5 rounded-l-full shadow-lg text-xs font-sans flex items-center gap-1.5 backdrop-blur-md transition-all group"
        title="Open Forge Scribe AI Concierge"
        aria-label="Restore AI Assistant"
      >
        <Sparkles size={13} className="text-amber-400 group-hover:rotate-12 transition-transform" />
        <span className="text-[11px] font-medium text-stone-300 group-hover:text-amber-200">Ask AI</span>
      </motion.button>
    );
  }

  return (
    <div className="fixed z-50 pointer-events-none select-none" style={{ bottom: 20, right: 20 }}>
      <AnimatePresence mode="wait">
        {isOpen ? (
          /* --- EXPANDED CHAT WINDOW (DRAGGABLE) --- */
          <motion.div
            key="chat-window"
            drag
            dragMomentum={false}
            dragElastic={0.1}
            dragConstraints={{
              left: -Math.min(window.innerWidth - 380, 800),
              right: 10,
              top: -Math.min(window.innerHeight - 520, 700),
              bottom: 10
            }}
            initial={{ opacity: 0, scale: 0.92, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 15 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="pointer-events-auto w-[360px] max-w-[92vw] h-[520px] max-h-[84vh] flex flex-col bg-stone-950/95 backdrop-blur-xl border border-amber-500/35 rounded-2xl shadow-2xl shadow-black/80 overflow-hidden font-sans text-stone-200"
            role="dialog"
            aria-label="Forge Scribe AI Chat"
          >
            {/* Window Header (Acts as primary drag handle) */}
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-gradient-to-r from-stone-900 via-stone-900/90 to-stone-900 border-b border-amber-500/20 select-none cursor-grab active:cursor-grabbing">
              <div className="flex items-center gap-2.5">
                <div className="relative w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 shadow-inner">
                  <Sparkles size={14} className="animate-pulse" />
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-stone-900" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-serif font-bold text-xs tracking-wide text-amber-300">
                      Forge Scribe AI
                    </h3>
                    <span className="text-[10px] text-stone-400 font-sans hidden sm:inline">• Trained Artisan</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-medium leading-none">
                    <span>Firestore Memory Active</span>
                    {aiMemory?.orderStatusContext?.lastOrderNumber && (
                      <button
                        type="button"
                        onClick={() => setShowMemoryPanel(true)}
                        className="text-[9px] text-amber-300 font-mono bg-amber-950/60 hover:bg-amber-900/80 px-1 py-0.5 rounded border border-amber-500/30 transition-colors"
                        title={`Remembered Order: ${aiMemory.orderStatusContext.lastOrderNumber}`}
                      >
                        {aiMemory.orderStatusContext.lastOrderNumber}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Header Action Buttons */}
              <div className="flex items-center gap-1">
                {/* Memory & History Drawer Toggle */}
                <button
                  type="button"
                  onClick={() => setShowMemoryPanel(!showMemoryPanel)}
                  className={`p-1 rounded transition-colors ${
                    showMemoryPanel 
                      ? 'text-amber-300 bg-amber-500/25 ring-1 ring-amber-500/40' 
                      : 'text-stone-400 hover:text-amber-300 hover:bg-white/5'
                  }`}
                  title="View remembered conversation history & preferences from Firestore"
                  aria-label="Scribe Firestore Memory"
                >
                  <History size={13} />
                </button>

                {/* Admin Studio link if available */}
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      onNavigate('admin');
                    }}
                    className="p-1 rounded text-stone-400 hover:text-amber-300 hover:bg-white/5 transition-colors"
                    title="Open Admin Knowledge Studio"
                  >
                    <Brain size={13} />
                  </button>
                )}

                {/* Drag Hint */}
                <div
                  className="p-1 text-stone-500 hover:text-stone-300 transition-colors"
                  title="Drag anywhere to move"
                >
                  <GripHorizontal size={14} />
                </div>

                {/* Clear Chat */}
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="p-1 rounded text-stone-400 hover:text-amber-300 hover:bg-white/5 transition-colors"
                  title="Reset conversation"
                  aria-label="Reset conversation"
                >
                  <RotateCcw size={13} />
                </button>

                {/* Hide completely button */}
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setIsDismissed(true);
                  }}
                  className="p-1 rounded text-stone-400 hover:text-amber-300 hover:bg-white/5 transition-colors"
                  title="Hide launcher completely"
                  aria-label="Hide launcher"
                >
                  <EyeOff size={13} />
                </button>

                {/* Minimize to small bubble */}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded text-stone-400 hover:text-amber-300 hover:bg-white/5 transition-colors"
                  title="Minimize chat"
                  aria-label="Minimize chat"
                >
                  <Minus size={14} />
                </button>

                {/* Close window */}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded text-stone-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  title="Close chat window"
                  aria-label="Close chat window"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Quick Suggestions Chips Carousel */}
            {!showMemoryPanel && (
              <div className="px-3 py-1.5 bg-stone-900/50 border-b border-white/5 overflow-x-auto no-scrollbar flex items-center gap-1.5 text-[11px]">
                {INITIAL_SUGGESTIONS.map((sug, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendMessage(sug.query)}
                    disabled={isLoading}
                    className="whitespace-nowrap px-2.5 py-1 rounded-full bg-stone-800/80 hover:bg-amber-500/20 text-stone-300 hover:text-amber-200 border border-stone-700/50 hover:border-amber-500/40 transition-all active:scale-95 disabled:opacity-50"
                  >
                    {sug.label}
                  </button>
                ))}
              </div>
            )}

            {/* Scribe Firestore Memory View or Regular Chat Scrollable Area */}
            {showMemoryPanel ? (
              <div className="flex-1 p-3.5 overflow-y-auto space-y-3.5 text-xs bg-stone-950/90 text-stone-200">
                <div className="flex items-center justify-between pb-2 border-b border-amber-500/20">
                  <div className="flex items-center gap-1.5 text-amber-300 font-serif font-bold text-xs">
                    <History size={14} />
                    <span>Scribe Memory & Recalled Context</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMemoryPanel(false)}
                    className="text-[11px] text-amber-400 hover:text-amber-300 font-sans"
                  >
                    Back to Chat &times;
                  </button>
                </div>

                <p className="text-[11px] text-stone-400 leading-relaxed">
                  These insights are persisted in **Firestore** across chat sessions so Forge Scribe remembers your previous orders, preferred garment sizes, and conversational snippets rather than treating each session as isolated.
                </p>

                {/* 1. Remembered Order Status Context */}
                <div className="p-2.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
                    <div className="flex items-center gap-1.5">
                      <Package size={13} className="text-amber-400" />
                      <span>Remembered Order Context</span>
                    </div>
                    {aiMemory?.orderStatusContext?.lastOrderNumber && (
                      <span className="text-[9px] px-1.5 py-0.5 font-mono rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                        IN MEMORY
                      </span>
                    )}
                  </div>
                  {aiMemory?.orderStatusContext?.lastOrderNumber ? (
                    <div className="space-y-1 text-[11px] text-stone-300 pt-1">
                      <div className="flex justify-between">
                        <span className="text-stone-500">Order ID:</span>
                        <span className="font-mono text-amber-200 font-semibold">{aiMemory.orderStatusContext.lastOrderNumber}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-stone-500">Last Known Status:</span>
                        <span className="font-semibold text-emerald-400 uppercase">{aiMemory.orderStatusContext.lastOrderStatus || 'Processing'}</span>
                      </div>
                      {aiMemory.orderStatusContext.lastOrderItems && (
                        <div className="flex justify-between">
                          <span className="text-stone-500">Items:</span>
                          <span className="text-right text-stone-300 truncate max-w-[180px]">{aiMemory.orderStatusContext.lastOrderItems}</span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowMemoryPanel(false);
                          handleSendMessage(`What is the status of my order ${aiMemory.orderStatusContext?.lastOrderNumber}?`);
                        }}
                        className="w-full mt-2 py-1 px-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] font-medium transition-colors flex items-center justify-center gap-1"
                      >
                        Ask Scribe for Status Update <ChevronRight size={11} />
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-stone-400 italic pt-1">
                      No order remembered yet. Inquire about your previous order or type any <code className="text-amber-300 font-mono">ORD-...</code> code and Scribe will retain it!
                    </p>
                  )}
                </div>

                {/* 2. Remembered User Sizing Preferences */}
                <div className="p-2.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
                    <div className="flex items-center gap-1.5">
                      <Sliders size={13} className="text-amber-400" />
                      <span>Garment Sizing Memory</span>
                    </div>
                    {prefSaveStatus && (
                      <span className="text-[10px] text-emerald-400 animate-pulse">{prefSaveStatus}</span>
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] text-stone-400 block mb-1">Top / Hoodie Preferred Size:</span>
                    <div className="flex items-center gap-1 flex-wrap">
                      {['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'].map((sz) => {
                        const isSelected = (aiMemory?.preferences?.hoodieSize || aiMemory?.preferences?.topSize) === sz;
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => handleUpdatePrefSize(sz)}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all ${
                              isSelected
                                ? 'bg-amber-500 text-stone-950 font-bold shadow-sm'
                                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-stone-400 block mb-1">Fit Preference:</span>
                    <div className="flex items-center gap-1.5">
                      {[
                        { id: 'true-to-size', label: 'True to Size' },
                        { id: 'oversized', label: 'Oversized Drape' },
                        { id: 'relaxed', label: 'Relaxed' }
                      ].map((fit) => {
                        const isSelected = aiMemory?.preferences?.fitPreference === fit.label || aiMemory?.preferences?.fitPreference === fit.id;
                        return (
                          <button
                            key={fit.id}
                            type="button"
                            onClick={() => handleUpdatePrefFit(fit.label)}
                            className={`px-2 py-0.5 rounded text-[10px] transition-all ${
                              isSelected
                                ? 'bg-amber-500/30 text-amber-200 border border-amber-500/50 font-semibold'
                                : 'bg-stone-800/80 text-stone-400 hover:bg-stone-700 border border-transparent'
                            }`}
                          >
                            {fit.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 3. Cross-Session Conversation Snippets */}
                <div className="p-2.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
                    <div className="flex items-center gap-1.5">
                      <Bookmark size={13} className="text-amber-400" />
                      <span>Retained Conversation Snippets</span>
                    </div>
                    <span className="text-[10px] text-stone-500">
                      {aiMemory?.conversationSnippets?.length || 0} stored
                    </span>
                  </div>

                  {aiMemory?.conversationSnippets && aiMemory.conversationSnippets.length > 0 ? (
                    <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                      {aiMemory.conversationSnippets.slice(0, 5).map((snip, sIdx) => (
                        <div key={snip.id || sIdx} className="p-2 rounded-lg bg-stone-950/70 border border-stone-800/70 text-[11px] space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] uppercase tracking-wider font-semibold text-amber-400/90 px-1 py-0.5 rounded bg-amber-950/40">
                              {snip.topic || 'Inquiry'}
                            </span>
                            <span className="text-[9px] text-stone-500">
                              {snip.timestamp ? new Date(snip.timestamp).toLocaleDateString() : 'Recent'}
                            </span>
                          </div>
                          <p className="text-stone-300 font-medium line-clamp-1">
                            &ldquo;{snip.userQuery}&rdquo;
                          </p>
                          <p className="text-stone-400 text-[10px] line-clamp-2">
                            {snip.assistantSummary}
                          </p>
                          {snip.keyEntities && snip.keyEntities.length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap pt-0.5">
                              {snip.keyEntities.map((ent, eIdx) => (
                                <span key={eIdx} className="text-[9px] px-1 rounded bg-stone-800 text-stone-300 font-mono">
                                  {ent}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-stone-400 italic">
                      Chat history snippets will be recorded automatically as you talk with Forge Scribe.
                    </p>
                  )}
                </div>

                {/* 4. Persistent Chat History Sub-Collection Status */}
                <div className="p-2.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
                    <div className="flex items-center gap-1.5">
                      <History size={13} className="text-amber-400" />
                      <span>Persistent Turn Sub-Collection</span>
                    </div>
                    <span className="text-[9px] px-1.5 py-0.5 font-mono rounded bg-amber-950 text-amber-300 border border-amber-500/30">
                      users/&#123;uid&#125;/chat_history
                    </span>
                  </div>
                  <p className="text-[10px] text-stone-400 leading-relaxed">
                    Customer messages and scribe responses are committed to the <span className="text-amber-300 font-mono">chat_history</span> sub-collection keyed by your UID. On next visit, the last 5–10 conversation turns are fetched and restored.
                  </p>
                </div>

                {/* Footer Controls */}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={handleClearMemory}
                    disabled={isClearingMemory}
                    className="inline-flex items-center gap-1 text-[10px] text-red-400/80 hover:text-red-300 transition-colors"
                  >
                    <Trash2 size={11} />
                    <span>{isClearingMemory ? 'Clearing...' : 'Clear Memory'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMemoryPanel(false)}
                    className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-[11px] font-medium transition-colors"
                  >
                    Close Memory Panel
                  </button>
                </div>
              </div>
            ) : (
              /* Chat Message Scrollable Area */
              <div className="flex-1 p-3.5 overflow-y-auto space-y-3 text-xs">
              {messages.map((msg, index) => {
                const isUser = msg.role === 'user';
                const previousUserMsg = !isUser && index > 0 && messages[index - 1].role === 'user' 
                  ? messages[index - 1] 
                  : undefined;
                const isTeachingThis = teachingMsgId === msg.id;
                const isSuccessTrained = teachSuccessMsgId === msg.id;

                return (
                  <React.Fragment key={msg.id}>
                    {historyLoaded && index === 1 && (
                      <div className="flex items-center gap-2 my-2 py-0.5 select-none" id="restored-turns-divider">
                        <div className="flex-1 h-px bg-amber-500/20" />
                        <span className="text-[10px] text-amber-400/80 font-mono flex items-center gap-1 bg-stone-900 px-2 py-0.5 rounded-full border border-amber-500/20 shadow-sm">
                          <History size={10} className="text-amber-400" />
                          <span>Restored Previous Session Turns ({historyCount})</span>
                        </span>
                        <div className="flex-1 h-px bg-amber-500/20" />
                      </div>
                    )}
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.15 }}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                    <div className={`flex items-start gap-2 w-full ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                      {/* Bot Avatar */}
                      {!isUser && (
                        <div className="w-6 h-6 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                          <Bot size={13} />
                        </div>
                      )}

                      {/* Message Bubble */}
                      <div
                        className={`max-w-[85%] rounded-xl px-3 py-2 leading-relaxed shadow-sm ${
                          isUser
                            ? 'bg-amber-600 text-white rounded-tr-none'
                            : 'bg-stone-900/90 text-stone-200 border border-stone-800 rounded-tl-none'
                        }`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap">{msg.text}</p>
                        ) : (
                          <div className="space-y-1">{renderFormattedText(msg.text)}</div>
                        )}

                        {/* Quick action button if order tracking is mentioned */}
                        {msg.isOrderLookup && onNavigate && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsOpen(false);
                              onNavigate('account');
                            }}
                            className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300 hover:text-amber-200 bg-amber-500/20 hover:bg-amber-500/30 px-2 py-0.5 rounded transition-colors cursor-pointer"
                          >
                            Open Order Tracker <ChevronRight size={10} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* In-Chat Learning / Teach Scribe Action Bar */}
                    {!isUser && msg.id !== 'welcome' && (
                      <div className="pl-8 pt-1 flex items-center gap-2">
                        {isSuccessTrained ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-500/30 animate-in fade-in">
                            <CheckCircle2 size={11} /> Scribe learned this answer!
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleStartTeaching(msg, previousUserMsg)}
                            className="inline-flex items-center gap-1 text-[10px] text-stone-400 hover:text-amber-300 transition-colors cursor-pointer"
                            title="Teach Scribe the ideal response for this question"
                          >
                            <Brain size={11} />
                            <span>Teach Scribe</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Inline Training Card for this message */}
                    {isTeachingThis && (
                      <div className="w-full max-w-[95%] ml-8 mt-2 p-3 bg-stone-900 border border-amber-500/40 rounded-xl space-y-2 text-xs animate-in fade-in zoom-in-95">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                            <Brain size={12} /> Teach Scribe Ideal Answer
                          </span>
                          <button
                            onClick={() => setTeachingMsgId(null)}
                            className="text-stone-400 hover:text-stone-200"
                          >
                            <X size={12} />
                          </button>
                        </div>

                        <div>
                          <label className="text-[10px] text-stone-400 font-semibold block mb-0.5">Question:</label>
                          <input
                            type="text"
                            value={teachPrompt}
                            onChange={e => setTeachPrompt(e.target.value)}
                            className="w-full p-1.5 bg-stone-950 border border-stone-700 rounded text-stone-200 text-xs"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] text-stone-400 font-semibold block mb-0.5">Trained Ideal Reply:</label>
                          <textarea
                            rows={3}
                            value={teachReply}
                            onChange={e => setTeachReply(e.target.value)}
                            className="w-full p-1.5 bg-stone-950 border border-stone-700 rounded text-stone-200 text-xs leading-relaxed"
                          />
                        </div>

                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            onClick={() => setTeachingMsgId(null)}
                            className="px-2 py-1 text-[11px] font-medium text-stone-400 hover:text-stone-200 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleSaveTeaching(msg.id)}
                            disabled={isTeaching}
                            className="inline-flex items-center gap-1 px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] rounded-lg cursor-pointer"
                          >
                            {isTeaching ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                            <span>Save & Teach Scribe</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </motion.div>
                </React.Fragment>
              );
              })}

              {/* Bot Typing Indicator */}
              {isLoading && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center gap-2"
                >
                  <div className="w-6 h-6 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
                    <Sparkles size={12} className="animate-spin text-amber-400" />
                  </div>
                  <div className="bg-stone-900/80 border border-stone-800 rounded-xl px-3 py-2 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                    <span className="text-[11px] text-stone-400 ml-1">Scribing answer...</span>
                  </div>
                </motion.div>
              )}

              <div ref={messagesEndRef} />
            </div>
            )}

            {/* Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="p-2.5 bg-stone-900/90 border-t border-amber-500/20 flex items-center gap-2"
            >
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Ask about sizing, shipping, previous orders..."
                disabled={isLoading}
                className="flex-1 bg-stone-950/80 border border-stone-700/60 focus:border-amber-500/80 rounded-xl px-3 py-2 text-xs text-stone-100 placeholder:text-stone-500 outline-none transition-colors disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || isLoading}
                className="w-8 h-8 rounded-xl bg-amber-600 hover:bg-amber-500 active:scale-95 text-white flex items-center justify-center transition-all disabled:opacity-40 disabled:pointer-events-none shrink-0 shadow-md shadow-amber-900/30"
                aria-label="Send question"
              >
                <Send size={13} />
              </button>
            </form>
          </motion.div>
        ) : (
          /* --- COMPACT FLOATING LAUNCHER (SMALL, MOVABLE & UNOBTRUSIVE) --- */
          <motion.div
            key="chat-launcher"
            drag
            dragMomentum={false}
            dragElastic={0.1}
            dragConstraints={{
              left: -Math.min(window.innerWidth - 60, 900),
              right: 10,
              top: -Math.min(window.innerHeight - 80, 800),
              bottom: 10
            }}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', damping: 20, stiffness: 300 }}
            className="pointer-events-auto relative group flex items-center cursor-grab active:cursor-grabbing"
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
          >
            {/* Mini Hover Tooltip */}
            <AnimatePresence>
              {showTooltip && (
                <motion.div
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: -14 }}
                  exit={{ opacity: 0, x: -8 }}
                  className="absolute right-full mr-1 px-2.5 py-1 bg-stone-900/95 text-stone-200 border border-amber-500/40 rounded-lg shadow-lg text-[11px] font-sans font-medium whitespace-nowrap flex items-center gap-1.5 backdrop-blur-md"
                >
                  <Sparkles size={12} className="text-amber-400" />
                  <span>Ask Forge Scribe AI</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Bubble Button */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(true);
                setHasUnread(false);
              }}
              className="relative w-11 h-11 rounded-full bg-stone-900 hover:bg-stone-850 text-amber-400 border border-amber-500/40 shadow-xl shadow-black/60 flex items-center justify-center transition-transform hover:scale-105 active:scale-95 group/btn focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              aria-label="Open Forge Scribe AI Chat Assistant"
            >
              <Sparkles size={18} className="text-amber-400 group-hover/btn:rotate-12 transition-transform" />

              {/* Unread indicator */}
              {hasUnread && (
                <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-500 border-2 border-stone-950 animate-ping" />
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
