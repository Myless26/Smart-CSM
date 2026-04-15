import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, X, Send, Bot, User, Sparkles, Maximize2, Minimize2, Droplets, AlertCircle, History, Plus } from 'lucide-react';
import { getAIChatResponse } from '../utils/aiService';
import { getCurrentUser } from '../utils/auth';
import { supabase } from '../utils/supabaseClient';

// Aqua Mascot Component
const AquaMascot = ({ isOpen, setIsOpen, dragRef, mascotName }) => {
    const [messageIndex, setMessageIndex] = useState(0);
    const [showNudge, setShowNudge] = useState(false);
    const [hasInteracted, setHasInteracted] = useState(false);
    const nudgeTimerRef = useRef(null);
    const navigate = useNavigate();
    const helperMessages = ["Need Help?", "Have Questions?", "Report an Issue?", "I'm Aqua!"];
    const [dragPosition, setDragPosition] = useState(() => {
        const saved = localStorage.getItem('aqua_mascot_pos');
        return saved ? JSON.parse(saved) : { x: 0, y: 0 };
    });

    const handleDragEnd = (event, info) => {
        const newPos = { x: dragPosition.x + info.offset.x, y: dragPosition.y + info.offset.y };
        setDragPosition(newPos);
        localStorage.setItem('aqua_mascot_pos', JSON.stringify(newPos));
    };

    const navigationList = [
        { label: "🚩 Report Incident", path: "/report-incident" },
        { label: "⚙️ User Settings", path: "/settings" },
        { label: "📊 Usage Analytics", path: "/analytics" }
    ];

    useEffect(() => {
        if (isOpen) {
            setShowNudge(false);
            if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
            return;
        }

        // Only start the nudge timer if they haven't interacted yet
        if (!hasInteracted) {
            nudgeTimerRef.current = setTimeout(() => {
                setShowNudge(true);
            }, 15000);
        }

        const interval = setInterval(() => setMessageIndex(prev => (prev + 1) % helperMessages.length), 3000);
        return () => {
            clearInterval(interval);
            if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
        };
    }, [isOpen, hasInteracted]);

    return (
        <motion.div
            drag dragMomentum={false} dragElastic={0} dragConstraints={dragRef}
            animate={{ x: dragPosition.x, y: dragPosition.y }}
            onDragEnd={handleDragEnd}
            whileHover={{ scale: 1.1, rotate: 2 }} whileTap={{ scale: 0.9, rotate: -2 }}
            onDoubleClick={() => !isOpen && setIsOpen(true)}
            className="relative cursor-grab active:cursor-grabbing group pointer-events-auto"
        >
            <div className="relative w-24 h-24 bg-gradient-to-b from-blue-300 via-blue-500 to-blue-700 rounded-full rounded-tr-none -rotate-45 shadow-2xl flex flex-col items-center justify-center border-2 border-white/30 backdrop-blur-sm z-50 pointer-events-none">
                <div className="rotate-45 w-full h-full flex flex-col items-center justify-center">
                    <div className="absolute top-2 right-4 w-5 h-3 bg-white/40 rounded-full blur-[2px]"></div>
                    <div className="flex gap-3 mb-2 mt-2">
                        <motion.div animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ repeat: Infinity, duration: 3, times: [0, 0.9, 0.95, 1] }} className="w-4 h-6 bg-slate-900 rounded-full relative overflow-hidden">
                            <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-white rounded-full"></div>
                        </motion.div>
                        <motion.div animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ repeat: Infinity, duration: 3, times: [0, 0.9, 0.95, 1] }} className="w-4 h-6 bg-slate-900 rounded-full relative overflow-hidden">
                            <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-white rounded-full"></div>
                        </motion.div>
                    </div>
                    <motion.div animate={{ scaleX: [1, 1.2] }} className="w-6 h-3 border-b-4 border-slate-900 rounded-full"></motion.div>
                </div>
            </div>
            <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 bg-rose-500 text-white text-[8px] font-black px-2 py-0.5 rounded-full shadow-lg whitespace-nowrap border border-white/20 z-[60] pointer-events-none">
                {mascotName || 'AQUA'} SUPPORT
            </div>
            <motion.div animate={{ rotate: [10, -10, 10] }} transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }} className="absolute -left-4 top-10 w-8 h-2 bg-blue-500 rounded-full origin-right border-l-4 border-blue-300 z-40 pointer-events-none"></motion.div>
            <motion.div animate={{ rotate: [-10, 10, -10] }} transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }} className="absolute -right-4 top-10 w-8 h-2 bg-blue-500 rounded-full origin-left border-r-4 border-blue-300 z-40 pointer-events-none"></motion.div>
            {!isOpen && (
                <div className="absolute -top-20 right-0 z-[70] flex flex-col items-end pointer-events-auto">
                    <AnimatePresence mode="wait">
                        {showNudge ? (
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.5, y: 20 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    onPointerDown={(e) => e.stopPropagation()}
                                    className="bg-white p-4 rounded-[28px] rounded-br-sm shadow-2xl border border-blue-100 min-w-[200px] origin-bottom-right"
                                >
                                    <div className="flex items-center justify-between mb-3 border-b border-slate-50 pb-2">
                                        <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest italic">Aqua's Guide</span>
                                        <motion.button 
                                            type="button"
                                            onTap={(e) => { 
                                                setShowNudge(false); 
                                                setHasInteracted(true);
                                                if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
                                            }} 
                                            whileHover={{ scale: 1.1 }}
                                            whileTap={{ scale: 0.9 }}
                                            className="p-2 -mr-1 hover:bg-slate-100 rounded-full text-slate-400 transition-colors z-[100] relative cursor-pointer"
                                            title="Dismiss Guide"
                                        >
                                            <X size={14} className="pointer-events-none" />
                                        </motion.button>
                                    </div>
                                <p className="text-[11px] font-bold text-slate-700 mb-3 leading-tight">Hey! How can I help you navigate PrimeWater today?</p>
                                    <div className="space-y-1.5">
                                        {navigationList.map((item, idx) => (
                                            <motion.button
                                                key={idx}
                                                onTap={(e) => { 
                                                    navigate(item.path); 
                                                    setShowNudge(false); 
                                                    setHasInteracted(true);
                                                    if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
                                                }}
                                                whileHover={{ x: 5, backgroundColor: '#2563eb', color: '#ffffff' }}
                                                whileTap={{ scale: 0.95 }}
                                                className="w-full text-left px-4 py-2.5 bg-slate-50 rounded-2xl text-[11px] font-black uppercase tracking-tight text-slate-800 transition-all flex items-center gap-2 cursor-pointer"
                                            >
                                                {item.label}
                                            </motion.button>
                                        ))}
                                    </div>
                            </motion.div>
                        ) : (
                            <motion.div key={messageIndex} initial={{ opacity: 0, y: 10, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.8 }} transition={{ duration: 0.3 }} className="bg-white p-2 rounded-2xl rounded-bl-sm shadow-xl border border-slate-100 text-[10px] font-black text-blue-600 whitespace-nowrap absolute top-4">
                                {helperMessages[messageIndex]}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            )}
        </motion.div>
    );
};

export default function Chatbot() {
    const [isOpen, setIsOpen] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [aiConfig, setAiConfig] = useState({
        mascotName: 'Aqua',
        welcomeMessage: 'Hello! I am Aqua, your PrimeWater assistant. How can I help you today?',
        isMaintenance: false
    });
    const [showHistory, setShowHistory] = useState(false);
    const [chatHistory, setChatHistory] = useState([]);
    const [sessionId, setSessionId] = useState(Date.now().toString());
    const messagesEndRef = useRef(null);
    const constraintsRef = useRef(null);

    const location = useLocation();
    const navigate = useNavigate();
    // Stable reference — reading localStorage on every render causes infinite useEffect loops
    const currentUser = useMemo(() => getCurrentUser(), []);
    const isAdmin = currentUser?.role === 'admin';
    const excludedPages = ['/track', '/customer-service', '/about', '/login', '/signup'];
    const isExcluded = excludedPages.includes(location.pathname);

    const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });

    useEffect(() => scrollToBottom(), [messages]);

    // Persist history
    useEffect(() => {
        if (!currentUser || messages.length <= 1) return;
        const historyKey = `csm_chat_history_${currentUser.id}`;
        let savedHistory = JSON.parse(localStorage.getItem(historyKey) || '[]');
        
        const sessionIndex = savedHistory.findIndex(s => s.id === sessionId);
        const lastMsg = messages[messages.length - 1];
        const previewText = lastMsg.content ? lastMsg.content.substring(0, 40) + '...' : 'Conversation...';
        
        const sessionData = {
            id: sessionId,
            timestamp: Date.now(),
            preview: previewText,
            messages: messages
        };

        if (sessionIndex >= 0) {
            savedHistory[sessionIndex] = sessionData;
        } else {
            savedHistory.unshift(sessionData);
        }
        
        savedHistory = savedHistory.slice(0, 10); // Keep last 10
        localStorage.setItem(historyKey, JSON.stringify(savedHistory));
        setChatHistory(savedHistory);
    }, [messages, sessionId, currentUser]);

    // Load available history on open
    useEffect(() => {
        if (!currentUser) return;
        const historyKey = `csm_chat_history_${currentUser.id}`;
        const savedHistory = JSON.parse(localStorage.getItem(historyKey) || '[]');
        setChatHistory(savedHistory);
    }, [currentUser, isOpen]);

    const startNewChat = () => {
        setSessionId(Date.now().toString());
        setMessages([{ role: 'assistant', content: aiConfig.welcomeMessage }]);
        setShowHistory(false);
    };

    const loadSession = (session) => {
        setSessionId(session.id);
        setMessages(session.messages);
        setShowHistory(false);
    };

    useEffect(() => {
        const fetchConfig = async () => {
            try {
                const { data } = await supabase.from('system_settings').select('value').eq('key', 'ai_config').single();
                const isGuest = !currentUser;
                const guestWelcome = "Hello! I'm Aqua. I see you're browsing as a guest. Please log in for full assistance!";

                if (data?.value) {
                    setAiConfig(data.value);
                    setMessages([{ role: 'assistant', content: isGuest ? guestWelcome : data.value.welcomeMessage }]);
                } else {
                    setMessages([{ role: 'assistant', content: isGuest ? guestWelcome : aiConfig.welcomeMessage }]);
                }
            } catch (err) {
                console.error('Error fetching AI config:', err);
                setMessages([{ role: 'assistant', content: aiConfig.welcomeMessage }]);
            }
        };

        fetchConfig();
        const channel = supabase.channel('system_settings_changes').on('postgres_changes', { event: 'UPDATE', table: 'system_settings', filter: 'key=eq.ai_config' }, (payload) => {
            if (payload.new?.value) setAiConfig(payload.new.value);
        }).subscribe();

        return () => supabase.removeChannel(channel);
    }, []);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim() || loading) return;

        const userMessage = input.trim();
        setInput('');
        setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
        setLoading(true);

        try {
            const aiResponse = await getAIChatResponse(messages, userMessage, currentUser?.id);
            let cleanResponse = aiResponse;
            let extractedLinks = [];

            const linkRegex = /\[LINK:(.*?)\]/g;
            let match;
            while ((match = linkRegex.exec(aiResponse)) !== null) {
                const parts = match[1].split('|');
                extractedLinks.push({ path: parts[0], label: parts[1] || 'Take me there' });
                cleanResponse = cleanResponse.replace(match[0], "");
            }
            cleanResponse = cleanResponse.trim();

            const isFallback = cleanResponse.includes("Offline Mode") || cleanResponse.includes("limited internet connection");

            setMessages(prev => [...prev, {
                role: 'assistant',
                content: cleanResponse,
                showHandoff: isFallback,
                deepLinks: extractedLinks
            }]);
        } catch (error) {
            console.error("Chat Error:", error);
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: "I'm having trouble connecting to my local brain. Please check if the AI server is running!",
                showHandoff: true
            }]);
        } finally {
            setLoading(false);
        }
    };

    const handleHandoff = async () => {
        if (!currentUser) return;
        setLoading(true);
        try {
            const { error: ticketError } = await supabase.from('support_tickets').insert([{
                user_id: currentUser.id,
                user_name: currentUser.name,
                subject: 'AI Handoff Request',
                description: `User requested human assistance. Last message: ${messages[messages.length - 1]?.content}`,
                status: 'Open',
                priority: 'Medium',
                metadata: { transcript: messages }
            }]);

            if (ticketError) throw ticketError;

            // Bridge to Live Chat table so Admin sees the user in their active view
            const { data: adminUser } = await supabase.from('profiles').select('id').eq('role', 'admin').limit(1).single();

            if (adminUser) {
                await supabase.from('messages').insert([{
                    sender_id: currentUser.id,
                    recipient_id: adminUser.id,
                    content: "📢 SYSTEM: User has requested LIVE HUMAN ASSISTANCE. Please take over this session.",
                    status: 'sent'
                }]);
            }

            setMessages(prev => [...prev, {
                role: 'assistant',
                content: "I've notified our support team! A human agent will be with you shortly. Redirecting you to the live inbox...",
                deepLinks: [{ path: '/messages', label: 'Go to Support Inbox' }]
            }]);

            setTimeout(() => {
                navigate('/messages');
                setIsOpen(false);
            }, 2500);

        } catch (err) {
            console.error('Handoff error:', err);
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: "I couldn't trigger the automatic handoff. Please use our Support Hub or call 1-800-WATER."
            }]);
        } finally {
            setLoading(false);
        }
    };

    const toggleExpand = () => setIsExpanded(!isExpanded);

    if (isAdmin || isExcluded) return null;

    return (
        <>
            <div ref={constraintsRef} className="fixed inset-0 pointer-events-none z-[9999]" />
            <div className={`fixed z-[10000] pointer-events-none flex flex-col transition-all duration-300 ${(isOpen && isExpanded) ? 'inset-0 items-center justify-center bg-slate-900/50 backdrop-blur-sm' : 'bottom-10 right-10 items-end'}`}>
                <AnimatePresence>
                    {isOpen && (
                        <motion.div drag={!isExpanded} dragConstraints={constraintsRef} dragElastic={0} dragMomentum={false} initial={{ opacity: 0, y: 100, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1, width: isExpanded ? '85vw' : '380px', height: isExpanded ? '85vh' : '550px', maxWidth: isExpanded ? '1000px' : '380px' }} exit={{ opacity: 0, y: 100, scale: 0.9 }} className={`pointer-events-auto bg-white rounded-[28px] md:rounded-[40px] shadow-4xl shadow-slate-900/30 overflow-hidden flex flex-col border border-slate-100 relative origin-bottom-right ${!isExpanded ? 'mb-4 sm:mb-6 w-[92vw] h-[75vh] md:w-[380px] md:h-[550px]' : ''}`}>
                            <div className={`bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 p-6 md:p-8 text-white flex items-center justify-between relative shrink-0 ${!isExpanded ? 'cursor-grab active:cursor-grabbing' : ''}`}>
                                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-16 -mt-16 pointer-events-none"></div>
                                <div className="flex items-center gap-4 relative z-10 pointer-events-none">
                                    <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-xl border border-white/30 rotate-3">
                                        <Droplets className="w-6 h-6 text-white" />
                                    </div>
                                    <div>
                                        <h3 className="font-black text-xl leading-none tracking-tight">{aiConfig.mascotName} Chat</h3>
                                        <div className="flex items-center gap-2 mt-1.5">
                                            <div className={`w-2 h-2 ${aiConfig.isMaintenance ? 'bg-rose-400' : 'bg-emerald-400'} rounded-full animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]`}></div>
                                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-100">{aiConfig.isMaintenance ? 'Maintenance' : 'Synchronized'}</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 relative z-10">
                                    <div className="relative">
                                        <motion.button 
                                            type="button"
                                            onPointerDown={(e) => e.stopPropagation()}
                                            onTap={() => setShowHistory(!showHistory)} 
                                            whileHover={{ scale: 1.1 }}
                                            whileTap={{ scale: 0.9 }}
                                            className={`p-3 rounded-2xl transition-all cursor-pointer ${showHistory ? 'bg-white/30' : 'bg-white/10 hover:bg-white/20'}`} 
                                            title="Past Conversations"
                                        >
                                            <History className="w-5 h-5 pointer-events-none" />
                                        </motion.button>
                                        <AnimatePresence>
                                            {showHistory && (
                                                <motion.div 
                                                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                                    className="absolute right-0 top-14 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden flex flex-col z-[10001]"
                                                    onPointerDown={(e) => e.stopPropagation()}
                                                >
                                                    <div className="p-3 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
                                                        <span className="text-[11px] font-black uppercase text-slate-700 tracking-tight">Past Conversations</span>
                                                        <button onClick={startNewChat} className="p-1.5 bg-blue-100 text-blue-600 rounded-lg hover:bg-blue-200 transition-colors flex items-center gap-1 cursor-pointer">
                                                            <Plus size={12} /> <span className="text-[9px] font-black uppercase">New</span>
                                                        </button>
                                                    </div>
                                                    <div className="max-h-60 overflow-y-auto custom-scrollbar">
                                                        {chatHistory.length === 0 ? (
                                                            <div className="p-4 text-center text-[10px] text-slate-400 font-bold">No past conversations</div>
                                                        ) : (
                                                            chatHistory.map(session => (
                                                                <button 
                                                                    key={session.id} 
                                                                    onClick={() => loadSession(session)}
                                                                    className={`w-full text-left p-3 border-b border-slate-50 hover:bg-blue-50 transition-colors flex flex-col gap-1 cursor-pointer ${session.id === sessionId ? 'bg-blue-50/50' : ''}`}
                                                                >
                                                                    <span className="text-[9px] text-slate-500 font-black tracking-tight">{new Date(session.timestamp).toLocaleString()}</span>
                                                                    <span className="text-xs text-slate-700 font-bold truncate">{session.preview}</span>
                                                                </button>
                                                            ))
                                                        )}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                    <motion.button 
                                        type="button"
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onTap={toggleExpand} 
                                        whileHover={{ scale: 1.1 }}
                                        whileTap={{ scale: 0.9 }}
                                        className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-all cursor-pointer" 
                                        title={isExpanded ? "Collapse" : "Expand"}
                                    >
                                        {isExpanded ? <Minimize2 className="w-5 h-5 pointer-events-none" /> : <Maximize2 className="w-5 h-5 pointer-events-none" />}
                                    </motion.button>
                                    <motion.button 
                                        type="button"
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onTap={() => { setIsOpen(false); setIsExpanded(false); }} 
                                        whileHover={{ scale: 1.1 }}
                                        whileTap={{ scale: 0.9 }}
                                        className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-all cursor-pointer"
                                    >
                                        <X className="w-6 h-6 pointer-events-none" />
                                    </motion.button>
                                </div>
                            </div>
                            <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/80 custom-scrollbar cursor-auto">
                                {messages.map((msg, i) => (
                                    <motion.div initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                        <div className={`max-w-[85%] px-5 py-4 rounded-[24px] text-sm font-bold shadow-sm flex flex-col ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white text-slate-700 border border-slate-100 rounded-tl-none'}`}>
                                            <span className="whitespace-pre-wrap">{msg.content}</span>
                                            {msg.languageSpecific && (
                                                <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-lg">
                                                    <p className="text-xs text-blue-600 font-medium">
                                                        🌐 Detected: <span className="font-bold uppercase">{msg.detectedLanguage}</span> |
                                                        Corrected: <span className="font-bold">{msg.correctedMessage !== msg.originalMessage ? 'Yes' : 'No'}</span>
                                                    </p>
                                                    {msg.correctedMessage !== msg.originalMessage && (
                                                        <>
                                                            <p className="text-xs text-blue-600 font-medium mt-1">
                                                                Original: "{msg.originalMessage}"
                                                            </p>
                                                            <p className="text-xs text-blue-600 font-medium">
                                                                AI Response: "{msg.content}"
                                                            </p>
                                                        </>
                                                    )}
                                                </div>
                                            )}
                                            {msg.deepLinks?.length > 0 && (
                                                <div className="mt-4 pt-4 border-t border-blue-100 flex flex-col gap-2 relative z-50 pointer-events-auto">
                                                    <p className="text-[10px] text-indigo-500 font-black uppercase tracking-wider italic flex items-center gap-1"><Sparkles size={10} /> Interactive Actions</p>
                                                    {msg.deepLinks.map((link, idx) => (
                                                        <button key={idx} onClick={(e) => { e.preventDefault(); navigate(link.path); if (window.innerWidth < 768) setIsOpen(false); }} className="w-full py-2.5 bg-indigo-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-indigo-500/20 hover:bg-indigo-600 transition-all flex items-center justify-center gap-2">
                                                            {link.label} 👉
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                            {msg.showHandoff && (
                                                <div className="mt-4 pt-4 border-t border-blue-100 flex flex-col gap-2">
                                                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-wider italic">AI expertise limit reached</p>
                                                    <button onClick={handleHandoff} className="w-full py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all flex items-center justify-center gap-2">
                                                        <MessageSquare size={12} /> Talk to Human Agent
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                ))}
                                {loading && (
                                    <div className="flex justify-start">
                                        <div className="bg-white px-5 py-4 rounded-[24px] rounded-tl-none shadow-sm border border-slate-100 flex items-center gap-3">
                                            <div className="flex gap-1">
                                                <div className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-bounce"></div>
                                                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                                                <div className="w-1.5 h-1.5 bg-blue-200 rounded-full animate-bounce [animation-delay:0.4s]"></div>
                                            </div>
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Processing...</span>
                                        </div>
                                    </div>
                                )}
                                <div ref={messagesEndRef} />
                            </div>
                            <form onSubmit={handleSend} className="p-6 bg-white border-t border-slate-50 shrink-0 cursor-auto">
                                <div className="relative group">
                                    <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder={aiConfig.isMaintenance ? "AI is currently offline..." : "Ask Aqua anything..."} disabled={aiConfig.isMaintenance || loading} className="w-full bg-slate-100 border-none rounded-[24px] py-4.5 pl-7 pr-16 text-sm font-bold text-slate-700 focus:ring-4 focus:ring-blue-600/10 focus:bg-white transition-all outline-none shadow-inner disabled:opacity-50" />
                                    <button type="submit" disabled={loading || !input.trim() || aiConfig.isMaintenance} className="absolute right-2 top-2 w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-500/20 hover:scale-110 active:scale-90 disabled:opacity-50 disabled:transform-none transition-all">
                                        <Send className="w-5 h-5 pointer-events-none" />
                                    </button>
                                </div>
                                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                                    <button type="button" onClick={() => setInput("Check service status")} className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-full text-[9px] font-black uppercase border border-blue-100 hover:bg-blue-600 hover:text-white transition-all">📈 Service Status</button>
                                    <button type="button" onClick={() => setInput("Report a water leak")} className="px-3 py-1.5 bg-rose-50 text-rose-600 rounded-full text-[9px] font-black uppercase border border-rose-100 hover:bg-rose-600 hover:text-white transition-all">🚰 Report Leak</button>
                                    <button type="button" onClick={() => setInput("How do I contact support?")} className="px-3 py-1.5 bg-amber-50 text-amber-600 rounded-full text-[9px] font-black uppercase border border-amber-100 hover:bg-amber-600 hover:text-white transition-all">📞 Contact Support</button>
                                </div>
                                <div className="mt-4 flex items-center justify-center gap-2">
                                    <Sparkles className="w-3.5 h-3.5 text-blue-500 animate-pulse" />
                                    <span className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em]">Gemini AI Supported</span>
                                </div>
                            </form>
                        </motion.div>
                    )}
                </AnimatePresence>
                {!isOpen && <AquaMascot isOpen={isOpen} setIsOpen={setIsOpen} dragRef={constraintsRef} mascotName={aiConfig.mascotName} navigate={navigate} />}
            </div>
        </>
    );
}
