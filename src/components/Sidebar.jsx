import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
    LayoutDashboard,
    FileText,
    Settings,
    LogOut,
    Menu,
    X,
    ChevronLeft,
    ChevronRight,
    MessageSquare,
    Droplets,
    AlertCircle,
    Clock,
    BarChart3,
    Map,
    Info,
    BookOpen,
    Database,
    Activity,
    Brain
} from 'lucide-react';
import { logoutUser, getCurrentUser } from '../utils/auth';
import { supabase } from '../utils/supabaseClient';
import { usePreferences } from '../context/PreferencesContext';
import { useTranslation } from '../utils/translations';

export default function Sidebar({ isOpen, toggleSidebar }) {
    const location = useLocation();
    const navigate = useNavigate();
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [logoutProgress, setLogoutProgress] = useState(0);
    const [user, setUser] = useState(null);
    const [isCollapsed, setIsCollapsed] = useState(() => {
        return localStorage.getItem('sidebar_collapsed') === 'true';
    });
    const { language } = usePreferences() || { language: 'EN' };
    const { t } = useTranslation(language);

    useEffect(() => {
        setUser(getCurrentUser());

        // Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
            if (event === 'SIGNED_OUT') {
                setUser(null);
            } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
                setUser(getCurrentUser());
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    // Sync CSS variable for main content margin - works across ALL pages
    useEffect(() => {
        const sidebarPx = isCollapsed ? '100px' : '280px';
        document.documentElement.style.setProperty('--active-sidebar-width', sidebarPx);
        localStorage.setItem('sidebar_collapsed', isCollapsed);
        // Also keep body class as fallback
        document.body.classList.toggle('sidebar-collapsed', isCollapsed);
    }, [isCollapsed]);

    const toggleCollapse = (e) => {
        e.stopPropagation();
        setIsCollapsed(!isCollapsed);
    };

    const isActive = (path) => location.pathname === path;

    const handleMobileClose = () => {
        if (window.innerWidth < 768) toggleSidebar();
    };

    const cancelLogout = () => {
        if (isLoggingOut) return;
        setShowLogoutModal(false);
        setLogoutProgress(0);
    };

    const isAdmin = user?.role === 'admin';

    return (
        <>
            <aside className={`sidebar ${isOpen ? 'open' : ''} ${isCollapsed ? 'collapsed' : ''} bg-white shadow-2xl shadow-blue-900/5`}>
                <div className="sidebar-header">
                    <Link
                        to={isAdmin ? '/admin' : '/dashboard'}
                        onClick={handleMobileClose}
                        className="flex items-center gap-3 no-underline group px-2 cursor-pointer overflow-hidden"
                    >
                        <div className="h-10 w-10 flex items-center justify-center bg-blue-600 rounded-xl shadow-lg shadow-blue-500/20 group-hover:rotate-6 transition-transform shrink-0">
                            <Droplets size={20} className="text-white" />
                        </div>
                        <span className="brand-title !text-2xl transition-all duration-300">
                            <span className="text-slate-900">Prime</span>
                            <span className="text-blue-600">Water</span>
                        </span>
                    </Link>

                    {/* Desktop Collapse Toggle */}
                    <button
                        onClick={toggleCollapse}
                        className="hidden md:flex absolute -right-4 top-1/2 -translate-y-1/2 w-8 h-8 bg-white border border-slate-200 rounded-full items-center justify-center text-slate-400 hover:text-blue-600 hover:border-blue-200 shadow-sm transition-all z-50 transform hover:scale-110"
                        title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                    >
                        {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
                    </button>

                    <button className="mobile-toggle md:hidden" onClick={toggleSidebar}>
                        <X size={24} className="text-slate-900" />
                    </button>
                </div>

                <nav className="sidebar-nav space-y-6 mt-8 flex-1 overflow-y-auto custom-scrollbar pr-2">
                    <div className="nav-section">
                        <span className="nav-label px-6 mb-4 block text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{t('main_menu')}</span>
                        <div className="space-y-2 px-3">
                            {/* SHARED OR ROLE-SPECIFIC DASHBOARD */}
                            <Link
                                to={isAdmin ? '/admin' : '/dashboard'}
                                onClick={handleMobileClose}
                                className={`nav-item cursor-pointer flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all group ${isActive(isAdmin ? '/admin' : '/dashboard') ? 'active bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-600'}`}
                            >
                                <LayoutDashboard size={20} className={isActive(isAdmin ? '/admin' : '/dashboard') ? 'text-white' : 'group-hover:text-blue-600'} />
                                <span className={`font-bold text-sm ${isCollapsed ? 'hidden' : 'block'}`}>{isAdmin ? t('admin_panel') : t('dashboard')}</span>
                            </Link>

                            {!isAdmin ? (
                                <>
                                    <Link to="/report-incident" onClick={handleMobileClose} className={`nav-item cursor-pointer flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all group ${isActive('/report-incident') ? 'active bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-600'}`}>
                                        <FileText size={20} className={isActive('/report-incident') ? 'text-white' : 'group-hover:text-blue-600'} />
                                        <span className="font-bold text-sm whitespace-nowrap">{t('report_incident')}</span>
                                    </Link>
                                    <Link to="/help" onClick={handleMobileClose} className={`nav-item cursor-pointer flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all group ${isActive('/help') ? 'active bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-600'}`}>
                                        <MessageSquare size={20} className={isActive('/help') ? 'text-white' : 'group-hover:text-blue-600'} />
                                        <span className="font-bold text-sm whitespace-nowrap">{t('ai_support')}</span>
                                    </Link>
                                    <Link to="/history" onClick={handleMobileClose} className={`nav-item cursor-pointer flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all group ${isActive('/history') ? 'active bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-600'}`}>
                                        <Clock size={20} className={isActive('/history') ? 'text-white' : 'group-hover:text-blue-600'} />
                                        <span className="font-bold text-sm whitespace-nowrap">{t('history')}</span>
                                    </Link>
                                    <Link to="/public-log" onClick={handleMobileClose} className={`nav-item cursor-pointer flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all group ${isActive('/public-log') ? 'active bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-600'}`}>
                                        <Activity size={20} className={isActive('/public-log') ? 'text-white' : 'group-hover:text-blue-600'} />
                                        <span className="font-bold text-sm whitespace-nowrap">{t('public_log')}</span>
                                    </Link>
                                    <Link to="/service-map" onClick={handleMobileClose} className={`nav-item cursor-pointer flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all group ${isActive('/service-map') ? 'active bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-600'}`}>
                                        <Map size={20} className={isActive('/service-map') ? 'text-white' : 'group-hover:text-blue-600'} />
                                        <span className="font-bold text-sm whitespace-nowrap">{t('service_map')}</span>
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <Link to="/admin/map" onClick={handleMobileClose} className={`nav-item cursor-pointer flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all group ${isActive('/admin/map') ? 'active bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-600'}`}>
                                        <Map size={20} className={isActive('/admin/map') ? 'text-white' : 'group-hover:text-blue-600'} />
                                        <span className="font-bold text-sm whitespace-nowrap">{t('command_center')}</span>
                                    </Link>
                                    <Link
                                        to="/admin/learning"
                                        onClick={handleMobileClose}
                                        className={`nav-item cursor-pointer flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all group ${isActive('/admin/learning') ? 'active bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-indigo-600'}`}
                                    >
                                        <Brain size={20} className={isActive('/admin/learning') ? 'text-white' : 'group-hover:text-indigo-600'} />
                                        <span className="font-bold text-sm whitespace-nowrap">{t('learning_center')}</span>
                                        {!isActive('/admin/learning') && (
                                            <div className="ml-auto w-2 h-2 bg-indigo-500 rounded-full animate-pulse"></div>
                                        )}
                                    </Link>
                                    <Link
                                        to="/admin/config"
                                        onClick={handleMobileClose}
                                        className={`nav-item cursor-pointer flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all group ${isActive('/admin/config') ? 'active bg-slate-900 text-white shadow-lg shadow-slate-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
                                    >
                                        <Settings size={20} className={isActive('/admin/config') ? 'text-white' : 'group-hover:text-slate-900'} />
                                        <span className="font-bold text-sm whitespace-nowrap">{t('management_hub')}</span>
                                    </Link>
                                    <Link
                                        to="/admin/audit"
                                        onClick={handleMobileClose}
                                        className={`nav-item cursor-pointer flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all group ${isActive('/admin/audit') ? 'active bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'text-slate-500 hover:bg-slate-50 hover:text-blue-600'}`}
                                    >
                                        <Database size={20} className={isActive('/admin/audit') ? 'text-white' : 'group-hover:text-blue-600'} />
                                        <span className="font-bold text-sm whitespace-nowrap">{t('system_audit')}</span>
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>


                </nav>

                <div className="sidebar-footer mt-auto pt-6 border-t border-slate-100 p-4">
                    <p className="text-[10px] text-center text-slate-400 font-bold uppercase tracking-widest">
                        Smart CSM v1.0
                    </p>
                </div>
            </aside>

            {/* Mobile Overlay */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[90] md:hidden animate-fade-in"
                    onClick={toggleSidebar}
                />
            )}

            {/* Logout Modal */}
            {showLogoutModal && createPortal(
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-fade-in" onClick={cancelLogout} />
                    <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl relative z-10 animate-scale-up border border-slate-100">
                        <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mb-6 mx-auto">
                            <LogOut size={32} />
                        </div>
                        <h3 className="text-xl font-black text-slate-900 text-center mb-2">Sign Out</h3>
                        <p className="text-slate-500 text-center text-sm font-medium mb-8 leading-relaxed">
                            Are you sure you want to end your secure session? You will need to log back in to access your dashboard.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={cancelLogout}
                                className="flex-1 px-6 py-3 rounded-xl border-2 border-slate-100 text-slate-600 font-bold hover:bg-slate-50 transition-all active:scale-95"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={async () => {
                                    setIsLoggingOut(true);
                                    setLogoutProgress(0);
                                    
                                    const startTime = Date.now();
                                    const duration = 3000;
                                    
                                    const interval = setInterval(async () => {
                                        const elapsed = Date.now() - startTime;
                                        const progress = Math.min(Math.floor((elapsed / duration) * 100), 100);
                                        setLogoutProgress(progress);
                                        
                                        if (elapsed >= duration) {
                                            clearInterval(interval);
                                            await logoutUser();
                                            setShowLogoutModal(false);
                                            navigate('/login');
                                        }
                                    }, 30);
                                }}
                                className="flex-1 px-6 py-3 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-700 shadow-lg shadow-rose-200 transition-all active:scale-95 flex items-center justify-center gap-2 overflow-hidden relative"
                            >
                                {isLoggingOut && (
                                    <div 
                                        className="absolute bottom-0 left-0 h-1 bg-white/30 transition-all duration-300"
                                        style={{ width: `${logoutProgress}%` }}
                                    />
                                )}
                                {isLoggingOut ? `${logoutProgress}%` : t('sign_out')}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}
