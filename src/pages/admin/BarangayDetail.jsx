
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../../utils/supabaseClient';
import Sidebar from '../../components/Sidebar';
import DashboardHeader from '../../components/common/DashboardHeader';
import { 
    Users, 
    AlertCircle, 
    CheckCircle, 
    Clock, 
    ChevronLeft, 
    Search, 
    Filter,
    MoreVertical,
    MapPin,
    Phone,
    Mail,
    Trash2,
    Edit,
    ArrowRight,
    Activity,
    Shield
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePreferences } from '../../context/PreferencesContext';
import { useTranslation } from '../../utils/translations';
import { getCurrentUser } from '../../utils/auth';

export default function BarangayDetail() {
    const { name } = useParams();
    const navigate = useNavigate();
    const decodedName = decodeURIComponent(name);
    const [user, setUser] = useState(() => getCurrentUser());
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [residents, setResidents] = useState([]);
    const [incidents, setIncidents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState('residents'); // 'residents' or 'incidents'
    const { language } = usePreferences() || { language: 'EN' };
    const { t } = useTranslation(language);

    useEffect(() => {
        fetchData();
    }, [decodedName]);

    const fetchData = async () => {
        try {
            setLoading(true);
            
            // Fetch Residents
            const { data: resData, error: resError } = await supabase
                .from('profiles')
                .select('*')
                .eq('barangay', decodedName);
            
            if (resError) throw resError;
            setResidents(resData || []);

            // Fetch Incidents (filtering by location or potentially a barangay column if it exists)
            // For now, we'll search the location string
            const { data: incData, error: incError } = await supabase
                .from('incidents')
                .select('*')
                .ilike('location', `%${decodedName}%`);
            
            if (incError) throw incError;
            setIncidents(incData || []);

        } catch (err) {
            console.error('Error fetching barangay data:', err);
        } finally {
            setLoading(false);
        }
    };

    const filteredResidents = residents.filter(r => 
        (r.full_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (r.email || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    const filteredIncidents = incidents.filter(i => 
        (i.type || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (i.description || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    const stats = {
        residents: residents.length,
        activeIncidents: incidents.filter(i => i.status !== 'Resolved').length,
        resolvedIncidents: incidents.filter(i => i.status === 'Resolved').length,
    };

    return (
        <div className="dashboard-layout">
            <Sidebar isOpen={sidebarOpen} toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
            
            <main className="dashboard-main bg-slate-50/50">
                <DashboardHeader
                    user={user}
                    onUpdateUser={setUser}
                    title={decodedName}
                    subtitle={`Localized Management Hub • Malaybalay City`}
                    icon={<MapPin size={28} />}
                    iconBgColor="bg-blue-600"
                    searchQuery={searchTerm}
                    setSearchQuery={setSearchTerm}
                    placeholder={`Search in ${decodedName}...`}
                />

                <div className="p-8 max-w-7xl mx-auto">
                    {/* Back Button & Actions */}
                    <div className="flex items-center justify-between mb-8">
                        <button 
                            onClick={() => navigate('/admin/config')}
                            className="flex items-center gap-2 text-slate-500 hover:text-blue-600 font-bold transition-all group"
                        >
                            <div className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center group-hover:border-blue-200 group-hover:bg-blue-50 transition-all">
                                <ChevronLeft size={18} />
                            </div>
                            Back to Management Hub
                        </button>

                        <div className="flex gap-2">
                            <button className="px-6 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-black transition-all shadow-lg shadow-slate-200">
                                Broadcast Advisory
                            </button>
                        </div>
                    </div>

                    {/* KPI Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                        <KPIColCard 
                            label="Total Residents" 
                            value={stats.residents} 
                            icon={<Users size={24} />} 
                            color="bg-blue-600"
                        />
                        <KPIColCard 
                            label="Active Incidents" 
                            value={stats.activeIncidents} 
                            icon={<AlertCircle size={24} />} 
                            color="bg-rose-500"
                            animate={stats.activeIncidents > 0}
                        />
                        <KPIColCard 
                            label="Resolved Cases" 
                            value={stats.resolvedIncidents} 
                            icon={<CheckCircle size={24} />} 
                            color="bg-emerald-500"
                        />
                    </div>

                    {/* Tab Navigation */}
                    <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden">
                        <div className="flex border-b border-slate-50">
                            <button 
                                onClick={() => setActiveTab('residents')}
                                className={`flex-1 py-6 font-black text-sm uppercase tracking-widest transition-all relative ${activeTab === 'residents' ? 'text-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
                            >
                                <div className="flex items-center justify-center gap-3">
                                    <Users size={18} />
                                    Resident Directory
                                    <span className="ml-2 px-2 py-0.5 bg-slate-100 text-slate-500 rounded-md text-[10px]">{stats.residents}</span>
                                </div>
                                {activeTab === 'residents' && <motion.div layoutId="activeTabUnderline" className="absolute bottom-0 left-0 right-0 h-1 bg-blue-600" />}
                            </button>
                            <button 
                                onClick={() => setActiveTab('incidents')}
                                className={`flex-1 py-6 font-black text-sm uppercase tracking-widest transition-all relative ${activeTab === 'incidents' ? 'text-rose-600' : 'text-slate-400 hover:text-slate-600'}`}
                            >
                                <div className="flex items-center justify-center gap-3">
                                    <Activity size={18} />
                                    Incident Reports
                                    <span className="ml-2 px-2 py-0.5 bg-rose-50 text-rose-500 rounded-md text-[10px]">{stats.activeIncidents}</span>
                                </div>
                                {activeTab === 'incidents' && <motion.div layoutId="activeTabUnderline" className="absolute bottom-0 left-0 right-0 h-1 bg-rose-600" />}
                            </button>
                        </div>

                        <div className="p-8">
                            <AnimatePresence mode="wait">
                                {activeTab === 'residents' ? (
                                    <motion.div 
                                        key="residents"
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: 20 }}
                                        className="space-y-4"
                                    >
                                        {filteredResidents.length > 0 ? (
                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                                {filteredResidents.map(res => (
                                                    <ResidentCard key={res.id} resident={res} />
                                                ))}
                                            </div>
                                        ) : (
                                            <EmptyState icon={<Users size={48} />} message="No residents found in this area." />
                                        )}
                                    </motion.div>
                                ) : (
                                    <motion.div 
                                        key="incidents"
                                        initial={{ opacity: 0, x: 20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: -20 }}
                                        className="space-y-4"
                                    >
                                         {filteredIncidents.length > 0 ? (
                                            <div className="space-y-4">
                                                {filteredIncidents.map(inc => (
                                                    <IncidentRow key={inc.id} incident={inc} />
                                                ))}
                                            </div>
                                        ) : (
                                            <EmptyState icon={<Activity size={48} />} message="No incident reports for this area." />
                                        )}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}

function KPIColCard({ label, value, icon, color, animate }) {
    return (
        <motion.div 
            whileHover={{ y: -5 }}
            className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm flex items-center gap-6 group"
        >
            <div className={`p-4 ${color} text-white rounded-2xl shadow-lg group-hover:scale-110 transition-transform ${animate ? 'animate-pulse' : ''}`}>
                {icon}
            </div>
            <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">{label}</p>
                <h3 className="text-3xl font-black text-slate-900">{value}</h3>
            </div>
        </motion.div>
    );
}

function ResidentCard({ resident }) {
    return (
        <div className="p-5 bg-slate-50 border border-slate-100 rounded-[2rem] hover:bg-white hover:border-blue-200 hover:shadow-xl hover:shadow-blue-500/5 transition-all group">
            <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center font-black text-blue-600 text-lg group-hover:bg-blue-600 group-hover:text-white transition-all">
                    {(resident.full_name || '?')[0]}
                </div>
                <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-slate-800 truncate">{resident.full_name}</h4>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{resident.role || 'Resident'}</p>
                </div>
                <button className="text-slate-300 hover:text-blue-600 transition-colors">
                    <MoreVertical size={18} />
                </button>
            </div>
            
            <div className="space-y-2">
                <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
                    <Mail size={12} />
                    <span className="truncate">{resident.email || 'No Email'}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
                    <Phone size={12} />
                    <span>{resident.phone || 'No Phone'}</span>
                </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center">
                <span className="text-[9px] font-black uppercase text-slate-300">Member since {new Date(resident.created_at).getFullYear()}</span>
                <button className="text-[10px] font-black text-blue-600 uppercase tracking-widest hover:underline flex items-center gap-1">
                    View <ArrowRight size={12} />
                </button>
            </div>
        </div>
    );
}

function IncidentRow({ incident }) {
    return (
        <div className="p-4 bg-white border border-slate-100 rounded-2xl hover:border-rose-200 transition-all flex items-center gap-6 group">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white font-black ${incident.severity === 'High' ? 'bg-rose-500' : incident.severity === 'Medium' ? 'bg-orange-500' : 'bg-blue-500'}`}>
                {incident.type[0]}
            </div>
            
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                    <h4 className="font-bold text-slate-800">{incident.type}</h4>
                    <span className={`px-2 py-0.5 rounded-md text-[8px] font-black uppercase ${incident.severity === 'High' ? 'bg-rose-50 text-rose-600' : 'bg-slate-50 text-slate-400'}`}>
                        {incident.severity} Priority
                    </span>
                </div>
                <p className="text-xs text-slate-500 line-clamp-1">{incident.description}</p>
            </div>

            <div className="hidden md:block text-right">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Status</p>
                <div className="flex items-center gap-2 justify-end">
                    <div className={`w-2 h-2 rounded-full ${incident.status === 'Resolved' ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'}`}></div>
                    <span className="text-xs font-bold text-slate-700">{incident.status}</span>
                </div>
            </div>

            <div className="flex items-center gap-2">
                <button className="p-2 text-slate-300 hover:text-blue-600 transition-all"><Edit size={18} /></button>
                <button className="p-2 text-slate-300 hover:text-rose-600 transition-all"><Trash2 size={18} /></button>
            </div>
        </div>
    );
}

function EmptyState({ icon, message }) {
    return (
        <div className="py-20 text-center bg-slate-50 rounded-[2rem] border-2 border-dashed border-slate-200">
            <div className="text-slate-200 mb-4 flex justify-center">
                {icon}
            </div>
            <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">{message}</p>
        </div>
    );
}
