
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Sidebar from '../../components/Sidebar';
import { getUnclassifiedQueries, adaptQuery, retrainModel } from '../../utils/aiService';
import { getCurrentUser, isAuthenticated } from '../../utils/auth';
import { supabase } from '../../utils/supabaseClient';
import DashboardHeader from '../../components/common/DashboardHeader';

import {
    Bot,
    Search,
    RefreshCcw,
    CheckCircle,
    AlertCircle,
    Brain,
    Sparkles,
    Plus,
    X,
    Filter,
    ChevronRight,
    MessageSquare,
    Zap,
    Trash2,
    Clock,
    User,
    Save
} from 'lucide-react';


const INTENTS = [
    { id: 'report_leak', label: 'Report Leak' },
    { id: 'check_bill', label: 'Check Bill' },
    { id: 'no_supply', label: 'No Supply' },
    { id: 'payment_methods', label: 'Payment Methods' },
    { id: 'water_quality', label: 'Water Quality' },
    { id: 'bill_dispute', label: 'Bill Dispute' },
    { id: 'high_consumption', label: 'High Consumption' },
    { id: 'meter_issues', label: 'Meter Issues' },
    { id: 'water_safety', label: 'Water Safety' },
    { id: 'greeting', label: 'General Greeting' },
    { id: 'feedback', label: 'Feedback/Compliment' },
    { id: 'request_service', label: 'New Service Connection' },
    { id: 'emergency', label: 'Emergency/Accident' }
];

export default function AILearning() {
    const [user, setUser] = useState(() => getCurrentUser());
    const [queries, setQueries] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [retraining, setRetraining] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [selectedIntents, setSelectedIntents] = useState({});
    const [notification, setNotification] = useState(null);
    const [serverOffline, setServerOffline] = useState(false);
    const nudgeTimerRef = useRef(null);
    const navigate = useNavigate();

    // Manual Entry State
    const [manualText, setManualText] = useState('');
    const [manualIntent, setManualIntent] = useState('');
    const [addingManual, setAddingManual] = useState(false);

    // AI Configuration State
    const [aiSettings, setAiSettings] = useState({
        mascotName: 'Aqua',
        welcomeMessage: 'Hello! I am Aqua, your PrimeWater assistant. How can I help you today?',
        isMaintenance: false
    });
    const [savingSettings, setSavingSettings] = useState(false);



    useEffect(() => {
        if (!isAuthenticated()) {
            navigate('/login');
            return;
        }
        setUser(getCurrentUser());
        loadQueries();
        fetchAiConfig();
    }, [navigate]);

    const fetchAiConfig = async () => {
        try {
            const { data } = await supabase
                .from('system_settings')
                .select('value')
                .eq('key', 'ai_config')
                .single();
            if (data?.value) setAiSettings(data.value);
        } catch (err) {
            console.error('Error fetching AI settings:', err);
        }
    };

    const handleSaveAiSettings = async () => {
        setSavingSettings(true);
        try {
            const { error } = await supabase
                .from('system_settings')
                .upsert({ 
                    key: 'ai_config', 
                    value: aiSettings, 
                    updated_by: user?.id 
                });

            if (error) throw error;
            showNotification('System Configuration Updated!', 'success');
        } catch (err) {
            console.error('Error saving settings:', err);
            showNotification('Failed to save configuration', 'error');
        } finally {
            setSavingSettings(false);
        }
    };


    const loadQueries = async () => {
        setLoading(true);
        const data = await getUnclassifiedQueries();
        // If we got nothing and can't reach server, mark as offline
        if (!data || data.length === 0) {
            // Do a quick ping to distinguish "truly empty" from "server down"
            try {
                await fetch('http://localhost:8000/unclassified', { signal: AbortSignal.timeout(2000) });
                setServerOffline(false);
            } catch {
                setServerOffline(true);
            }
        } else {
            setServerOffline(false);
        }
        setQueries(data || []);
        setLoading(false);
    };

    const handleTeach = async (text) => {
        const intent = selectedIntents[text];
        if (!intent) {
            showNotification('Please select an intent first', 'error');
            return;
        }

        const res = await adaptQuery(text, intent);
        if (res.status === 'success') {
            showNotification('Aqua learned a new phrase!', 'success');
            // Remove from local list
            setQueries(queries.filter(q => q.text !== text));
            // Keep the retrain warning
            showNotification('Brain adaptation pending. Don\'t forget to click "Retrain Brain"!', 'warning');
        } else {
            showNotification(res.message || 'Error teaching Aqua', 'error');
        }
    };

    const handleManualAdd = async () => {
        if (!manualText || !manualIntent) {
            showNotification('Please fill in both the phrase and category.', 'warning');
            return;
        }

        setAddingManual(true);
        const res = await adaptQuery(manualText, manualIntent);
        
        if (res.status === 'success') {
            showNotification('New knowledge added to the dataset!', 'success');
            setManualText('');
            setManualIntent('');
            showNotification('Remember to "Retrain Brain" to activate this knowledge.', 'warning');
        } else {
            showNotification(res.message || 'Failed to add knowledge', 'error');
        }
        setAddingManual(false);
    };


    const handleRetrain = async () => {
        if (serverOffline) {
            showNotification('AI Server is offline. Please start the Python server on Port 8000 first.', 'error');
            return;
        }
        setRetraining(true);
        const res = await retrainModel();
        if (res.status === 'success') {
            showNotification('Adaptation Complete! Aqua has evolved.', 'success');
        } else if (res.isOffline) {
            setServerOffline(true);
            showNotification('AI Server went offline. Please restart Port 8000.', 'error');
        } else {
            showNotification(res.message || 'Retrain failed', 'error');
        }
        setRetraining(false);
    };

    const showNotification = (message, type = 'success') => {
        setNotification({ message, type });
        setTimeout(() => setNotification(null), 4000);
    };

    const filteredQueries = queries.filter(q =>
        q.text.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="dashboard-layout">
            <Sidebar isOpen={sidebarOpen} toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />

            <main className="dashboard-main overflow-y-auto relative">
                <DashboardHeader
                    user={user}
                    onUpdateUser={setUser}
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    title="Adaptation Center"
                    subtitle="Autonomous Self-Learning AI Environment"
                    icon={<Brain size={28} />}
                    iconBgColor="bg-blue-600"
                    action={
                        <button
                            onClick={handleRetrain}
                            disabled={retraining || serverOffline}
                            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold transition-all shadow-lg ${retraining || serverOffline
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:shadow-blue-500/20 hover:-translate-y-0.5 active:translate-y-0'
                                }`}
                        >
                            {retraining ? (
                                <>
                                    <RefreshCcw size={20} className="animate-spin" />
                                    Adapting Brain...
                                </>
                            ) : (
                                <>
                                    <Zap size={20} fill="currentColor" />
                                    Retrain Brain
                                </>
                            )}
                        </button>
                    }
                />

                {/* AI Server Offline Banner */}
                {serverOffline && (
                    <div className="mx-8 mt-4 px-6 py-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <AlertCircle size={20} className="text-amber-500 shrink-0" />
                            <div>
                                <p className="font-bold text-amber-800 text-sm">AI Server Offline (Port 8000)</p>
                                <p className="text-amber-600 text-xs">The local Python AI server is not running. Query fetching and retraining are unavailable.</p>
                            </div>
                        </div>
                        <button
                            onClick={loadQueries}
                            className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white text-xs font-bold rounded-xl hover:bg-amber-600 transition-all"
                        >
                            <RefreshCcw size={14} />
                            Retry
                        </button>
                    </div>
                )}

                <div className="p-8 max-w-6xl mx-auto">
                    {/* Direct Knowledge Entry (New Feature) */}
                    <div className="mb-12 bg-gradient-to-br from-slate-900 to-indigo-950 rounded-3xl p-8 text-white shadow-2xl relative overflow-hidden border border-white/10">
                        {/* Decorative background elements */}
                        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 blur-3xl -mr-20 -mt-20 rounded-full"></div>
                        <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/10 blur-3xl -ml-20 -mb-20 rounded-full"></div>
                        
                        <div className="relative flex flex-col lg:flex-row items-center gap-8">
                            <div className="flex-1">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="h-10 w-10 bg-white/10 backdrop-blur-md rounded-xl flex items-center justify-center border border-white/20">
                                        <Plus size={22} className="text-blue-400" />
                                    </div>
                                    <h2 className="text-2xl font-bold tracking-tight">Direct Knowledge Entry</h2>
                                </div>
                                <p className="text-indigo-100/70 mb-6 text-sm max-w-xl">
                                    Manually expand Aqua's datasets by adding specific commands, localized languages (Tagalog/Bisaya), or mission-critical questions directly to the brain.
                                </p>
                                
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-indigo-300 uppercase tracking-widest mb-2 px-1">Phrase or Command</label>
                                        <input 
                                            type="text" 
                                            placeholder="e.g. asa pwedeng mobayad?"
                                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/10 transition-all font-medium"
                                            value={manualText}
                                            onChange={(e) => setManualText(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-indigo-300 uppercase tracking-widest mb-2 px-1">Intent Category</label>
                                        <select 
                                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/10 transition-all font-medium appearance-none"
                                            value={manualIntent}
                                            onChange={(e) => setManualIntent(e.target.value)}
                                        >
                                            <option value="" className="text-slate-900">Select Purpose...</option>
                                            {INTENTS.map(intent => (
                                                <option key={intent.id} value={intent.id} className="text-slate-900">{intent.label}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                
                                <div className="mt-8 flex items-center gap-4">
                                    <button 
                                        onClick={handleManualAdd}
                                        disabled={addingManual}
                                        className="px-8 py-3 bg-white text-indigo-900 rounded-xl font-bold hover:bg-blue-50 transition-all shadow-xl shadow-blue-500/10 flex items-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {addingManual ? (
                                            <RefreshCcw size={18} className="animate-spin" />
                                        ) : (
                                            <Brain size={18} className="group-hover:scale-110 transition-transform" />
                                        )}
                                        Inject Knowledge
                                    </button>
                                    <div className="hidden sm:flex items-center gap-2 text-xs text-indigo-300/50 font-medium">
                                        <CheckCircle size={14} />
                                        Tagged as #manual-addition
                                    </div>
                                </div>
                            </div>
                            
                            <div className="hidden lg:block w-48 h-48 relative">
                                <div className="absolute inset-0 bg-blue-500/20 rounded-full animate-pulse-slow"></div>
                                <div className="absolute inset-4 bg-indigo-500/20 rounded-full animate-pulse-slow" style={{animationDelay: '1s'}}></div>
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <Zap size={64} className="text-blue-400 animate-bounce-slow" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* AI Assistant Configuration (Migrated from Dashboard) */}
                    <div className="mb-12 bg-white rounded-3xl p-8 border border-slate-200 shadow-xl shadow-slate-200/50">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 border-b border-slate-50 pb-6">
                            <div>
                                <h3 className="text-2xl font-black text-slate-800 tracking-tight">AI Assistant Configuration</h3>
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Personality & Maintenance Controls</p>
                            </div>
                            <button
                                onClick={handleSaveAiSettings}
                                disabled={savingSettings}
                                className="flex items-center gap-2 px-8 py-3 bg-blue-600 text-white rounded-xl font-black uppercase tracking-widest text-xs shadow-lg shadow-blue-500/30 hover:bg-blue-700 transition-all active:scale-95 disabled:opacity-50"
                            >
                                {savingSettings ? <RefreshCcw size={16} className="animate-spin" /> : <Save size={16} />}
                                Save Configuration
                            </button>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <div className="space-y-6">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 px-1">Mascot Display Name</label>
                                    <div className="relative group">
                                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-500 transition-colors">
                                            <Bot size={18} />
                                        </div>
                                        <input
                                            type="text"
                                            value={aiSettings.mascotName}
                                            onChange={e => setAiSettings({ ...aiSettings, mascotName: e.target.value })}
                                            className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-slate-700 font-bold focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500/50 outline-none transition-all"
                                            placeholder="e.g. Aqua"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 px-1">Welcome Message</label>
                                    <textarea
                                        value={aiSettings.welcomeMessage}
                                        onChange={e => setAiSettings({ ...aiSettings, welcomeMessage: e.target.value })}
                                        className="w-full px-5 py-4 rounded-2xl bg-slate-50 border border-slate-100 text-slate-700 font-bold focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500/50 outline-none transition-all h-32 resize-none"
                                        placeholder="Enter the first message Aqua says to users..."
                                    />
                                </div>
                            </div>

                            <div className="space-y-6">
                                <div className={`p-6 rounded-3xl border-2 transition-all ${aiSettings.isMaintenance ? 'bg-rose-50 border-rose-100 shadow-inner' : 'bg-emerald-50 border-emerald-100 shadow-sm'}`}>
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-3 rounded-2xl ${aiSettings.isMaintenance ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'}`}>
                                                <Zap size={24} />
                                            </div>
                                            <div>
                                                <h4 className={`text-sm font-black uppercase tracking-widest ${aiSettings.isMaintenance ? 'text-rose-700' : 'text-emerald-700'}`}>
                                                    System Availability
                                                </h4>
                                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter opacity-70">
                                                    {aiSettings.isMaintenance ? 'AI is currently offline for users' : 'AI is live and serving residents'}
                                                </p>
                                            </div>
                                        </div>
                                        <div 
                                            onClick={() => setAiSettings({ ...aiSettings, isMaintenance: !aiSettings.isMaintenance })}
                                            className={`w-14 h-8 rounded-full p-1 cursor-pointer transition-colors ${aiSettings.isMaintenance ? 'bg-rose-600' : 'bg-emerald-600'}`}
                                        >
                                            <motion.div 
                                                animate={{ x: aiSettings.isMaintenance ? 24 : 0 }}
                                                className="w-6 h-6 bg-white rounded-full shadow-lg"
                                            />
                                        </div>
                                    </div>
                                    <p className="text-xs font-medium text-slate-600 leading-relaxed mb-2">
                                        Enabling <b>Maintenance Mode</b> will prevent users from chatting with Aqua. Use this during major system updates to prevent AI instability.
                                    </p>
                                </div>

                                <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 flex items-start gap-4">
                                    <Sparkles className="text-blue-500 shrink-0 mt-1" size={20} />
                                    <div>
                                        <p className="text-xs font-bold text-slate-700 mb-1 italic">Pro Tip</p>
                                        <p className="text-[11px] text-slate-500 leading-relaxed">Changes saved here reflect <b>instantly</b> on all resident dashboards via real-time database synchronization. No restart required.</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>



                    {/* Learning Queue */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-12">
                        <div className="px-6 py-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="flex items-center gap-2">
                                <MessageSquare size={20} className="text-slate-400" />
                                <h2 className="font-bold text-slate-900">Unknown Query Queue</h2>
                            </div>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                                <input
                                    type="text"
                                    placeholder="Search queries..."
                                    className="pl-10 pr-4 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all w-full md:w-64"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                        </div>

                        {loading ? (
                            <div className="p-12 flex flex-col items-center justify-center gap-4">
                                <RefreshCcw size={32} className="text-blue-600 animate-spin" />
                                <p className="text-slate-500 font-medium">Scanning for unknown knowledge...</p>
                            </div>
                        ) : filteredQueries.length === 0 ? (
                            <div className="p-20 flex flex-col items-center justify-center gap-4">
                                <div className="h-20 w-20 bg-green-50 text-green-600 rounded-full flex items-center justify-center">
                                    <CheckCircle size={40} />
                                </div>
                                <div className="text-center">
                                    <h3 className="text-lg font-bold text-slate-900">Aqua is perfectly adapted</h3>
                                    <p className="text-slate-500 max-w-xs mx-auto">All recent user queries are understood. No new knowledge needed right now.</p>
                                </div>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200">
                                            <th className="px-6 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider">User Query</th>
                                            <th className="px-6 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider">Detected On</th>
                                            <th className="px-6 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider">Assign Intent</th>
                                            <th className="px-6 py-3 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {filteredQueries.map((q, idx) => (
                                            <tr key={idx} className="hover:bg-slate-50 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
                                                            <User size={16} />
                                                        </div>
                                                        <span className="text-sm font-semibold text-slate-900 italic">"{q.text}"</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="text-xs font-medium text-slate-400">
                                                        {new Date(q.timestamp).toLocaleString()}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <select
                                                        className="text-sm border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                                                        value={selectedIntents[q.text] || ''}
                                                        onChange={(e) => setSelectedIntents({ ...selectedIntents, [q.text]: e.target.value })}
                                                    >
                                                        <option value="">Select Category...</option>
                                                        {INTENTS.map(intent => (
                                                            <option key={intent.id} value={intent.id}>{intent.label}</option>
                                                        ))}
                                                    </select>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <button
                                                        onClick={() => handleTeach(q.text)}
                                                        className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-600 hover:text-white font-bold text-xs transition-all shadow-sm"
                                                    >
                                                        <Sparkles size={14} />
                                                        Teach Aqua
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>

                {/* Notifications */}
                {notification && (
                    <div className={`fixed bottom-8 right-8 z-50 px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-slide-up ${notification.type === 'error' ? 'bg-red-600 text-white' :
                        notification.type === 'warning' ? 'bg-orange-600 text-white' :
                            'bg-slate-900 text-white'
                        }`}>
                        {notification.type === 'error' ? <AlertCircle size={20} /> : <CheckCircle size={20} />}
                        <span className="font-semibold">{notification.message}</span>
                        <X size={18} className="ml-2 cursor-pointer opacity-70 hover:opacity-100" onClick={() => setNotification(null)} />
                    </div>
                )}
            </main>
        </div>
    );
}

