import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Droplets, AlertTriangle, CheckCircle, Info, Sparkles } from 'lucide-react';

const AquaMascot = () => (
    <div className="relative w-32 h-32 bg-gradient-to-b from-blue-300 via-blue-500 to-blue-700 rounded-full rounded-tr-none -rotate-45 shadow-2xl flex flex-col items-center justify-center border-4 border-white/30 backdrop-blur-sm z-50">
        <div className="rotate-45 w-full h-full flex flex-col items-center justify-center">
            <div className="absolute top-4 right-8 w-8 h-4 bg-white/40 rounded-full blur-[3px]"></div>
            <div className="flex gap-4 mb-3 mt-3">
                <motion.div animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ repeat: Infinity, duration: 3, times: [0, 0.9, 0.95, 1] }} className="w-5 h-8 bg-slate-900 rounded-full relative overflow-hidden">
                    <div className="absolute top-1 right-1 w-2 h-2 bg-white rounded-full"></div>
                </motion.div>
                <motion.div animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ repeat: Infinity, duration: 3, times: [0, 0.9, 0.95, 1] }} className="w-5 h-8 bg-slate-900 rounded-full relative overflow-hidden">
                    <div className="absolute top-1 right-1 w-2 h-2 bg-white rounded-full"></div>
                </motion.div>
            </div>
            <motion.div animate={{ scaleX: [1, 1.2] }} className="w-8 h-4 border-b-4 border-slate-900 rounded-full"></motion.div>
        </div>
    </div>
);

export default function AquaAdviceModal({ isOpen, onClose, category, advice, severity }) {
    if (!isOpen) return null;

    const getSeverityStyles = () => {
        switch (severity) {
            case 'High': return 'text-rose-600 bg-rose-50 border-rose-100';
            case 'Medium': return 'text-amber-600 bg-amber-50 border-amber-100';
            default: return 'text-blue-600 bg-blue-50 border-blue-100';
        }
    };

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
                <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 20 }}
                    className="relative w-full max-w-lg bg-white rounded-[40px] shadow-4xl overflow-hidden border border-white/20"
                >
                    {/* Background decoration */}
                    <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl -mr-32 -mt-32"></div>

                    <div className="p-8 md:p-12">
                        <div className="flex flex-col items-center text-center">
                            <motion.div
                                animate={{ y: [0, -10, 0] }}
                                transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                                className="mb-8"
                            >
                                <AquaMascot />
                            </motion.div>

                            <div className="space-y-4 relative z-10 w-full">
                                <div className="flex items-center justify-center gap-2 mb-2">
                                    <Sparkles className="w-5 h-5 text-blue-500 animate-pulse" />
                                    <h2 className="text-2xl font-black text-slate-800 tracking-tight uppercase">Aqua's Smart Advice</h2>
                                </div>

                                <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-widest ${getSeverityStyles()}`}>
                                    {severity === 'High' ? <AlertTriangle size={12} /> : <Info size={12} />}
                                    Detected: {category}
                                </div>

                                <div className="bg-slate-50 p-6 rounded-[28px] border border-slate-100 relative">
                                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-6 h-6 bg-slate-50 rotate-45 border-t border-l border-slate-100"></div>
                                    <p className="text-slate-600 font-bold leading-relaxed serif italic">
                                        "{advice}"
                                    </p>
                                </div>
                            </div>

                            <div className="mt-10 w-full flex items-center gap-4">
                                <button
                                    onClick={onClose}
                                    className="flex-1 py-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-[24px] font-black text-sm uppercase tracking-widest shadow-2xl shadow-blue-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3"
                                >
                                    <CheckCircle size={18} />
                                    Got it, Aqua!
                                </button>
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={onClose}
                        className="absolute top-6 right-6 p-3 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-2xl transition-all"
                    >
                        <X size={20} />
                    </button>
                </motion.div>
            </div>
        </AnimatePresence>
    );
}
