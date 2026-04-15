import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../../utils/supabaseClient';
import { getCurrentUser } from '../../utils/auth';
import {
    Search,
    MessageSquare,
    User,
    Send,
    Check,
    MoreVertical,
    Trash2,
    Info
} from 'lucide-react';
import { usePreferences } from '../../context/PreferencesContext';
import { useTranslation } from '../../utils/translations';

export default function SupportInbox() {
    const [admin, setAdmin] = useState(null);
    const [residents, setResidents] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const scrollRef = useRef(null);
    const { language } = usePreferences() || { language: 'EN' };
    const { t } = useTranslation(language);

    useEffect(() => {
        const user = getCurrentUser();
        if (user) {
            setAdmin(user);
            fetchResidents(user); // Pass user directly to avoid async state lag
        }

        const channel = supabase
            .channel('admin_inbox_realtime')
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'messages',
            }, (payload) => {
                // If it's for current admin, refresh
                if (payload.new.recipient_id === user?.id || payload.new.sender_id === user?.id) {
                    if (selectedUser && (payload.new.sender_id === selectedUser.id || payload.new.recipient_id === selectedUser.id)) {
                        setMessages(prev => {
                            // Avoid duplicates from optimistic updates
                            if (prev.some(m => m.id === payload.new.id)) return prev;
                            return [...prev, payload.new];
                        });
                    }
                    fetchResidents(user);
                }
            })
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, [selectedUser?.id]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const fetchResidents = async (currentUser = admin) => {
        if (!currentUser) return;
        try {
            const { data: users, error } = await supabase
                .from('profiles')
                .select('id, full_name, role, avatar_url')
                .eq('role', 'customer');

            if (error) throw error;

            // Fetch last messages for each resident
            const residentsWithLastMsg = await Promise.all((users || []).map(async (u) => {
                const { data: lastMsg } = await supabase
                    .from('messages')
                    .select('content, created_at')
                    .or(`and(sender_id.eq.${u.id},recipient_id.eq.${admin?.id}),and(sender_id.eq.${admin?.id},recipient_id.eq.${u.id})`)
                    .order('created_at', { ascending: false })
                    .limit(1)
                    .single();

                return {
                    ...u,
                    lastMsg: lastMsg?.content || 'No messages yet',
                    time: lastMsg ? new Date(lastMsg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
                    online: true
                };
            }));

            setResidents(residentsWithLastMsg);
            if (!selectedUser && residentsWithLastMsg.length > 0) setSelectedUser(residentsWithLastMsg[0]);
        } catch (err) {
            console.error('Fetch residents error:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchMessages = async (userId) => {
        if (!admin || !userId) return;
        try {
            const { data, error } = await supabase
                .from('messages')
                .select('*')
                .or(`and(sender_id.eq.${admin.id},recipient_id.eq.${userId}),and(sender_id.eq.${userId},recipient_id.eq.${admin.id})`)
                .order('created_at', { ascending: true });

            if (!error) setMessages(data);
        } catch (err) {
            console.error('Fetch messages error:', err);
        }
    };

    useEffect(() => {
        if (selectedUser) fetchMessages(selectedUser.id);
    }, [selectedUser, admin]);

    const handleSendMessage = async (e) => {
        e.preventDefault();
        if (!newMessage.trim() || isSending || !admin || !selectedUser) return;

        setIsSending(true);
        const msgContent = newMessage.trim();
        setNewMessage('');

        try {
            // Optimistic Update
            const optimisticMsg = {
                id: Math.random(),
                sender_id: admin.id,
                recipient_id: selectedUser.id,
                content: msgContent,
                created_at: new Date().toISOString(),
                status: 'sent'
            };
            setMessages(prev => [...prev, optimisticMsg]);

            const { error } = await supabase
                .from('messages')
                .insert([{
                    sender_id: admin.id,
                    recipient_id: selectedUser.id,
                    content: msgContent,
                    status: 'sent'
                }]);

            if (error) throw error;

            // Notification for resident
            await supabase.from('notifications').insert([{
                user_id: selectedUser.id,
                title: 'PrimeWater Support',
                message: msgContent,
                type: 'message',
                link: '/messages'
            }]);

        } catch (err) {
            console.error('Send message error:', err);
        } finally {
            setIsSending(false);
        }
    };

    return (
        <div className="flex bg-white rounded-[40px] shadow-2xl border border-slate-100 overflow-hidden h-[750px] animate-slide-up">
            {/* Resident List */}
            <div className="w-80 border-r border-slate-50 flex flex-col h-full bg-slate-50/30">
                <div className="p-6">
                    <div className="relative group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-hover:text-blue-500 transition-colors" size={16} />
                        <input
                            type="text"
                            placeholder="Search residents..."
                            className="w-full pl-12 pr-6 h-12 rounded-2xl bg-white border border-slate-100 font-bold text-xs uppercase tracking-widest outline-none focus:border-blue-500 transition-all shadow-sm"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-2 custom-scrollbar">
                    {residents.filter(r => r.full_name.toLowerCase().includes(searchQuery.toLowerCase())).map((res) => (
                        <div
                            key={res.id}
                            onClick={() => setSelectedUser(res)}
                            className={`p-4 rounded-[24px] flex items-center gap-4 cursor-pointer transition-all ${selectedUser?.id === res.id ? 'bg-white shadow-xl shadow-blue-500/5' : 'hover:bg-white/50'}`}
                        >
                            <div className="relative">
                                <div className="w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center font-black text-blue-600">
                                    {res.full_name[0]}
                                </div>
                                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-white rounded-full"></div>
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between mb-0.5">
                                    <h4 className="font-black text-slate-800 text-sm truncate">{res.full_name}</h4>
                                    <span className="text-[9px] font-bold text-slate-400">{res.time}</span>
                                </div>
                                <p className="text-xs text-slate-500 truncate font-medium">{res.lastMsg}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Chat Area */}
            <div className="flex-1 flex flex-col bg-white">
                {selectedUser ? (
                    <>
                        <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-white/80 backdrop-blur-md sticky top-0 z-10">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center font-black text-white text-lg shadow-lg">
                                    {selectedUser.full_name[0]}
                                </div>
                                <div>
                                    <h3 className="font-black text-slate-800 tracking-tight">{selectedUser.full_name}</h3>
                                    <div className="flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Active Resident</span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <button className="p-3 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"><Info size={20} /></button>
                                <button className="p-3 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"><MoreVertical size={20} /></button>
                            </div>
                        </div>

                        <div ref={scrollRef} className="flex-1 overflow-y-auto p-8 space-y-6 bg-slate-50/20 custom-scrollbar">
                            {messages.map((msg, i) => {
                                const isMe = msg.sender_id === admin?.id;
                                return (
                                    <div key={msg.id || i} className={`flex ${isMe ? 'justify-end' : 'justify-start'} animate-bubble-up`}>
                                        <div className="max-w-[70%]">
                                            <div className={`p-4 rounded-[28px] ${isMe ? 'bg-blue-600 text-white rounded-tr-none shadow-xl' : 'bg-white border border-slate-100 text-slate-700 rounded-tl-none shadow-sm'} font-medium text-sm leading-relaxed`}>
                                                {msg.content}
                                            </div>
                                            <div className={`mt-2 flex items-center gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
                                                <span className="text-[9px] font-bold text-slate-400 uppercase">{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                {isMe && <Check size={12} className="text-blue-500" />}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="p-6 bg-white border-t border-slate-50">
                            <form onSubmit={handleSendMessage} className="flex items-center gap-4 bg-slate-50 p-2 rounded-[30px] pr-4 border border-slate-100 focus-within:border-blue-200 transition-all">
                                <input
                                    type="text"
                                    value={newMessage}
                                    onChange={(e) => setNewMessage(e.target.value)}
                                    placeholder="Type your response..."
                                    className="flex-1 bg-transparent border-none outline-none font-bold text-sm text-slate-600 placeholder:text-slate-400 px-6"
                                />
                                <button
                                    type="submit"
                                    disabled={!newMessage.trim() || isSending}
                                    className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${newMessage.trim() ? 'bg-blue-600 text-white shadow-lg' : 'bg-slate-200 text-slate-400'}`}
                                >
                                    <Send size={18} fill={newMessage.trim() ? "currentColor" : "none"} />
                                </button>
                            </form>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-20 text-center">
                        <div className="w-24 h-24 bg-blue-50 rounded-[32px] flex items-center justify-center text-blue-500 mb-8 border border-blue-100">
                            <MessageSquare size={48} />
                        </div>
                        <h3 className="text-2xl font-black text-slate-800 mb-4">Support Command Center</h3>
                        <p className="text-slate-500 max-w-sm font-medium">Select a resident from the left to begin providing real-time assistance.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
