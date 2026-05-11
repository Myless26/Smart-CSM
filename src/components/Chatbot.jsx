import { useEffect, useState, useRef, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, X, Send, Bot, User, Sparkles, Maximize2, Minimize2, Droplets, AlertCircle, History, Plus } from 'lucide-react';
import { getAIChatResponse } from '../utils/aiService';
import { getCurrentUser } from '../utils/auth';
import { supabase } from '../utils/supabaseClient';
import { findManMadeReply } from '../data/aqua-knowledge-base';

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
        { label: "⚙️ User Settings", path: "/settings" }
    ];

    useEffect(() => {
        if (isOpen) {
            setShowNudge(false);
            if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
            return;
        }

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
                                            onClick={(e) => { 
                                                e.stopPropagation();
                                                setShowNudge(false); 
                                                setHasInteracted(true);
                                                if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
                                            }} 
                                            whileHover={{ scale: 1.2, backgroundColor: '#f1f5f9' }}
                                            whileTap={{ scale: 0.8 }}
                                            className="p-3 -mr-2 text-slate-400 hover:text-slate-600 transition-all z-[110] relative cursor-pointer rounded-xl"
                                            title="Close Guide"
                                        >
                                            <X size={18} />
                                        </motion.button>
                                    </div>
                                <p className="text-[11px] font-bold text-slate-700 mb-3 leading-tight">Hey! How can I help you navigate PrimeWater today?</p>
                                    <div className="space-y-1.5">
                                        {navigationList.map((item, idx) => (
                                            <motion.button
                                                key={idx}
                                                onClick={(e) => { 
                                                    e.stopPropagation();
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
    const currentUser = useMemo(() => getCurrentUser(), []);
    const isAdmin = currentUser?.role === 'admin';
    const excludedPages = ['/track', '/customer-service', '/about', '/login', '/signup'];
    const isExcluded = excludedPages.includes(location.pathname);

    const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });

    useEffect(() => scrollToBottom(), [messages]);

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
        
        savedHistory = savedHistory.slice(0, 10);
        localStorage.setItem(historyKey, JSON.stringify(savedHistory));
        setChatHistory(savedHistory);
    }, [messages, sessionId, currentUser]);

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
            if (!currentUser) {
                setMessages([{ role: 'assistant', content: "Hello! I'm Aqua. I see you're browsing as a guest. Please log in for full assistance!" }]);
                return;
            }

            try {
                const { data } = await supabase.from('system_settings').select('value').eq('key', 'ai_config').single();
                if (data?.value) {
                    setAiConfig(data.value);
                    setMessages([{ role: 'assistant', content: data.value.welcomeMessage }]);
                } else {
                    setMessages([{ role: 'assistant', content: aiConfig.welcomeMessage }]);
                }
            } catch (err) {
                setMessages([{ role: 'assistant', content: aiConfig.welcomeMessage }]);
            }
        };

        fetchConfig();

        if (!currentUser) return;

        const channel = supabase.channel('system_settings_changes').on('postgres_changes', { event: 'UPDATE', table: 'system_settings', filter: 'key=eq.ai_config' }, (payload) => {
            if (payload.new?.value) setAiConfig(payload.new.value);
        }).subscribe();

        return () => supabase.removeChannel(channel);
    }, [currentUser]);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim() || loading) return;

        const userMessage = input.trim();
        setInput('');
        setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
        setLoading(true);

        try {
            // Check for Hand-Picked Man-Made Reply first
            const manMadeReply = findManMadeReply(userMessage);
            
            let aiResponse;
            if (manMadeReply) {
                // Simulate a slight delay for a "human" feel
                await new Promise(resolve => setTimeout(resolve, 800));
                aiResponse = manMadeReply;
            } else {
                aiResponse = await getAIChatResponse(messages, userMessage, currentUser?.id);
            }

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

            setMessages(prev => [...prev, {
                role: 'assistant',
                content: cleanResponse,
                showHandoff: cleanResponse.includes("Offline Mode") || cleanResponse.includes("admin staff") || cleanResponse.includes("support queue"),
                deepLinks: extractedLinks
            }]);
        } catch (error) {
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: "I'm having trouble connecting to my neural core. Please try again in a moment!",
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
            await supabase.from('support_tickets').insert([{
                user_id: currentUser.id,
                user_name: currentUser.name,
                subject: 'AI Handoff Request',
                description: `User requested assistance after chatting with Aqua.`,
                status: 'Open',
                priority: 'Medium'
            }]);
            
            setMessages(prev => [...prev, { role: 'assistant', content: "Notified! I am transferring you to our Live Support channel now..." }]);
            
            // Wait a moment for the user to read before redirecting
            setTimeout(() => {
                navigate('/messages', { state: { initialMsg: "Hello, I was just chatting with Aqua and I need further assistance from a staff member." } });
                setIsOpen(false);
            }, 1500);

        } catch (err) {
            setMessages(prev => [...prev, { role: 'assistant', content: "Failed to alert staff. Please use the Support Hub." }]);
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
                                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-100">Neural Link Active</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 relative z-10">
                                    <motion.button 
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setShowHistory(!showHistory);
                                        }} 
                                        whileHover={{ scale: 1.1 }}
                                        whileTap={{ scale: 0.9 }}
                                        className={`p-3 rounded-2xl transition-all cursor-pointer ${showHistory ? 'bg-white/30' : 'bg-white/10 hover:bg-white/20'}`} 
                                    >
                                        <History className="w-5 h-5" />
                                    </motion.button>
                                    <motion.button 
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            toggleExpand();
                                        }} 
                                        whileHover={{ scale: 1.1 }}
                                        whileTap={{ scale: 0.9 }}
                                        className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-all cursor-pointer" 
                                    >
                                        {isExpanded ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                                    </motion.button>
                                    <motion.button 
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setIsOpen(false); 
                                            setIsExpanded(false);
                                        }} 
                                        whileHover={{ scale: 1.1 }}
                                        whileTap={{ scale: 0.9 }}
                                        className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-all cursor-pointer"
                                    >
                                        <X className="w-6 h-6" />
                                    </motion.button>
                                </div>
                            </div>
                            <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/80 custom-scrollbar">
                                {messages.map((msg, i) => (
                                    <motion.div initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                        <div className={`max-w-[85%] px-5 py-4 rounded-[24px] text-sm font-bold shadow-sm flex flex-col ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white text-slate-700 border border-slate-100 rounded-tl-none'}`}>
                                            <span className="whitespace-pre-wrap">{msg.content}</span>
                                            {msg.deepLinks?.length > 0 && (
                                                <div className="mt-4 pt-4 border-t border-blue-100 flex flex-col gap-2">
                                                    {msg.deepLinks.map((link, idx) => (
                                                        <button key={idx} onClick={() => { navigate(link.path); setIsOpen(false); }} className="w-full py-2.5 bg-indigo-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-indigo-500/20 hover:bg-indigo-600 transition-all flex items-center justify-center gap-2">
                                                            {link.label} 👉
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                            {msg.showHandoff && (
                                                <div className="mt-4 pt-4 border-t border-rose-100">
                                                    <button onClick={handleHandoff} className="w-full py-3 bg-gradient-to-r from-rose-600 to-rose-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-rose-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2">
                                                        <User className="w-4 h-4" /> Bridge to Staff 👉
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
                            <form onSubmit={handleSend} className="p-6 bg-white border-t border-slate-50">
                                <div className="relative group">
                                    <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything..." disabled={aiConfig.isMaintenance || loading} className="w-full bg-slate-100 border-none rounded-[24px] py-4.5 pl-7 pr-16 text-sm font-bold text-slate-700 focus:ring-4 focus:ring-blue-600/10 focus:bg-white transition-all outline-none" />
                                    <button type="submit" disabled={loading || !input.trim() || aiConfig.isMaintenance} className="absolute right-2 top-2 w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-500/20 hover:scale-110 active:scale-90 disabled:opacity-50 transition-all">
                                        <Send className="w-5 h-5" />
                                    </button>
                                </div>
                                <div className="mt-4 flex items-center justify-center gap-2">
                                    <Sparkles className="w-3.5 h-3.5 text-blue-500 animate-pulse" />
                                    <span className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em]">Neural Engine Online</span>
                                </div>
                            </form>
                        </motion.div>
                    )}
                </AnimatePresence>
                {!isOpen && <AquaMascot isOpen={isOpen} setIsOpen={setIsOpen} dragRef={constraintsRef} mascotName={aiConfig.mascotName} />}
            </div>
        </>
    );
}
