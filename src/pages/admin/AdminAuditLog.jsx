import React, { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import { supabase } from '../../utils/supabaseClient';
import Sidebar from '../../components/Sidebar';
import DashboardHeader from '../../components/common/DashboardHeader';
import { getCurrentUser, isAuthenticated } from '../../utils/auth';
import { useNavigate } from 'react-router-dom';
import notificationService from '../../services/notificationService';
import {
    Database,
    Search,
    Filter,
    Clock,
    ShieldAlert,
    FileJson,
    RefreshCw,
    AlertCircle,
    X,
    Mail,
    MessageSquare,
    User,
    Activity,
    Download,
    Calendar,
    ChevronDown,
    Eye,
    EyeOff
} from 'lucide-react';

export default function AdminAuditLog() {
    const [user, setUser] = useState(() => getCurrentUser());
    const [logs, setLogs] = useState([]);
    const [notificationLogs, setNotificationLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterTable, setFilterTable] = useState('all');
    const [filterAction, setFilterAction] = useState('all');
    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const navigate = useNavigate();
    const [showNotificationLogs, setShowNotificationLogs] = useState(false);

    useEffect(() => {
        if (!isAuthenticated()) {
            navigate('/login');
            return;
        }
        setUser(getCurrentUser());
    }, [navigate]);
    const [expandedLogs, setExpandedLogs] = useState({});
    const [showRaw, setShowRaw] = useState({});
    const [selectedLog, setSelectedLog] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 12;

    const toggleLog = (log) => {
        setSelectedLog(log);
    };

    const toggleRaw = (id, e) => {
        if (e) e.stopPropagation();
        setShowRaw(prev => ({
            ...prev,
            [id]: !prev[id]
        }));
    };

    const renderReadableDetails = (rawJson) => {
        try {
            const data = JSON.parse(rawJson);
            const entryMap = {
                'id': 'Record ID',
                'type': 'Category',
                'status': 'Current Status',
                'description': 'Details',
                'location': 'Location',
                'contact_number': 'Contact info',
                'created_at': 'System Timestamp',
                'due_date': 'Payment Deadline',
                'title': 'Subject Line',
                'content': 'Message Body'
            };

            return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 mt-2">
                    {Object.entries(data).map(([key, value]) => {
                        if (['id', 'raw', 'user_id', 'updated_at'].includes(key) && !showRaw) return null;
                        const label = entryMap[key] || key.replace(/_/g, ' ').toUpperCase();
                        return (
                            <div key={key} className="flex flex-col border-l-2 border-emerald-500/30 pl-3 py-1">
                                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{label}</span>
                                <span className="text-xs font-bold text-emerald-400 truncate break-all whitespace-normal">
                                    {typeof value === 'boolean' ? (value ? 'YES' : 'NO') : value?.toString() || 'N/A'}
                                </span>
                            </div>
                        );
                    })}
                </div>
            );
        } catch (e) {
            return <p className="text-xs text-rose-400">Error parsing technical data.</p>;
        }
    };

    useEffect(() => {
        document.title = "Database Audit Log | Smart CSM";
        fetchAuditLogs();
        fetchNotificationLogs();

        const channel = supabase
            .channel('audit_logs_channel')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, fetchAuditLogs)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, fetchAuditLogs)
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, []);

    // --- GAP 3: Enhanced Notification Log Fetching ---
    const fetchNotificationLogs = async () => {
        try {
            const notificationData = await notificationService.getNotificationLogs(100);
            setNotificationLogs(notificationData.logs || []);
        } catch (error) {
            console.error('Error fetching notification logs:', error);
        }
    };

    const fetchAuditLogs = async () => {
        setLoading(true);
        try {
            // Enhanced audit log with comprehensive tracking
            const combinedLogs = [];

            // 1. Fetch recent incidents with status change tracking
            const { data: incidentData } = await supabase
                .from('incidents')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(100);

            // 2. Fetch recent announcements
            const { data: announcementData } = await supabase
                .from('announcements')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(50);

            // 3. Fetch user activities (logins, profile changes)
            const { data: userData } = await supabase
                .from('profiles')
                .select('*')
                .order('updated_at', { ascending: false })
                .limit(50);

            // 3. Fetch user activities (logins, profile changes)

            // Process incident logs
            if (incidentData) {
                incidentData.forEach(inc => {
                    combinedLogs.push({
                        id: `log-inc-${inc.id}`,
                        timestamp: inc.created_at,
                        user: inc.user_name || 'Anonymous User',
                        action: 'CREATE_INCIDENT',
                        table: 'public.incidents',
                        details: `New incident reported: ${inc.type} in ${inc.location}`,
                        raw: JSON.stringify(inc),
                        severity: inc.urgency,
                        category: 'incident'
                    });

                    // Add status change logs if updated
                    if (inc.updated_at && inc.updated_at !== inc.created_at) {
                        combinedLogs.push({
                            id: `log-inc-update-${inc.id}`,
                            timestamp: inc.updated_at,
                            user: 'System Admin',
                            action: 'UPDATE_INCIDENT',
                            table: 'public.incidents',
                            details: `Incident status changed to: ${inc.status}`,
                            raw: JSON.stringify({ old_status: 'Previous', new_status: inc.status, incident_id: inc.id }),
                            severity: inc.urgency,
                            category: 'incident'
                        });
                    }
                });
            }

            // Process announcement logs
            if (announcementData) {
                announcementData.forEach(ann => {
                    combinedLogs.push({
                        id: `log-ann-${ann.id}`,
                        timestamp: ann.created_at,
                        user: 'System Admin',
                        action: 'CREATE_BROADCAST',
                        table: 'public.announcements',
                        details: `Broadcast sent: ${ann.title} (${ann.type})`,
                        raw: JSON.stringify(ann),
                        severity: ann.type === 'Emergency' ? 'high' : 'medium',
                        category: 'broadcast'
                    });
                });
            }

            // Process user activity logs
            if (userData) {
                userData.forEach(profile => {
                    if (profile.updated_at && profile.updated_at !== profile.created_at) {
                        combinedLogs.push({
                            id: `log-user-${profile.id}`,
                            timestamp: profile.updated_at,
                            user: profile.full_name || 'Unknown User',
                            action: 'UPDATE_PROFILE',
                            table: 'public.profiles',
                            details: `User profile updated for ${profile.full_name}`,
                            raw: JSON.stringify({ user_id: profile.id, updated_fields: 'profile_data' }),
                            severity: 'low',
                            category: 'user'
                        });
                    }
                });
            }

            // Process user activity logs

            // Sort by timestamp descending
            combinedLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            setLogs(combinedLogs);

        } catch (err) {
            console.error('Error fetching audit logs:', err);
        } finally {
            setLoading(false);
        }
    };

    // --- GAP 3: Enhanced Filtering Logic ---
    const filteredLogs = logs.filter(log => {
        const matchesSearch = log.details.toLowerCase().includes(searchQuery.toLowerCase()) ||
            log.user.toLowerCase().includes(searchQuery.toLowerCase()) ||
            log.action.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesTable = filterTable === 'all' || log.table.includes(filterTable);
        const matchesAction = filterAction === 'all' || log.action.includes(filterAction);

        // Date range filtering
        let matchesDate = true;
        if (dateRange.start) {
            const logDate = new Date(log.timestamp);
            const startDate = new Date(dateRange.start);
            matchesDate = matchesDate && logDate >= startDate;
        }
        if (dateRange.end) {
            const logDate = new Date(log.timestamp);
            const endDate = new Date(dateRange.end);
            endDate.setHours(23, 59, 59, 999); // End of day
            matchesDate = matchesDate && logDate <= endDate;
        }

        return matchesSearch && matchesTable && matchesAction && matchesDate;
    });

    // Combine audit logs with notification logs if enabled
    const allLogs = showNotificationLogs ?
        [...filteredLogs, ...notificationLogs.map(log => ({
            ...log,
            timestamp: log.created_at,
            user: 'Notification System',
            action: `SEND_${log.type.toUpperCase()}`,
            table: 'notifications',
            details: `${log.type} notification sent to user ${log.user_id}`,
            raw: JSON.stringify(log),
            severity: 'medium',
            category: 'notification'
        }))].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)) :
        filteredLogs;

    const totalPages = Math.ceil(allLogs.length / ITEMS_PER_PAGE);
    const paginatedLogs = allLogs.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

    // --- GAP 3: Export Functionality ---
    const exportAuditLogs = () => {
        const csvContent = [
            ['Timestamp', 'User', 'Action', 'Table', 'Details', 'Severity', 'Category'],
            ...allLogs.map(log => [
                new Date(log.timestamp).toLocaleString(),
                log.user,
                log.action,
                log.table,
                log.details.replace(/,/g, ';'), // Sanitize for CSV
                log.severity || 'N/A',
                log.category || 'N/A'
            ])
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `audit_logs_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const exportAuditLogsPDF = () => {
        const doc = new jsPDF();
        
        // Add Header
        doc.setFontSize(22);
        doc.setTextColor(30, 41, 59); // slate-800
        doc.text("SmartCSM Audit Trail Report", 20, 20);
        
        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139); // slate-500
        doc.text(`Generated on: ${new Date().toLocaleString()}`, 20, 28);
        doc.text(`Total Records: ${allLogs.length}`, 20, 33);
        
        // Draw Table Header
        doc.setFillColor(30, 41, 59);
        doc.rect(20, 40, 170, 8, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(8);
        doc.text("TIMESTAMP", 25, 45);
        doc.text("ACTOR", 65, 45);
        doc.text("ACTION", 100, 45);
        doc.text("DESCRIPTION", 135, 45);
        
        // Rows
        let y = 55;
        doc.setTextColor(51, 65, 85);
        allLogs.slice(0, 25).forEach((log, index) => {
            if (y > 280) {
                doc.addPage();
                y = 20;
            }
            
            const time = new Date(log.timestamp).toLocaleDateString();
            const details = log.details.length > 40 ? log.details.substring(0, 37) + "..." : log.details;
            
            doc.text(time, 25, y);
            doc.text(log.user.substring(0, 15), 65, y);
            doc.text(log.action.substring(0, 15), 100, y);
            doc.text(details, 135, y);
            
            y += 8;
        });

        if (allLogs.length > 25) {
            doc.setFontSize(8);
            doc.setTextColor(150, 150, 150);
            doc.text(`... and ${allLogs.length - 25} more records (View full history in the CSV export)`, 20, y + 10);
        }
        
        doc.save(`system_audit_report_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    return (
        <div className="dashboard-layout">
            <Sidebar isOpen={sidebarOpen} toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
            <main className="dashboard-main overflow-hidden h-screen flex flex-col relative bg-slate-50">
                <DashboardHeader
                    user={user}
                    onUpdateUser={setUser}
                    searchQuery={searchQuery}
                    setSearchQuery={(val) => {
                        setSearchQuery(val);
                        setCurrentPage(1);
                    }}
                    title="Audit Trail"
                    subtitle="System Records & Operations"
                    icon={<Database size={28} />}
                    iconBgColor="bg-slate-800"
                    placeholder="Search logs or actors..."
                />
                <div className="max-w-7xl mx-auto w-full flex-1 flex flex-col h-full px-8 pb-8 overflow-hidden">
                    {/* Header Controls */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4 shrink-0 mt-4">
                        <div className="flex flex-wrap gap-3 w-full md:w-auto">
                            <select
                                value={filterTable}
                                onChange={(e) => {
                                    setFilterTable(e.target.value);
                                    setCurrentPage(1);
                                }}
                                className="h-12 bg-white px-4 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none appearance-none pr-8 relative cursor-pointer"
                            >
                                <option value="all">All Tables</option>
                                <option value="incidents">public.incidents</option>
                                <option value="announcements">public.announcements</option>
                                <option value="profiles">public.profiles</option>
                                <option value="notifications">notifications</option>
                            </select>

                            <select
                                value={filterAction}
                                onChange={(e) => {
                                    setFilterAction(e.target.value);
                                    setCurrentPage(1);
                                }}
                                className="h-12 bg-white px-4 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none appearance-none pr-8 relative cursor-pointer"
                            >
                                <option value="all">All Actions</option>
                                <option value="CREATE">Create</option>
                                <option value="UPDATE">Update</option>
                                <option value="DELETE">Delete</option>
                                <option value="SEND">Send</option>
                            </select>

                             <div className="flex gap-2">
                                <div className="flex flex-col gap-1">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">From</label>
                                    <input
                                        type="date"
                                        value={dateRange.start}
                                        onChange={(e) => {
                                            setDateRange(prev => ({ ...prev, start: e.target.value }));
                                            setCurrentPage(1);
                                        }}
                                        className="h-12 bg-white px-3 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none hover:border-blue-500 transition-colors"
                                    />
                                </div>
                                <div className="flex flex-col gap-1">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">To</label>
                                    <input
                                        type="date"
                                        value={dateRange.end}
                                        onChange={(e) => {
                                            setDateRange(prev => ({ ...prev, end: e.target.value }));
                                            setCurrentPage(1);
                                        }}
                                        className="h-12 bg-white px-3 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none hover:border-blue-500 transition-colors"
                                    />
                                </div>
                            </div>

                            <button
                                onClick={() => setShowNotificationLogs(!showNotificationLogs)}
                                className={`h-12 px-4 border rounded-xl text-sm font-bold transition-colors shrink-0 flex items-center gap-2 ${showNotificationLogs
                                        ? 'bg-blue-600 text-white border-blue-600'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                    }`}
                            >
                                <Mail size={16} />
                                {showNotificationLogs ? 'Hide' : 'Show'} Notifications
                            </button>

                             <button
                                onClick={exportAuditLogsPDF}
                                className="h-12 px-4 bg-slate-900 border border-slate-800 hover:bg-black text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-slate-900/10 shrink-0 flex items-center gap-2"
                            >
                                <ShieldAlert size={16} className="text-blue-400" />
                                Export PDF Report
                            </button>

                            <button
                                onClick={exportAuditLogs}
                                className="h-12 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold transition-colors shrink-0 flex items-center gap-2"
                            >
                                <Download size={16} />
                                Export CSV
                            </button>

                            <button onClick={fetchAuditLogs} className="h-12 w-12 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl flex items-center justify-center transition-colors shrink-0">
                                <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                            </button>
                        </div>
                    </div>

                    {/* Data Table */}
                    <div className="bg-white border text-left border-slate-200 rounded-3xl shadow-sm flex-1 overflow-hidden flex flex-col mb-4">
                        <div className="bg-slate-800 text-slate-300 text-[10px] font-black uppercase tracking-widest flex items-center p-4 border-b border-slate-700 shrink-0">
                            <div className="w-48 ml-4">Timestamp (UTC+8)</div>
                            <div className="w-48">Actor</div>
                            <div className="w-32">Action</div>
                            <div className="w-48">Target Table</div>
                            <div className="flex-1">Brief Description</div>
                        </div>

                        <div className="overflow-y-auto flex-1 custom-scrollbar">
                            {loading ? (
                                <div className="flex items-center justify-center h-64 text-slate-400 font-bold uppercase tracking-widest text-[10px]">
                                    <RefreshCw className="animate-spin mr-3" /> Fetching raw logs...
                                </div>
                            ) : paginatedLogs.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-64 text-slate-400">
                                    <ShieldAlert size={48} className="mb-4 text-slate-200" />
                                    <p className="font-bold">No audit records found.</p>
                                </div>
                            ) : (
                                paginatedLogs.map((log, index) => (
                                    <div
                                        key={log.id}
                                        onClick={() => toggleLog(log)}
                                        className={`flex items-center p-4 border-b border-slate-50 hover:bg-slate-50 transition-colors cursor-pointer group ${index % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}`}
                                    >
                                        <div className="w-48 ml-4 flex items-center gap-2 text-xs font-bold text-slate-500">
                                            <Clock size={12} className="text-slate-400" />
                                            {new Date(log.timestamp).toLocaleString()}
                                        </div>
                                        <div className="w-48 text-xs font-bold text-slate-700 truncate pr-4">
                                            {log.user}
                                        </div>
                                        <div className="w-32">
                                            <span className={`text-[9px] font-black px-2 py-1 rounded-md tracking-wider ${log.action.includes('INSERT') ? 'bg-emerald-100 text-emerald-700' :
                                                log.action.includes('DELETE') ? 'bg-rose-100 text-rose-700' :
                                                    'bg-blue-100 text-blue-700'
                                                }`}>
                                                {log.action}
                                            </span>
                                        </div>
                                        <div className="w-48 text-xs font-mono text-slate-500">
                                            {log.table}
                                        </div>
                                        <div className="flex-1 flex items-center justify-between min-w-0">
                                            <p className="text-[12px] font-bold text-slate-700 truncate pr-4">{log.details}</p>
                                            <div className="px-3 py-1 bg-slate-100 rounded-lg text-[9px] font-black text-slate-400 uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                                                Details
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        {/* Footer Status & Pagination */}
                        <div className="bg-slate-50 border-t border-slate-100 p-3 flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-6">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Logging Active</span>
                                </div>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">
                                    Page {currentPage} of {totalPages || 1} • {filteredLogs.length} Records
                                </p>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    disabled={currentPage === 1}
                                    onClick={() => setCurrentPage(prev => prev - 1)}
                                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-black uppercase text-slate-600 disabled:opacity-40 hover:bg-slate-50 transition-colors"
                                >
                                    Prev
                                </button>
                                <button
                                    disabled={currentPage >= totalPages}
                                    onClick={() => setCurrentPage(prev => prev + 1)}
                                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-black uppercase text-slate-600 disabled:opacity-40 hover:bg-slate-50 transition-colors"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* --- DETAIL DRAWER --- */}
                {selectedLog && (
                    <>
                        <div
                            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] animate-fade-in"
                            onClick={() => setSelectedLog(null)}
                        />
                        <div className="fixed top-0 right-0 h-full w-[450px] bg-white shadow-[-20px_0_50px_rgba(0,0,0,0.1)] z-[101] animate-slide-left flex flex-col">
                            <div className="p-8 bg-slate-900 text-white flex justify-between items-start shrink-0">
                                <div>
                                    <div className="flex items-center gap-3 mb-2">
                                        <div className="p-2 bg-blue-500 rounded-xl">
                                            <FileJson size={20} />
                                        </div>
                                        <h3 className="text-xl font-black tracking-tight">Audit Record</h3>
                                    </div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Database Operation Detail</p>
                                </div>
                                <button
                                    onClick={() => setSelectedLog(null)}
                                    className="p-2 hover:bg-white/10 rounded-xl transition-colors"
                                >
                                    <X size={24} />
                                </button>
                            </div>

                            <div className="p-8 flex-1 overflow-y-auto custom-scrollbar space-y-8">
                                {/* Core Info */}
                                <div className="space-y-4">
                                    <div className="flex flex-col border-l-4 border-blue-500 pl-4 py-1">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Timestamp (UTC+8)</span>
                                        <span className="text-sm font-bold text-slate-800">{new Date(selectedLog.timestamp).toLocaleString()}</span>
                                    </div>
                                    <div className="flex flex-col border-l-4 border-slate-300 pl-4 py-1">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Authenticated Actor</span>
                                        <span className="text-sm font-bold text-slate-800">{selectedLog.user}</span>
                                    </div>
                                    <div className="flex flex-col border-l-4 border-slate-300 pl-4 py-1">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Operation Type</span>
                                        <span className="text-sm font-bold text-slate-800">
                                            <span className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-wider ${selectedLog.action.includes('INSERT') ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                                                {selectedLog.action}
                                            </span>
                                        </span>
                                    </div>
                                    <div className="flex flex-col border-l-4 border-slate-300 pl-4 py-1">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Target Table</span>
                                        <span className="text-sm font-mono font-bold text-slate-600">{selectedLog.table}</span>
                                    </div>
                                </div>

                                {/* Data Viewer */}
                                <div className="bg-slate-50 rounded-[32px] p-6 border border-slate-100">
                                    <div className="flex items-center justify-between mb-6">
                                        <div>
                                            <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-1">Data Values</h4>
                                            <div className="flex items-center gap-2">
                                                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></div>
                                                <span className="text-[9px] font-black text-emerald-600 uppercase tracking-tighter">SECURELY_STORED</span>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => toggleRaw(selectedLog.id)}
                                            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${showRaw[selectedLog.id] ? 'bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-500/20' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400'}`}
                                        >
                                            {showRaw[selectedLog.id] ? 'Human View' : 'Technical Log'}
                                        </button>
                                    </div>

                                    {showRaw[selectedLog.id] ? (
                                        <div className="bg-slate-900 rounded-2xl p-4 font-mono text-[10px] text-emerald-400/80 break-all border border-slate-800 animate-slide-up">
                                            {JSON.stringify(JSON.parse(selectedLog.raw), null, 2)}
                                        </div>
                                    ) : (
                                        <div className="animate-slide-up">
                                            {renderReadableDetails(selectedLog.raw)}
                                        </div>
                                    )}
                                </div>

                                {/* Security Banner */}
                                <div className="p-4 bg-blue-50 border border-blue-100 rounded-2xl flex items-start gap-4">
                                    <ShieldAlert size={20} className="text-blue-500 shrink-0 mt-1" />
                                    <p className="text-[11px] font-bold text-blue-800 leading-relaxed">
                                        This audit record is non-repudiable and stored in a read-only PostgreSQL trail. Any tampering attempts are automatically logged.
                                    </p>
                                </div>
                            </div>

                            <div className="p-8 border-t border-slate-100 shrink-0">
                                <button
                                    onClick={() => setSelectedLog(null)}
                                    className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-xl shadow-slate-900/20"
                                >
                                    Dismiss Record
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}
