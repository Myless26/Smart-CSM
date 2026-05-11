import React, { useState, useEffect } from 'react';
import { usePreferences } from '../../context/PreferencesContext';
import { useTranslation } from '../../utils/translations';
import { getCurrentUser } from '../../utils/auth';
import Sidebar from '../../components/Sidebar';
import DashboardHeader from '../../components/common/DashboardHeader';
import { Settings, Moon, Sun, Monitor, Languages, CheckCircle2, Save } from 'lucide-react';
import { motion } from 'framer-motion';

export default function AdminSettings() {
    const { theme, setTheme, language, setLanguage } = usePreferences();
    const { t } = useTranslation(language);
    const user = getCurrentUser();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    
    // Draft states for pending changes
    const [draftTheme, setDraftTheme] = useState(theme);
    const [draftLanguage, setDraftLanguage] = useState(language);
    const [isSaving, setIsSaving] = useState(false);
    const [notification, setNotification] = useState(null);

    // Keep drafts synced if global state changes externally
    useEffect(() => {
        setDraftTheme(theme);
        setDraftLanguage(language);
    }, [theme, language]);

    const themeOptions = [
        { id: 'light', icon: <Sun size={24} />, title: 'Light Mode', desc: 'Clean, bright, and legible design' },
        { id: 'dark', icon: <Moon size={24} />, title: 'Dark Mode', desc: 'Sleek, dark aesthetic for reduced strain' },
        { id: 'oled', icon: <Monitor size={24} />, title: 'OLED Pure Black', desc: 'Deepest blacks for modern displays' }
    ];

    const langOptions = [
        { id: 'EN', title: 'English', desc: 'Global Standard' },
        { id: 'TL', title: 'Tagalog', desc: 'Local Filipino' },
        { id: 'Ceb', title: 'Cebuano', desc: 'Regional Bisaya' }
    ];

    const handleSaveChanges = () => {
        setIsSaving(true);
        
        // Apply changes to the global context
        setTimeout(() => {
            setTheme(draftTheme);
            setLanguage(draftLanguage);
            setIsSaving(false);
            
            // Show success toast
            setNotification({ type: 'success', message: 'System Preferences updated successfully!' });
            setTimeout(() => setNotification(null), 3000);
        }, 800); // Small artificial delay for premium feel
    };

    const hasChanges = draftTheme !== theme || draftLanguage !== language;

    return (
        <div className="bg-white dark:bg-slate-900">
            <Sidebar isOpen={sidebarOpen} toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
            
            <main className="dashboard-main flex flex-col h-screen overflow-hidden relative bg-white dark:bg-slate-900">
                <DashboardHeader 
                    user={user}
                    title="Appearance & Preferences"
                    subtitle="Customize Your Dashboard Experience"
                    icon={<Settings />}
                />

                {/* Floating Notification */}
                {notification && (
                    <motion.div 
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="absolute top-24 left-1/2 -translate-x-1/2 z-50 bg-emerald-500 text-white px-6 py-3 rounded-full shadow-lg shadow-emerald-500/30 font-bold flex items-center gap-2"
                    >
                        <CheckCircle2 size={18} />
                        {notification.message}
                    </motion.div>
                )}

                <div className="flex-1 overflow-y-auto custom-scrollbar pb-32">
                    <div className="max-w-4xl mx-auto space-y-12 px-4">
                        
                        {/* Theme Section */}
                        <section className="animate-fade-in" style={{ animationDelay: '0.1s' }}>
                            <div className="mb-6 flex items-center gap-3">
                                <div className="p-3 bg-blue-100 text-blue-600 rounded-xl">
                                    <Monitor size={20} />
                                </div>
                                <div>
                                    <h2 className="text-xl font-black text-slate-800 tracking-tight">Visual Theme</h2>
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Select your preferred color scheme</p>
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                {themeOptions.map((opt) => (
                                    <motion.button
                                        whileHover={{ y: -5, scale: 1.02 }}
                                        whileTap={{ scale: 0.98 }}
                                        key={opt.id}
                                        onClick={() => { setTheme(opt.id); setDraftTheme(opt.id); }}
                                        className={`p-6 rounded-[24px] border-2 text-left transition-all relative overflow-hidden ${
                                            draftTheme === opt.id 
                                                ? 'bg-blue-50 border-blue-600 shadow-xl shadow-blue-500/20' 
                                                : 'bg-white border-slate-100 shadow-lg hover:border-blue-300'
                                        }`}
                                    >
                                        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 ${
                                            draftTheme === opt.id ? 'bg-blue-600 text-white shadow-lg' : 'bg-slate-100 text-slate-500'
                                        }`}>
                                            {opt.icon}
                                        </div>
                                        <h3 className={`text-lg font-black mb-2 ${draftTheme === opt.id ? 'text-blue-900' : 'text-slate-800'}`}>
                                            {opt.title}
                                        </h3>
                                        <p className="text-sm font-bold text-slate-500 line-clamp-2">
                                            {opt.desc}
                                        </p>
                                        {draftTheme === opt.id && (
                                            <motion.div 
                                                initial={{ scale: 0 }}
                                                animate={{ scale: 1 }}
                                                className="absolute top-6 right-6 text-blue-600"
                                            >
                                                <CheckCircle2 size={24} />
                                            </motion.div>
                                        )}
                                    </motion.button>
                                ))}
                            </div>
                        </section>

                        {/* Language Section */}
                        <section className="animate-fade-in" style={{ animationDelay: '0.2s' }}>
                            <div className="mb-6 flex items-center gap-3">
                                <div className="p-3 bg-indigo-100 text-indigo-600 rounded-xl">
                                    <Languages size={20} />
                                </div>
                                <div>
                                    <h2 className="text-xl font-black text-slate-800 tracking-tight">System Language</h2>
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Choose dashboard language</p>
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                {langOptions.map((opt) => (
                                    <motion.button
                                        whileHover={{ y: -5, scale: 1.02 }}
                                        whileTap={{ scale: 0.98 }}
                                        key={opt.id}
                                        onClick={() => setDraftLanguage(opt.id)}
                                        className={`p-6 rounded-[24px] border-2 text-left transition-all relative overflow-hidden ${
                                            draftLanguage === opt.id 
                                                ? 'bg-indigo-50 border-indigo-600 shadow-xl shadow-indigo-500/20' 
                                                : 'bg-white border-slate-100 shadow-lg hover:border-indigo-300'
                                        }`}
                                    >
                                        <div className={`text-3xl font-black mb-4 ${draftLanguage === opt.id ? 'text-indigo-600' : 'text-slate-300'}`}>
                                            {opt.id}
                                        </div>
                                        <h3 className={`text-lg font-black mb-2 ${draftLanguage === opt.id ? 'text-indigo-900' : 'text-slate-800'}`}>
                                            {opt.title}
                                        </h3>
                                        <p className="text-sm font-bold text-slate-500">
                                            {opt.desc}
                                        </p>
                                        {draftLanguage === opt.id && (
                                            <motion.div 
                                                initial={{ scale: 0 }}
                                                animate={{ scale: 1 }}
                                                className="absolute top-6 right-6 text-indigo-600"
                                            >
                                                <CheckCircle2 size={24} />
                                            </motion.div>
                                        )}
                                    </motion.button>
                                ))}
                            </div>
                        </section>

                    </div>
                </div>

                {/* Floating Save Bar */}
                <div className={`absolute bottom-0 left-0 right-0 p-6 bg-white/80 backdrop-blur-md border-t border-slate-200 transition-transform duration-500 ${hasChanges ? 'translate-y-0' : 'translate-y-full'}`}>
                    <div className="max-w-4xl mx-auto flex items-center justify-between">
                        <div>
                            <p className="text-slate-800 font-black">Unsaved Changes</p>
                            <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Apply your selections to update the system</p>
                        </div>
                        <div className="flex gap-4">
                            <button 
                                onClick={() => {
                                    setDraftTheme(theme);
                                    setDraftLanguage(language);
                                }}
                                className="px-6 py-3 rounded-xl text-slate-600 font-bold hover:bg-slate-100 transition-colors"
                            >
                                Discard
                            </button>
                            <button 
                                onClick={handleSaveChanges}
                                disabled={isSaving}
                                className="px-8 py-3 rounded-xl bg-blue-600 text-white font-black shadow-lg shadow-blue-500/30 hover:bg-blue-700 hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
                            >
                                {isSaving ? (
                                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                ) : (
                                    <Save size={18} />
                                )}
                                {isSaving ? 'Saving...' : 'Apply Changes'}
                            </button>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
