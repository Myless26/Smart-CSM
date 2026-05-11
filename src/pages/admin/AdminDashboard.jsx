
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Sidebar from '../../components/Sidebar';
import { getCurrentUser, isAuthenticated, updateUserProfile, sendPasswordResetEmail } from '../../utils/auth';
import { supabase } from '../../utils/supabaseClient';
import { logAuditAction } from '../../utils/auditService';
import { createClient } from '@supabase/supabase-js';
import AdminAnalytics from '../../components/admin/AdminAnalytics';
import DashboardHeader from '../../components/common/DashboardHeader';
import {
    Activity,
    CheckCircle,
    Clock,
    AlertCircle,
    MoreHorizontal,
    Search,
    Bell,
    ChevronDown,
    Filter,
    Printer,
    Settings,
    CreditCard,
    FileText,
    Truck,
    Zap,
    Users,
    Trash2,
    Edit,
    X,
    Send,
    BarChart3,
    ArrowRight,
    ArrowLeft,
    MessageSquare,
    Bot,
    Copy,
    Download,
    ImageOff,
    Shield,
    Plus,
    Eye,
    EyeOff
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { SkeletonCard, SkeletonCircle, SkeletonText } from '../../components/SkeletonLoader';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { broadcastSmsToResidents } from '../../utils/smsService';
import notificationService from '../../services/notificationService';
import { motion, AnimatePresence } from 'framer-motion';
import AnimatedBackground from '../../components/AnimatedBackground';
import { usePreferences } from '../../context/PreferencesContext';
import { useTranslation } from '../../utils/translations';
import SupportInbox from './SupportInbox';
import Pagination from '../../components/common/Pagination';
import ProfileManagementModal from '../../components/modals/ProfileManagementModal';


// Fix for default Leaflet icon not working with bundlers
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

export default function AdminDashboard() {
    const [user, setUser] = useState(() => getCurrentUser());
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [incidents, setIncidents] = useState([]);
    const [allIncidents, setAllIncidents] = useState([]); // For Analytics
    const [users, setUsers] = useState([]);
    // Tabs: analytics, incidents, users, support, system
    const [currentTab, setCurrentTab] = useState('analytics');
    const [supportTickets, setSupportTickets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedIncident, setSelectedIncident] = useState(null);
    const [lightboxImage, setLightboxImage] = useState(null);
    const [page, setPage] = useState(0);
    const [userPage, setUserPage] = useState(0);
    const [supportPage, setSupportPage] = useState(0);
    const [advisoryPage, setAdvisoryPage] = useState(0);
    const [adminProfile, setAdminProfile] = useState(null);
    // Modals & Forms
    const [stats, setStats] = useState({ total: 0, pending: 0, inProgress: 0, resolved: 0 });
    const [userStats, setUserStats] = useState({ total: 0, admins: 0, recent: 0 });
    const [filterType, setFilterType] = useState('all'); // 'all' | 'new'

    // Modals & Forms
    const [notification, setNotification] = useState(null);
    const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', onConfirm: null });
    const [editModal, setEditModal] = useState({ isOpen: false, user: null });
    const [editForm, setEditForm] = useState({ full_name: '', role: 'customer' });

    // --- NEW: Profile Management State ---
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
    const [selectedTranscript, setSelectedTranscript] = useState(null);


    // --- NEW: User Profile Modal ---
    const [selectedUserProfile, setSelectedUserProfile] = useState(null); // For detailed view


    const [announcements, setAnnouncements] = useState([]);
    const [announcementForm, setAnnouncementForm] = useState({
        title: '',
        content: '',
        type: 'Emergency',
        is_active: true,
        send_sms: false // New SMS Flag
    });
    const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = useState(false);

    // --- GAP 2: SLA Timer State ---
    const [currentTime, setCurrentTime] = useState(new Date());
    const [slaSettings] = useState({
        low: 24 * 60 * 60 * 1000,    // 24 hours in ms
        medium: 4 * 60 * 60 * 1000,   // 4 hours in ms
        high: 2 * 60 * 60 * 1000,     // 2 hours in ms
        critical: 30 * 60 * 1000      // 30 minutes in ms
    });

    // --- GAP 4: Delivery Tracking State ---
    const [deliveryReport, setDeliveryReport] = useState(null);
    const [pulseFeed, setPulseFeed] = useState([]);

    const [searchQuery, setSearchQuery] = useState('');
    const [incidentFilter, setIncidentFilter] = useState('Active'); // 'Active' | 'History'
    const [residentSearchQuery, setResidentSearchQuery] = useState('');
    const [isResidentDropdownOpen, setIsResidentDropdownOpen] = useState(false);
    const [isCreateAdminModalOpen, setIsCreateAdminModalOpen] = useState(false);
    const [newAdminForm, setNewAdminForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '' });
    const [showAdminPassword, setShowAdminPassword] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const { language } = usePreferences() || { language: 'EN' };

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        if (params.get('tab') === 'support') {
            setCurrentTab('support');
        }
    }, [location]);
    const { t } = useTranslation(language);
    const PAGE_SIZE = 5;





    useEffect(() => {
        if (!isAuthenticated()) {
            navigate('/login');
            return;
        }
        const currentUser = getCurrentUser();
        if (currentUser.role !== 'admin') {
            navigate('/dashboard');
            return;
        }
        setUser(currentUser);
        document.title = "Admin Control Center | Smart CSM";

        fetchIncidents();
        fetchUsers();
        fetchAnalytics();
        fetchSupportTickets();
        fetchAnnouncements();


        // --- GAP 2: SLA Timer Update Interval ---
        const slaTimer = setInterval(() => {
            setCurrentTime(new Date());
        }, 60000); // Update every minute

        // High-Fidelity Real-time Subscriptions (Delta-Based)
        const channels = [
            supabase.channel('admin_incidents').on('postgres_changes', { event: '*', table: 'incidents' }, (payload) => {
                if (payload.eventType === 'INSERT') {
                    setIncidents(prev => [payload.new, ...prev].slice(0, (page + 1) * PAGE_SIZE));
                    addPulse('New Insight', `A new ${payload.new.type} reported in ${payload.new.location}`, 'incident');
                } else if (payload.eventType === 'UPDATE') {
                    setIncidents(prev => prev.map(i => i.id === payload.new.id ? payload.new : i));
                    addPulse('Update', `Incident status in ${payload.new.location} changed to ${payload.new.status}`, 'update');
                }
                fetchAnalytics(); // Refresh charts on change
            }).subscribe(),

            supabase.channel('admin_users').on('postgres_changes', { event: '*', table: 'profiles' }, (payload) => {
                if (payload.eventType === 'INSERT') {
                    addPulse('New Citizen', `${payload.new.full_name} joined the platform.`, 'user');
                }
                fetchUsers();
            }).subscribe(),


            supabase.channel('admin_support').on('postgres_changes', { event: '*', table: 'support_tickets' }, (payload) => {
                if (payload.eventType === 'INSERT') {
                    addPulse('Support', `New support ticket from a resident.`, 'support');
                }
                fetchSupportTickets();
            }).subscribe(),

            supabase.channel('admin_announcements').on('postgres_changes', { event: '*', table: 'announcements' }, fetchAnnouncements).subscribe()
        ];

        return () => {
            channels.forEach(c => supabase.removeChannel(c));
            if (slaTimer) clearInterval(slaTimer);
        };
    }, [page, filterType]); // userPage removed to prevent unnecessary refetches for the unified list

    // --- GAP 2: SLA Helper Functions ---
    const calculateSLAStatus = (incident) => {
        if (!incident.created_at || incident.status === 'Resolved') return null;

        const createdTime = new Date(incident.created_at);
        const timeElapsed = currentTime - createdTime;
        const slaLimit = slaSettings[incident.urgency] || slaSettings.medium;

        const isOverdue = timeElapsed > slaLimit;
        const percentageUsed = (timeElapsed / slaLimit) * 100;

        return {
            isOverdue,
            percentageUsed: Math.min(percentageUsed, 100),
            timeRemaining: Math.max(slaLimit - timeElapsed, 0),
            slaLimit
        };
    };

    const formatTimeRemaining = (ms) => {
        if (ms <= 0) return 'Overdue';

        const hours = Math.floor(ms / (1000 * 60 * 60));
        const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));

        if (hours > 0) {
            return `${hours}h ${minutes}m`;
        } else {
            return `${minutes}m`;
        }
    };

    const getSLAColor = (slaStatus) => {
        if (!slaStatus) return 'border-gray-300';

        if (slaStatus.isOverdue) return 'border-red-500 bg-red-50 animate-pulse';
        if (slaStatus.percentageUsed > 80) return 'border-orange-500 bg-orange-50';
        if (slaStatus.percentageUsed > 60) return 'border-yellow-500 bg-yellow-50';
        return 'border-green-500 bg-green-50';
    };

    const addPulse = (title, message, type) => {
        const id = Math.random().toString(36).substring(7);
        setPulseFeed(prev => [{ id, title, message, type, time: new Date() }, ...prev].slice(0, 10));
    };

    const fetchSupportTickets = async () => {
        const { data, error, count } = await supabase
            .from('support_tickets')
            .select('*', { count: 'exact' })
            .range(supportPage * PAGE_SIZE, (supportPage + 1) * PAGE_SIZE - 1)
            .order('created_at', { ascending: false });

        if (!error && data) setSupportTickets(data);
        if (count !== undefined) setStats(prev => ({ ...prev, totalTickets: count }));
    };

    const fetchUsers = async () => {
        const { data, error, count } = await supabase
            .from('profiles')
            .select('*', { count: 'exact' })
            .order('full_name', { ascending: true }); // Removed .range() for unified directory

        if (data) {
            setUsers(data);
            setUserStats(prev => ({ ...prev, total: count || 0 }));
            // Also need total counts for stats regardless of page
            const { data: allUsers } = await supabase.from('profiles').select('role, created_at');
            if (allUsers) {
                const admins = allUsers.filter(u => u.role === 'admin').length;
                const recent = allUsers.filter(u => {
                    const dayDiff = (new Date() - new Date(u.created_at)) / (1000 * 60 * 60 * 24);
                    return dayDiff <= 30;
                }).length;
                setUserStats({ total: count || allUsers.length, admins, recent });
            }
            const currentAdmin = data.find(u => u.id === user?.id);
            if (currentAdmin) setAdminProfile(currentAdmin);
        }
    };

    const fetchAnalytics = async () => {
        // Analytics fetching logic
    };


    const fetchAnnouncements = async () => {
        const { data, count } = await supabase
            .from('announcements')
            .select('*', { count: 'exact' })
            .range(advisoryPage * PAGE_SIZE, (advisoryPage + 1) * PAGE_SIZE - 1)
            .order('created_at', { ascending: false });

        if (data) setAnnouncements(data);
        if (count !== undefined) setStats(prev => ({ ...prev, totalAdvisories: count }));
    };

    const handleCreateAnnouncement = async (e) => {
        e.preventDefault();
        try {
            // Destructure send_sms out before saving to DB unless your DB supports it
            const { send_sms, ...dbPayload } = announcementForm;

            const { error } = await supabase
                .from('announcements')
                .insert([dbPayload]);

            if (error) throw error;
            
            // Audit Log
            await logAuditAction({
                action: 'CREATE_BROADCAST',
                table: 'announcements',
                details: `Published advisory: ${dbPayload.title} (${dbPayload.type})`,
                rawData: dbPayload,
                severity: dbPayload.type === 'Emergency' ? 'high' : 'medium',
                category: 'broadcast'
            });

            let successMessage = 'Announcement published successfully!';

            // Trigger SMS Broadcast if checked
            if (send_sms) {
                setNotification({ type: 'success', message: 'Publishing and sending broadcast...' });

                // Use the enhanced notification service for better tracking
                const broadcastPayload = {
                    title: dbPayload.title,
                    content: dbPayload.content,
                    notification_type: dbPayload.type.toLowerCase(),
                    target_roles: ['customer']
                };

                const broadcastResult = await notificationService.sendBroadcastNotification(broadcastPayload);

                // GAP 4: Enhanced Delivery Report for tracking Modal
                setDeliveryReport({
                    announcement: dbPayload,
                    ...broadcastResult,
                    timestamp: new Date().toISOString(),
                    deliveryDetails: broadcastResult.delivery_report || {
                        delivered: broadcastResult.total_sent || 0,
                        failed: broadcastResult.total_failed || 0,
                        failure_reasons: broadcastResult.delivery_report?.failure_reasons || []
                    }
                });

                successMessage = `Alert published! ${broadcastResult.total_sent || 0} messages sent successfully.`;
            }

            setNotification({ type: 'success', message: successMessage });
            setIsAnnouncementModalOpen(false);
            setAnnouncementForm({ title: '', content: '', type: 'Emergency', is_active: true, send_sms: false });
            fetchAnnouncements();
        } catch (err) {
            setNotification({ type: 'error', message: err.message });
        }
    };

    const toggleAnnouncementStatus = async (announcement) => {
        try {
            const { error } = await supabase
                .from('announcements')
                .update({ is_active: !announcement.is_active })
                .eq('id', announcement.id);

            if (error) throw error;
            setNotification({ type: 'success', message: `Announcement ${!announcement.is_active ? 'Activated' : 'Deactivated'}` });
            fetchAnnouncements();
        } catch (err) {
            setNotification({ type: 'error', message: err.message });
        }
    };

    const fetchIncidents = async () => {
        setLoading(true);
        try {
            // 1. Fetch Paged Data for the table
            const { count } = await supabase
                .from('incidents')
                .select('*', { count: 'exact', head: true });

            const { data, error } = await supabase
                .from('incidents')
                .select('*')
                .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
                .order('created_at', { ascending: false });

            if (!error && data) {
                setIncidents(data);
                setStats(prev => ({ ...prev, total: count || 0 }));
            }

            // 2. Fetch Global Counts and Full Dataset for Analytics
            const { data: fullData } = await supabase
                .from('incidents')
                .select('*');

            if (fullData) {
                setAllIncidents(fullData);
                const pending = fullData.filter(i => i.status === 'Pending').length;
                const inProgress = fullData.filter(i => ['In Progress', 'Dispatched', 'On-Site'].includes(i.status)).length;
                const resolved = fullData.filter(i => i.status === 'Resolved').length;
                setStats({ total: fullData.length, pending, inProgress, resolved });
            }

        } catch (err) {
            console.error('Error fetching incidents:', err);
        }
        setLoading(false);
    };

    // calculateStats is now integrated into fetchIncidents for global accuracy

    const generateServiceReport = (incident) => {
        return `WHAT: ${incident.type} - ${incident.description} \n` +
            `WHEN: Reported on ${new Date(incident.created_at).toLocaleString()} \n` +
            `WHERE: ${incident.location} (Signal: ${incident.latitude ? incident.latitude.toFixed(4) : 'N/A'}, ${incident.longitude ? incident.longitude.toFixed(4) : 'N/A'}) \n` +
            `WHO: ${incident.user_name || 'Anonymous Resident'} (Contact: ${incident.contact_number || 'N/A'})`;
    };

    // --- GAP 1: Real SMS & Email Notifications ---
    const sendRealNotification = async (incident, newStatus) => {
        console.log(`[Notification System] Sending real notification for Incident #${incident.id}`);

        try {
            // Get user details for notification
            const { data: userData, error: userError } = await supabase
                .from('users')
                .select('email, phone, name')
                .eq('id', incident.user_id)
                .single();

            if (userError || !userData) {
                console.warn('User data not found for notification:', userError);
                return;
            }

            // Send notification using the real notification service
            const result = await notificationService.sendIncidentStatusUpdate(
                incident,
                {
                    id: incident.user_id,
                    email: userData.email,
                    phone: userData.phone,
                    name: userData.name
                },
                newStatus
            );

            if (result.success) {
                console.log(`[Notification Sent] Incident #${incident.id} - Status: ${newStatus}`);
            } else {
                console.warn(`[Notification Failed] Incident #${incident.id}:`, result.error);
            }
        } catch (error) {
            console.error('Notification system error:', error);
        }
    };

    const updateStatus = async (status) => {
        if (!selectedIncident) return;
        try {
            const { error } = await supabase
                .from('incidents')
                .update({ status })
                .eq('id', selectedIncident.id);

            if (error) throw error;
            
            // Audit Log
            await logAuditAction({
                action: 'UPDATE_INCIDENT',
                table: 'incidents',
                details: `Updated incident #${selectedIncident.id.slice(0,8)} status to ${status}`,
                rawData: { incident_id: selectedIncident.id, old_status: selectedIncident.status, new_status: status },
                severity: status === 'Resolved' ? 'low' : 'medium',
                category: 'incident'
            });

            setIncidents(incidents.map(i => i.id === selectedIncident.id ? { ...i, status } : i));
            setSelectedIncident({ ...selectedIncident, status });

            // Trigger Real SMS/Email Notification
            await sendRealNotification(selectedIncident, status);

            // Create Internal Notification for the resident
            await supabase.from('notifications').insert({
                user_id: selectedIncident.user_id,
                type: 'incident',
                title: 'Incident Update',
                message: `Your report #${selectedIncident.id.slice(0, 8)} status has been updated to: ${status}.`
            });

            // Dispatch notification
            if (status === 'Dispatched') {
                setNotification({ type: 'success', message: 'Team Dispatched & Resident Notified!' });
            } else if (status === 'Resolved') {
                setNotification({ type: 'success', message: 'Resolved & Resident Notified!' });
            } else {
                setNotification({ type: 'success', message: `Status updated to ${status}` });
            }
            setTimeout(() => setNotification(null), 3000);
        } catch (err) {
            console.error('Error updating status:', err);
            setNotification({ type: 'error', message: 'Failed to update status' });
        }
    };

    const handleDelete = async (item, type) => {
        try {
            let error;
            if (type === 'incident') {
                const { error: err } = await supabase.from('incidents').delete().eq('id', item.id);
                error = err;
            } else if (type === 'user') {
                const { error: err } = await supabase.from('profiles').delete().eq('id', item.id);
                error = err;
            }

            if (error) throw error;

            if (type === 'incident') {
                setIncidents(incidents.filter(i => i.id !== item.id));
                setSelectedIncident(null);
                setNotification({ type: 'success', message: 'Incident deleted successfully' });
            } else if (type === 'user') {
                setUsers(users.filter(u => u.id !== item.id));
                setNotification({ type: 'success', message: 'User deleted successfully' });
            } else if (type === 'announcement') {
                setAnnouncements(announcements.filter(a => a.id !== item.id));
                setNotification({ type: 'success', message: 'Advisory deleted permanently' });
            }

            setConfirmModal({ isOpen: false, ...confirmModal });
            setTimeout(() => setNotification(null), 3000);
        } catch (err) {
            console.error('Error deleting:', err);
            setNotification({ type: 'error', message: 'Failed to delete' });
        }
    };

    // --- NEW FUNCTIONS ---

    const handleResolveTicket = async (id) => {
        try {
            const { error } = await supabase
                .from('support_tickets')
                .update({ status: 'Resolved' })
                .eq('id', id);

            if (error) throw error;
            
            // Audit Log
            await logAuditAction({
                action: 'UPDATE_TICKET',
                table: 'support_tickets',
                details: `Resolved support ticket ID: ${id}`,
                rawData: { ticket_id: id, new_status: 'Resolved' },
                severity: 'low',
                category: 'support'
            });

            setSupportTickets(supportTickets.map(t => t.id === id ? { ...t, status: 'Resolved' } : t));
            setNotification({ type: 'success', message: 'Ticket marked as resolved' });
            setTimeout(() => setNotification(null), 3000);
        } catch (err) {
            console.error('Error resolving ticket:', err);
            setNotification({ type: 'error', message: 'Failed to resolve ticket' });
        }
    };

    const handleCopyServiceReport = (incident) => {
        const report = generateServiceReport(incident);
        navigator.clipboard.writeText(report);
        setNotification({ type: 'success', message: 'Service report copied to clipboard!' });
        setTimeout(() => setNotification(null), 3000);
    };


    const exportIncidentHistory = () => {
        const historyData = allIncidents.filter(i => i.status === 'Resolved' || i.status === 'Declined');
        if (historyData.length === 0) {
            setNotification({ type: 'error', message: 'No history data to export' });
            return;
        }

        const headers = ['ID', 'Type', 'Status', 'Location', 'User', 'Date'];
        const rows = historyData.map(i => [
            i.id,
            `"${i.type}"`,
            `"${i.status}"`,
            `"${i.location}"`,
            `"${i.user_name || 'Anonymous'}"`,
            new Date(i.created_at).toLocaleDateString()
        ]);

        const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].map(e => e.join(",")).join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `CSM_Incident_History_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setNotification({ type: 'success', message: 'History log exported successfully!' });
        setTimeout(() => setNotification(null), 3000);
    };


    const confirmDelete = (item, type) => {
        setConfirmModal({
            isOpen: true,
            title: `Delete ${type === 'transaction' ? 'Transaction' : type === 'incident' ? 'Report' : 'User'}?`,
            message: 'This action cannot be undone.',
            onConfirm: () => handleDelete(item, type)
        });
    };

    const openEditModal = (user) => {
        setEditForm({
            full_name: user.full_name || '',
            first_name: user.first_name || '',
            last_name: user.last_name || '',
            barangay: user.barangay || '',
            role: user.role
        });
        setEditModal({ isOpen: true, user });
    };

    const handleUpdateUser = async () => {
        if (!editModal.user) return;

        // Basic Validation
        if (!editForm.first_name.trim() || !editForm.last_name.trim()) {
            setNotification({ type: 'error', message: 'First and Last name are required' });
            return;
        }

        // Auto-sanitize and sync full_name
        const sanitizedForm = {
            ...editForm,
            first_name: editForm.first_name.trim(),
            last_name: editForm.last_name.trim(),
            barangay: editForm.barangay.trim(),
            full_name: `${editForm.first_name.trim()} ${editForm.last_name.trim()}`
        };

        try {
            setNotification({ type: 'info', message: 'Saving changes...' });
            const { error } = await supabase
                .from('profiles')
                .update(sanitizedForm)
                .eq('id', editModal.user.id);

            if (error) throw error;

            // Log action for Audit Trail
            await supabase.from('audit_logs').insert({
                admin_id: user.id,
                action: 'UPDATE_USER',
                target_user_id: editModal.user.id,
                details: `Updated profile for ${sanitizedForm.full_name} (Role: ${sanitizedForm.role})`
            });

            setUsers(users.map(u => u.id === editModal.user.id ? { ...u, ...sanitizedForm } : u));
            setEditModal({ isOpen: false, user: null });
            setNotification({ type: 'success', message: 'User updated successfully and synced to database' });

            // Auto-refresh list if role changed
            if (sanitizedForm.role !== editModal.user.role) {
                fetchUsers(userPage);
            }
        } catch (err) {
            console.error('Error updating user:', err);
            setNotification({ type: 'error', message: 'Network/Server Error: Failed to sync changes. Please try again.' });
        } finally {
            setTimeout(() => setNotification(null), 3000);
        }
    };

    // --- NEW: Profile Management Handlers ---
    const openProfileModal = () => setIsProfileModalOpen(true);

    const handleUpdateProfile = (updatedUser) => {
        setUser(updatedUser);
        setNotification({ type: 'success', message: 'Profile updated successfully' });
    };

    const toggleSidebar = () => setSidebarOpen(!sidebarOpen);

    if (!user) return null;

    // Filter transactions logic could go here

    return (
        <div className="dashboard-layout relative min-h-screen">
            <AnimatedBackground />
            <Sidebar isOpen={sidebarOpen} toggleSidebar={toggleSidebar} />

            <main className="dashboard-main relative z-10">
                <DashboardHeader
                    user={user}
                    onUpdateUser={handleUpdateProfile}
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    placeholder={t('search_tab_placeholder', { tab: t(`${currentTab}_tab`) })}
                    title={t('admin_title')}
                    subtitle={t('admin_subtitle')}
                    icon={<Activity size={24} />}
                />

                {/* KPI Cards (Animated) - Fluid Grid */}
                <div className="flex flex-wrap items-stretch gap-6 mb-8">
                    {[
                        { label: t('pending_incidents'), value: stats.pending, icon: <Clock size={24} />, color: 'bg-amber-500', trend: '+12%', sub: 'Avg: 45m' },
                        { label: t('active_reports'), value: stats.inProgress, icon: <Activity size={24} />, color: 'bg-blue-600', trend: 'Live', sub: 'Critical coverage' },
                        { label: t('resolved_weekly'), value: stats.resolved, icon: <CheckCircle size={24} />, color: 'bg-emerald-500', trend: '98%', sub: 'Target: 95%' },
                        { label: t('active_residents'), value: userStats.total, icon: <Users size={24} />, color: 'bg-slate-900', trend: '+5', sub: 'Community' }
                    ].map((card, i) => (
                        <motion.div
                            key={i}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.1 }}
                            whileHover={{ y: -5 }}
                            className="flex-1 min-w-[280px] bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center justify-between group overflow-hidden relative"
                        >
                            <div className="relative z-10">
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">{card.label}</p>
                                <div className="flex items-baseline gap-2">
                                    <motion.h3
                                        key={card.value}
                                        initial={{ scale: 0.8, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        className="text-3xl font-black text-slate-900"
                                    >
                                        {card.value}
                                    </motion.h3>
                                    <span className={`text-[10px] font-bold ${card.trend.includes('+') ? 'text-emerald-500' : 'text-blue-500'}`}>{card.trend}</span>
                                </div>
                                <p className="text-[9px] text-slate-400 mt-1 font-bold">{card.sub}</p>
                            </div>
                            <div className={`p-4 ${card.color} text-white rounded-2xl shadow-lg relative z-10 group-hover:scale-110 transition-transform`}>
                                {card.icon}
                            </div>
                            <div className="absolute top-0 right-0 w-24 h-24 bg-slate-50 rounded-full -mr-12 -mt-12 group-hover:bg-slate-100 transition-colors"></div>
                        </motion.div>
                    ))}
                </div>

                <div className="flex flex-col lg:flex-row gap-8">
                    {/* Dashboard Tabs & Content */}
                    <div className="flex-1 overflow-hidden">
                        {/* Tabs */}
                        <div className="flex flex-wrap gap-2 p-1.5 bg-white/50 backdrop-blur-md rounded-[24px] border border-white/30 shadow-sm mb-8 w-fit">
                            {[
                                { id: 'analytics', label: t('analytics'), icon: <BarChart3 size={16} />, color: 'blue' },
                                { id: 'support', label: t('live_support'), icon: <MessageSquare size={16} />, color: 'emerald' },
                                { id: 'advisories', label: t('advisories'), icon: <Zap size={16} />, color: 'purple' },
                                { id: 'staff', label: 'Staff Management', icon: <Shield size={16} />, color: 'slate' },
                            ].map((tab) => (

                                <button
                                    key={tab.id}
                                    onClick={() => setCurrentTab(tab.id)}
                                    className={`flex items-center gap-2.5 px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-widest transition-all relative overflow-hidden group ${currentTab === tab.id
                                        ? `bg-slate-900 text-white shadow-lg shadow-slate-900/20`
                                        : 'text-slate-500 hover:bg-white hover:text-slate-900'
                                        }`}
                                >
                                    <span className="relative z-10">{tab.icon}</span>
                                    <span className="relative z-10">{tab.label}</span>
                                    {currentTab === tab.id && (
                                        <motion.div
                                            layoutId="activeTab"
                                            className="absolute inset-0 bg-slate-900 z-0"
                                            transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                        />
                                    )}
                                </button>
                            ))}
                        </div>

                        {/* MAIN CONTENT AREA */}
                        <div className="min-h-[500px]">

                            {/* --- ANALYTICS TAB --- */}
                            {
                                currentTab === 'analytics' && (
                                    <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
                                        <AdminAnalytics incidents={incidents} users={users} onSwitchTab={setCurrentTab} />
                                    </div>
                                )
                            }

                            {/* --- INCIDENTS TAB --- */}
                            {
                                currentTab === 'incidents' && (() => {
                                    const listToFilter = searchQuery ? allIncidents : incidents;
                                    const filtered = listToFilter.filter(i => {
                                        const matchesSearch = i.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                            (i.user_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                                            (i.id || '').toString().includes(searchQuery);

                                        if (incidentFilter === 'History') {
                                            return matchesSearch && (i.status === 'Resolved' || i.status === 'Declined');
                                        } else {
                                            return matchesSearch && i.status !== 'Resolved' && i.status !== 'Declined';
                                        }
                                    });

                                    // --- GAP 2: Enhanced SLA Timer Logic ---
                                    const getSlaStatus = (incident) => {
                                        if (incident.status === 'Resolved') return { isBreached: false, isOverdue: false, text: '', timeRemaining: null, percentageUsed: 0 };

                                        const slaStatus = calculateSLAStatus(incident);
                                        if (!slaStatus) return { isBreached: false, isOverdue: false, text: '', timeRemaining: null, percentageUsed: 0 };

                                        const isOverdue = slaStatus.isOverdue;
                                        const timeRemaining = formatTimeRemaining(slaStatus.timeRemaining);

                                        if (isOverdue) {
                                            return {
                                                isBreached: true,
                                                isOverdue: true,
                                                text: `SLA BREACH: ${timeRemaining} overdue`,
                                                timeRemaining,
                                                percentageUsed: 100
                                            };
                                        } else if (slaStatus.percentageUsed > 80) {
                                            return {
                                                isBreached: false,
                                                isOverdue: false,
                                                text: `SLA Warning: ${timeRemaining} remaining`,
                                                timeRemaining,
                                                percentageUsed: slaStatus.percentageUsed
                                            };
                                        }

                                        return {
                                            isBreached: false,
                                            isOverdue: false,
                                            text: `${timeRemaining} remaining`,
                                            timeRemaining,
                                            percentageUsed: slaStatus.percentageUsed
                                        };
                                    };

                                    return (
                                        <div className="space-y-4">
                                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                                                <div className="flex gap-2 bg-white/50 p-1.5 rounded-2xl border border-slate-100 shadow-sm">
                                                    <button
                                                        onClick={() => setIncidentFilter('Active')}
                                                        className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${incidentFilter === 'Active' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'text-slate-400 hover:bg-slate-50'}`}
                                                    >
                                                        {t('active_queue')}
                                                    </button>
                                                    <button
                                                        onClick={() => setIncidentFilter('History')}
                                                        className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${incidentFilter === 'History' ? 'bg-slate-900 text-white shadow-lg shadow-slate-500/20' : 'text-slate-400 hover:bg-slate-50'}`}
                                                    >
                                                        {t('incident_history')}
                                                    </button>
                                                </div>

                                                {incidentFilter === 'History' && (
                                                    <button
                                                        onClick={exportIncidentHistory}
                                                        className="px-6 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-50 transition-all flex items-center gap-2"
                                                    >
                                                        <CreditCard size={14} /> {t('download_history')}
                                                    </button>
                                                )}
                                            </div>
                                            {loading ? (
                                                [...Array(PAGE_SIZE)].map((_, i) => (
                                                    <div key={i} className="p-4 border rounded-xl flex justify-between items-center">
                                                        <div className="flex items-center gap-4">
                                                            <SkeletonCard className="w-12 h-12 rounded-lg" />
                                                            <div className="space-y-2">
                                                                <SkeletonText width="w-32" />
                                                                <SkeletonText width="w-48" height="h-3" />
                                                            </div>
                                                        </div>
                                                        <SkeletonText width="w-20" height="h-6" className="rounded-full" />
                                                    </div>
                                                ))
                                            ) : (
                                                <>
                                                    {filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((incident) => {
                                                        const sla = getSlaStatus(incident);
                                                        const slaStatus = calculateSLAStatus(incident);
                                                        const borderClass = getSLAColor(slaStatus);

                                                        return (
                                                            <div key={incident.id} onClick={() => setSelectedIncident(incident)} className={`p-4 border-2 rounded-xl cursor-pointer flex justify-between items-center group transition-all ${borderClass} ${sla.isOverdue ? 'animate-pulse' : 'hover:shadow-lg'}`}>
                                                                <div className="flex items-center gap-4">
                                                                    <div className={`w-12 h-12 rounded-lg flex items-center justify-center text-white font-bold relative overflow-hidden ${incident.status === 'Resolved' ? 'bg-emerald-500' : sla.isOverdue ? 'bg-rose-600' : sla.percentageUsed > 80 ? 'bg-orange-500' : 'bg-blue-500'}`}>
                                                                        {incident.evidence_url ? (
                                                                            <img src={incident.evidence_url} className="w-full h-full object-cover" alt="Thumb" />
                                                                        ) : (
                                                                            incident.type[0]
                                                                        )}
                                                                        {sla.isOverdue && <span className="absolute -top-2 -right-2 flex h-4 w-4">
                                                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                                                                            <span className="relative inline-flex rounded-full h-4 w-4 bg-rose-500 border-2 border-white"></span>
                                                                        </span>}
                                                                    </div>
                                                                    <div className="flex-1">
                                                                        <div className="flex items-center gap-2">
                                                                            <h4 className={`font-bold ${sla.isOverdue ? 'text-rose-700' : incident.severity === 'High' ? 'text-rose-600' : incident.severity === 'Medium' ? 'text-orange-600' : 'text-slate-800'}`}>{incident.type}</h4>
                                                                            {sla.isOverdue && <span className="text-[9px] font-black uppercase tracking-widest bg-rose-200 text-rose-700 px-2 py-0.5 rounded-md animate-pulse">{t('overdue')}</span>}
                                                                            {incident.severity === 'High' && !sla.isOverdue && <span className="text-[9px] font-black uppercase tracking-widest bg-rose-100 text-rose-600 px-2 py-0.5 rounded-md">Priority</span>}
                                                                            {incident.severity === 'Medium' && !sla.isOverdue && <span className="text-[9px] font-black uppercase tracking-widest bg-orange-100 text-orange-600 px-2 py-0.5 rounded-md">Medium</span>}
                                                                        </div>
                                                                        <p className="text-xs text-slate-500">{incident.user_name} • {new Date(incident.created_at).toLocaleDateString()}</p>

                                                                        {/* SLA Progress Bar and Timer */}
                                                                        {slaStatus && incident.status !== 'Resolved' && (
                                                                            <div className="mt-2 space-y-1">
                                                                                <div className="flex items-center justify-between">
                                                                                    <span className="text-[10px] font-medium text-slate-600">SLA Progress</span>
                                                                                    <span className={`text-[10px] font-bold ${sla.isOverdue ? 'text-rose-600' : sla.percentageUsed > 80 ? 'text-orange-600' : 'text-green-600'}`}>
                                                                                        <Clock size={10} className="inline mr-1" />
                                                                                        {sla.text}
                                                                                    </span>
                                                                                </div>
                                                                                <div className="w-full bg-gray-200 rounded-full h-1.5">
                                                                                    <div
                                                                                        className={`h-1.5 rounded-full transition-all duration-300 ${sla.isOverdue ? 'bg-red-500' : sla.percentageUsed > 80 ? 'bg-orange-500' : 'bg-green-500'}`}
                                                                                        style={{ width: `${sla.percentageUsed}%` }}
                                                                                    ></div>
                                                                                </div>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-3">
                                                                    <span className={`text-xs font-bold uppercase px-3 py-1 rounded-full border ${sla.isOverdue ? 'bg-rose-100 text-rose-700 border-rose-200' : sla.percentageUsed > 80 ? 'bg-orange-100 text-orange-700 border-orange-200' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                                                                        {incident.status}
                                                                    </span>
                                                                    <span className={`text-xs font-bold uppercase px-3 py-1 rounded-full border ${
                                                                        incident.severity === 'High' ? 'bg-rose-600 text-white border-rose-500 shadow-sm' : 
                                                                        incident.severity === 'Medium' ? 'bg-orange-500 text-white border-orange-400' : 
                                                                        'bg-yellow-400 text-slate-900 border-yellow-300'
                                                                    }`}>
                                                                        {incident.severity}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        )
                                                    })}
                                                    {filtered.length === 0 && (
                                                        <div className="text-center py-20 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
                                                            <p className="text-slate-400 font-bold mb-1">{t('no_incidents_match', { query: searchQuery })}</p>
                                                            <p className="text-[10px] text-slate-300 uppercase tracking-widest leading-loose">Try a different search term or clear the filter</p>
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                            <Pagination
                                                currentPage={page}
                                                totalItems={stats.total}
                                                pageSize={PAGE_SIZE}
                                                onPageChange={setPage}
                                            />
                                        </div>
                                    );
                                })()
                            }

                            {
                                currentTab === 'users' && (() => {
                                    // 1. FILTER RECENT/ALL
                                    const filteredBase = users.filter(u => {
                                        const searchLower = searchQuery.toLowerCase();
                                        const matchesSearch =
                                            (u.full_name || '').toLowerCase().includes(searchLower) ||
                                            (u.email || '').toLowerCase().includes(searchLower) ||
                                            (u.barangay || '').toLowerCase().includes(searchLower);

                                        if (filterType === 'new') {
                                            const dayDiff = (new Date() - new Date(u.created_at)) / (1000 * 60 * 60 * 24);
                                            return dayDiff <= 30 && matchesSearch;
                                        }
                                        return matchesSearch;
                                    });

                                    // 2. GROUP BY ALPHABET & BARANGAY
                                    const grouped = filteredBase.reduce((acc, user) => {
                                        // Attempt to find last name, default to full_name[0]
                                        const nameParts = (user.last_name || user.full_name || 'Anonymous').trim().split(' ');
                                        const lastNameStr = user.last_name || nameParts[nameParts.length - 1];
                                        const initial = lastNameStr[0]?.toUpperCase() || '#';
                                        const barangay = user.barangay || 'Unassigned Area';

                                        if (!acc[initial]) acc[initial] = {};
                                        if (!acc[initial][barangay]) acc[initial][barangay] = [];
                                        acc[initial][barangay].push(user);
                                        return acc;
                                    }, {});

                                    const sortedInitials = Object.keys(grouped).sort();

                                    return (
                                        <div className="relative flex gap-8">
                                            {/* Main Directory */}
                                            <div className="flex-1 space-y-12 pb-32">
                                                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                                                    <div>
                                                        <h3 className="text-3xl font-black text-slate-800 tracking-tight">{t('resident_mgmt')}</h3>
                                                        <p className="text-sm font-bold text-slate-400 mt-1 uppercase tracking-widest">Unified Citizen Directory</p>
                                                    </div>
                                                    <div className="flex gap-2 bg-white p-1.5 rounded-2xl border border-slate-100 shadow-sm">
                                                        <button onClick={() => setFilterType('all')} className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${filterType === 'all' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}>{t('all_residents')}</button>
                                                        <button onClick={() => setFilterType('new')} className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${filterType === 'new' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}>{t('newcomers')}</button>
                                                    </div>
                                                </div>

                                                {loading ? (
                                                    <div className="space-y-4">
                                                        {[...Array(5)].map((_, i) => <SkeletonCard key={i} className="h-20 w-full rounded-2xl" />)}
                                                    </div>
                                                ) : sortedInitials.length === 0 ? (
                                                    <div className="py-20 bg-white rounded-3xl border-2 border-dashed border-slate-100 text-center">
                                                        <Users className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                                                        <p className="text-slate-400 font-bold">No residents found matching "{searchQuery}"</p>
                                                    </div>
                                                ) : (
                                                    <div className="space-y-16">
                                                        {sortedInitials.map(initial => (
                                                            <div key={initial} id={`letter-${initial}`} className="scroll-mt-24">
                                                                <div className="flex items-center gap-6 mb-8">
                                                                    <div className="w-16 h-16 rounded-3xl bg-slate-900 text-white flex items-center justify-center text-3xl font-black shadow-xl">
                                                                        {initial}
                                                                    </div>
                                                                    <div className="h-[2px] flex-1 bg-gradient-to-r from-slate-200 to-transparent"></div>
                                                                </div>

                                                                <div className="space-y-10">
                                                                    {Object.keys(grouped[initial]).sort().map(barangay => (
                                                                        <div key={barangay} className="space-y-4">
                                                                            <h5 className="text-[10px] font-black text-blue-600 uppercase tracking-[0.3em] ml-2 flex items-center gap-2">
                                                                                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                                                                                {barangay}
                                                                            </h5>
                                                                            <div className="space-y-3">
                                                                                {grouped[initial][barangay].map(u => (
                                                                                    <div key={u.id} className="bg-white hover:bg-blue-50/30 p-4 rounded-2xl border border-slate-100 hover:border-blue-200 transition-all group flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                                                                                        <div className="flex items-center gap-4 min-w-[280px]">
                                                                                            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center font-bold text-lg group-hover:bg-blue-600 group-hover:text-white transition-all">
                                                                                                {(u.full_name || '?')[0]}
                                                                                                {allIncidents.filter(i => i.user_id === u.id && i.status !== 'Resolved').length > 0 && (
                                                                                                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-rose-500 rounded-full border-2 border-white"></div>
                                                                                                )}
                                                                                            </div>
                                                                                            <div>
                                                                                                <h4 className="font-bold text-slate-800 group-hover:text-blue-700">{u.full_name}</h4>
                                                                                                <div className="flex items-center gap-2 mt-0.5">
                                                                                                    <span className="text-[10px] text-slate-400 font-bold">{u.email || 'No email'}</span>
                                                                                                    <span className="text-[10px] text-slate-300">•</span>
                                                                                                    <span className="text-[10px] text-blue-500 font-black">{u.role?.toUpperCase()}</span>
                                                                                                </div>
                                                                                            </div>
                                                                                        </div>

                                                                                        <div className="flex-1 flex gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-hide">
                                                                                            {allIncidents.filter(i => i.user_id === u.id).slice(0, 3).map(inc => (
                                                                                                <div key={inc.id} title={inc.type} className={`px-2 py-1 rounded-md text-[8px] font-black uppercase tracking-tight whitespace-nowrap ${inc.status === 'Resolved' ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600 animate-pulse'}`}>
                                                                                                    {inc.type.split(' ')[0]}
                                                                                                </div>
                                                                                            ))}
                                                                                            {allIncidents.filter(i => i.user_id === u.id).length > 3 && (
                                                                                                <span className="text-[8px] font-black text-slate-300 pt-1">+{allIncidents.filter(i => i.user_id === u.id).length - 3}</span>
                                                                                            )}
                                                                                        </div>

                                                                                        <div className="flex items-center gap-4 ml-auto">
                                                                                            <div className="hidden lg:flex flex-col items-end">
                                                                                                <span className="text-[8px] font-black text-slate-300 uppercase tracking-widest">Contact Path</span>
                                                                                                <span className="text-[11px] font-bold text-slate-600">{u.phone || 'No Phone'}</span>
                                                                                            </div>
                                                                                            <div className="flex items-center gap-1">
                                                                                                <button onClick={() => setSelectedUserProfile(u)} className="px-4 py-2 bg-slate-50 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-600 hover:text-white transition-all">Profile</button>
                                                                                                <button onClick={() => openEditModal(u)} className="p-2 text-slate-300 hover:text-blue-600 rounded-xl transition-all"><Edit size={16} /></button>
                                                                                                <button onClick={() => confirmDelete(u, 'user')} className="p-2 text-slate-300 hover:text-rose-600 rounded-xl transition-all"><Trash2 size={16} /></button>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                ))}
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>

                                            {/* A-Z Jump Rail */}
                                            <div className="hidden xl:flex flex-col bg-white/50 backdrop-blur-md p-2 rounded-2xl border border-white/50 shadow-sm sticky top-24 h-fit max-h-[80vh] overflow-y-auto w-10 items-center gap-1 scrollbar-hide">
                                                { "ABCDEFGHIJKLMNOPQRSTUVWXYZ#".split("").map(letter => {
                                                    const hasInitial = grouped[letter];
                                                    return (
                                                        <button
                                                            key={letter}
                                                            disabled={!hasInitial}
                                                            onClick={() => document.getElementById(`letter-${letter}`)?.scrollIntoView({ behavior: 'smooth' })}
                                                            className={`text-[9px] font-black w-7 h-7 flex items-center justify-center rounded-lg transition-all ${
                                                                hasInitial 
                                                                ? 'text-slate-900 hover:bg-blue-600 hover:text-white cursor-pointer' 
                                                                : 'text-slate-200 cursor-not-allowed'
                                                            }`}
                                                        >
                                                            {letter}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })()
                            }

                            {/* --- SUPPORT HUB TAB --- */}
                            {
                                currentTab === 'support' && (
                                    <div className="space-y-6">
                                        <div className="flex justify-between items-center mb-4 px-4">
                                            <div>
                                                <h3 className="text-3xl font-black text-slate-800 tracking-tight">{t('support_hub_title')}</h3>
                                                <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest">{t('support_hub_subtitle')}</p>
                                            </div>
                                        </div>
                                        <SupportInbox />
                                    </div>
                                )
                            }



                            {/* --- ADVISORIES TAB --- */}
                            {
                                currentTab === 'advisories' && (
                                    <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
                                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                                            <div>
                                                <h3 className="text-2xl font-black text-slate-800 tracking-tight">{t('service_advisories_title')}</h3>
                                                <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest">{t('service_advisories_subtitle')}</p>
                                            </div>
                                            <button
                                                onClick={() => setIsAnnouncementModalOpen(true)}
                                                className="btn-premium !w-auto px-6 h-12 flex items-center gap-2"
                                            >
                                                <Zap size={18} /> {t('new_advisory')}
                                            </button>
                                        </div>

                                        <div className="grid gap-4">
                                            {announcements.length > 0 ? announcements.slice(advisoryPage * PAGE_SIZE, (advisoryPage + 1) * PAGE_SIZE).map(ann => (
                                                <div key={ann.id} className={`p-6 rounded-2xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition-all ${ann.is_active ? 'bg-white border-slate-100' : 'bg-slate-50 border-slate-200 opacity-60'}`}>
                                                    <div className="flex items-center gap-4">
                                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold ${ann.type === 'Emergency' ? 'bg-rose-500 shadow-lg shadow-rose-200' : ann.type === 'Maintenance' ? 'bg-blue-500 shadow-lg shadow-blue-200' : 'bg-emerald-500'}`}>
                                                            {ann.type[0]}
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-2">
                                                                <h4 className="font-black text-slate-800">{ann.title}</h4>
                                                                <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${ann.is_active ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-200 text-slate-500'}`}>
                                                                    {ann.is_active ? 'Active' : 'Inactive'}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-slate-500 mt-1 max-w-md">{ann.content}</p>
                                                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-2">{new Date(ann.created_at).toLocaleString()}</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2 w-full sm:w-auto">
                                                        <button
                                                            onClick={() => toggleAnnouncementStatus(ann)}
                                                            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${ann.is_active ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}
                                                        >
                                                            {ann.is_active ? 'Deactivate' : 'Activate'}
                                                        </button>
                                                        <button onClick={() => confirmDelete(ann, 'announcement')} className="p-2 text-slate-300 hover:text-rose-600 transition-colors">
                                                            <Trash2 size={18} />
                                                        </button>
                                                    </div>
                                                </div>
                                            )) : (
                                                <div className="text-center py-20 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
                                                    <Zap className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                                                    <p className="text-slate-400 font-bold">No active advisories</p>
                                                    <p className="text-[10px] text-slate-300 uppercase tracking-widest mt-2 leading-loose">All systems are currently operational</p>
                                                </div>
                                            )}
                                        </div>
                                        <Pagination
                                            currentPage={advisoryPage}
                                            totalItems={stats.totalAdvisories || 0}
                                            pageSize={PAGE_SIZE}
                                            onPageChange={setAdvisoryPage}
                                        />
                                    </div>
                                )
                            }

                            {/* --- STAFF MANAGEMENT TAB --- */}
                            {
                                currentTab === 'staff' && (
                                    <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm animate-fade-in">
                                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
                                            <div>
                                                <h2 className="text-2xl font-black text-slate-800 tracking-tight">Staff Management</h2>
                                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Control system access & promote administrators</p>
                                            </div>
                                            <div className="bg-slate-50 border border-slate-100 rounded-3xl p-5 flex items-center gap-4">
                                                <div className="w-12 h-12 bg-slate-900 text-white rounded-2xl flex items-center justify-center font-black text-xl shadow-lg shadow-slate-200">
                                                    {userStats.admins}
                                                </div>
                                                <div>
                                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Active Staff</p>
                                                    <p className="text-sm font-black text-slate-800">Admin Authority Accounts</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                                            {/* Promotion Section */}
                                            <div className="lg:col-span-4 space-y-6">
                                                <div className="p-8 bg-slate-50/50 rounded-[2.5rem] border border-slate-100 shadow-inner relative z-20">
                                                    <button 
                                                        onClick={() => setIsCreateAdminModalOpen(true)}
                                                        className="w-12 h-12 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl flex items-center justify-center mb-6 shadow-xl shadow-blue-200 transition-colors cursor-pointer"
                                                        title="Create Admin"
                                                    >
                                                        <Plus size={24} />
                                                    </button>
                                                    <h3 className="text-lg font-black text-slate-800 tracking-tight mb-2">Create New Admin</h3>
                                                    <p className="text-xs text-slate-500 font-bold mb-8 leading-relaxed">Create a completely new administrator account directly from the dashboard.</p>
                                                    
                                                    <button 
                                                        onClick={() => setIsCreateAdminModalOpen(true)}
                                                        className="w-full h-16 bg-white border border-slate-200 hover:border-blue-500 rounded-[20px] shadow-sm flex items-center justify-between px-6 group transition-all"
                                                    >
                                                        <span className="text-sm font-bold text-slate-400 group-hover:text-blue-600 transition-colors">Setup new admin account...</span>
                                                        <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                                            <ArrowRight size={16} />
                                                        </div>
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Admin List Section */}
                                            <div className="lg:col-span-8">
                                                <div className="bg-slate-50/30 rounded-[3rem] border border-slate-100 p-10 h-full">
                                                    <div className="flex items-center justify-between mb-8">
                                                        <h3 className="text-sm font-black text-slate-800 uppercase tracking-[0.2em]">Authorized Personnel</h3>
                                                        <span className="px-3 py-1 bg-white border border-slate-100 rounded-full text-[10px] font-black text-slate-400 uppercase">{userStats.admins} Admins</span>
                                                    </div>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        {users.filter(u => u.role === 'admin').map(admin => (
                                                            <div key={admin.id} className="bg-white p-6 rounded-[2rem] border border-slate-50 flex items-center justify-between group hover:border-blue-200 hover:shadow-xl hover:shadow-blue-500/5 transition-all">
                                                                <div className="flex items-center gap-5">
                                                                    <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-black text-xl shadow-lg shadow-slate-200 group-hover:bg-blue-600 transition-colors">
                                                                        {(admin.full_name || '?')[0]}
                                                                    </div>
                                                                    <div className="min-w-0">
                                                                        <h4 className="font-black text-slate-800 truncate pr-2 flex items-center gap-2">
                                                                            {admin.full_name} 
                                                                            {admin.id === user.id && <Shield size={12} className="text-blue-500" />}
                                                                        </h4>
                                                                        <p className="text-[10px] font-bold text-slate-400 truncate">{admin.email}</p>
                                                                    </div>
                                                                </div>
                                                                {admin.id !== user.id && (
                                                                    <button 
                                                                        onClick={async () => {
                                                                            if (!window.confirm(`Revoke admin access for ${admin.full_name}?`)) return;
                                                                            try {
                                                                                const { error } = await supabase.from('profiles').update({ role: 'customer' }).eq('id', admin.id);
                                                                                if (error) throw error;
                                                                                setNotification({ type: 'success', message: 'Staff authority revoked' });
                                                                                fetchUsers();
                                                                            } catch (err) {
                                                                                setNotification({ type: 'error', message: 'Failed to demote staff' });
                                                                            }
                                                                        }}
                                                                        className="p-3 text-slate-200 hover:text-rose-600 hover:bg-rose-50 rounded-2xl transition-all opacity-0 group-hover:opacity-100"
                                                                        title="Revoke Authority"
                                                                    >
                                                                        <Trash2 size={22} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )
                            }

                        </div> {/* end min-h-[500px] */}
                    </div> {/* end flex-1 overflow-hidden */}
                </div> {/* end flex flex-col lg:flex-row gap-8 */}

                {/* --- MODALS --- */}

                {/* Incident Modal */}
                {
                    selectedIncident && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-slate-900/80 backdrop-blur-md">
                            <div className="bg-white rounded-[32px] p-0 max-w-6xl w-full shadow-2xl overflow-hidden flex flex-col md:flex-row h-full max-h-[95vh] sm:max-h-[85vh]">
                                <div className="w-full md:w-3/5 bg-slate-100 relative min-h-[300px] flex items-center justify-center overflow-hidden group">
                                    {/* Map or Image View */}
                                    {selectedIncident.evidence_url ? (
                                        <div className="relative w-full h-full flex items-center justify-center bg-black/5">
                                            <img 
                                                src={selectedIncident.evidence_url} 
                                                className="w-full h-full object-contain transition-transform duration-700 group-hover:scale-105" 
                                                alt="Incident" 
                                                onClick={() => setLightboxImage(selectedIncident.evidence_url)}
                                                style={{ cursor: 'zoom-in' }}
                                                title="View Full Resolution"
                                            />
                                            <div className="absolute top-6 left-6 bg-white/90 backdrop-blur-md px-4 py-2 rounded-xl border border-white/20 shadow-xl flex items-center gap-3">
                                                <div className="w-2 h-2 bg-blue-600 rounded-full animate-pulse"></div>
                                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-800">Evidence ID: {selectedIncident.id.slice(0, 8)}</span>
                                            </div>
                                        </div>
                                    ) : selectedIncident.latitude ? (
                                        <MapContainer center={[selectedIncident.latitude, selectedIncident.longitude]} zoom={15} style={{ height: '100%', width: '100%' }}>
                                            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                                            <Marker position={[selectedIncident.latitude, selectedIncident.longitude]} />
                                        </MapContainer>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center h-full bg-slate-50 p-12 text-center">
                                            <div className="w-16 h-16 bg-white rounded-3xl flex items-center justify-center shadow-sm mb-6 text-slate-300">
                                                <ImageOff size={32} />
                                            </div>
                                            <h4 className="font-black text-slate-800 uppercase tracking-widest mb-2 text-xs">{t('no_imagery')}</h4>
                                            <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest max-w-[200px] leading-relaxed opacity-60">Visual evidence not provided by reporter</p>
                                        </div>
                                    )}
                                </div>
                                <div className="w-full md:w-2/5 p-6 sm:p-10 overflow-y-auto bg-white border-l border-slate-100">
                                    <div className="flex justify-between items-start mb-4">
                                        <h3 className="text-xl sm:text-2xl font-black text-slate-800 leading-tight">{selectedIncident.type}</h3>
                                        <button onClick={() => setSelectedIncident(null)} className="p-2 hover:bg-slate-50 rounded-full transition-colors"><X className="text-slate-400" /></button>
                                    </div>
                                    <div className="relative mb-6">
                                        <pre className="text-[10px] sm:text-xs font-mono bg-slate-50 p-3 sm:p-4 rounded-xl whitespace-pre-wrap pr-12">{generateServiceReport(selectedIncident)}</pre>
                                        <button
                                            onClick={() => handleCopyServiceReport(selectedIncident)}
                                            className="absolute top-2 right-2 p-2 bg-white rounded-lg shadow-sm border border-slate-200 text-slate-400 hover:text-blue-600 transition-colors"
                                            title="Copy Service Report"
                                        >
                                            <Copy size={16} />
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3 mb-3">
                                        <button
                                            onClick={() => updateStatus('In Progress')}
                                            className={`py-2.5 sm:py-3 font-bold rounded-xl text-[10px] sm:text-xs uppercase transition-all ${selectedIncident.status === 'In Progress' ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-600'}`}
                                        >
                                            Acknowledge
                                        </button>
                                        <button
                                            onClick={() => updateStatus('Resolved')}
                                            className={`py-2.5 sm:py-3 font-bold rounded-xl text-[10px] sm:text-xs uppercase transition-all ${selectedIncident.status === 'Resolved' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-600'}`}
                                        >
                                            Resolve
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 mb-4">
                                        <button
                                            onClick={() => updateStatus('Dispatched')}
                                            className={`py-3 sm:py-4 font-black uppercase rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 text-[10px] sm:text-xs ${selectedIncident.status === 'Dispatched' ? 'bg-indigo-700 text-white' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                                        >
                                            <Truck size={14} /> Dispatch
                                        </button>
                                        <button
                                            onClick={() => updateStatus('On-Site')}
                                            className={`py-3 sm:py-4 font-black uppercase rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 text-[10px] sm:text-xs ${selectedIncident.status === 'On-Site' ? 'bg-orange-600 text-white' : 'bg-orange-500 text-white hover:bg-orange-600'}`}
                                        >
                                            <Zap size={14} /> On-Site
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 mb-4">
                                        <button
                                            onClick={() => {
                                                const doc = new jsPDF();
                                                doc.setFontSize(20);
                                                doc.text('INCIDENT SERVICE REPORT', 20, 20);
                                                doc.setFontSize(10);
                                                doc.text(`ID: ${selectedIncident.id}`, 20, 30);
                                                doc.text(`Type: ${selectedIncident.type}`, 20, 40);
                                                doc.text(`Status: ${selectedIncident.status}`, 20, 50);
                                                doc.text(`Date: ${new Date(selectedIncident.created_at).toLocaleString()}`, 20, 60);
                                                doc.setFontSize(12);
                                                doc.text('Description:', 20, 80);
                                                doc.setFontSize(10);
                                                doc.text(selectedIncident.description || 'No description provided.', 20, 90, { maxWidth: 170 });
                                                doc.save(`Incident_Report_${selectedIncident.id.slice(0, 8)}.pdf`);
                                            }}
                                            className="py-3 sm:py-4 bg-slate-100 text-slate-700 font-bold uppercase rounded-xl flex items-center justify-center gap-2 text-[10px] sm:text-xs hover:bg-slate-200"
                                        >
                                            <Download size={14} /> Download PDF
                                        </button>
                                        <button onClick={() => confirmDelete(selectedIncident, 'incident')} className="py-2.5 text-rose-500 font-bold text-[10px] sm:text-xs uppercase hover:bg-rose-50 rounded-xl transition-colors">Delete Report</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )
                }

                {/* User Profile Modal */}
                {
                    selectedUserProfile && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                            <div className="bg-white rounded-[40px] p-10 max-w-3xl w-full shadow-2xl shadow-blue-900/10 max-h-[90vh] overflow-y-auto custom-scrollbar border border-slate-100">
                                <div className="flex justify-between items-start mb-10">
                                    <div className="flex items-center gap-6">
                                        <div className="w-24 h-24 rounded-[2rem] bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white text-4xl font-black shadow-xl shadow-blue-500/30">
                                            {(selectedUserProfile.full_name || selectedUserProfile.email)[0].toUpperCase()}
                                        </div>
                                        <div>
                                            <h3 className="text-4xl font-black text-slate-800 tracking-tight">{selectedUserProfile.full_name || 'Anonymous Resident'}</h3>
                                            <p className="text-lg text-slate-500 font-bold mt-1">{selectedUserProfile.email}</p>
                                            <div className="flex items-center gap-3 mt-3">
                                                <span className={`text-xs font-black uppercase tracking-widest px-3 py-1.5 rounded-xl ${selectedUserProfile.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>{selectedUserProfile.role}</span>
                                                <span className="text-xs font-black uppercase tracking-widest bg-slate-100 text-slate-600 px-3 py-1.5 rounded-xl flex items-center gap-1">
                                                    <MapPin size={12} /> {selectedUserProfile.barangay || 'No Area Specified'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <button onClick={() => setSelectedUserProfile(null)} className="p-3 bg-slate-50 hover:bg-slate-100 rounded-2xl transition-all shadow-sm"><X size={20} className="text-slate-500 font-bold" /></button>
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-10">
                                    <div className="p-5 bg-gradient-to-br from-slate-50 to-slate-100/50 rounded-3xl border border-slate-100">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1"><User size={12} /> First Name</p>
                                        <p className="font-black text-xl text-slate-700">{selectedUserProfile.first_name || 'Not set'}</p>
                                    </div>
                                    <div className="p-5 bg-gradient-to-br from-slate-50 to-slate-100/50 rounded-3xl border border-slate-100">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1"><User size={12} /> Last Name</p>
                                        <p className="font-black text-xl text-slate-700">{selectedUserProfile.last_name || 'Not set'}</p>
                                    </div>
                                    <div className="p-5 bg-gradient-to-br from-slate-50 to-slate-100/50 rounded-3xl border border-slate-100 md:col-span-1 col-span-2">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1"><Phone size={12} /> Contact Path</p>
                                        <p className="font-black text-xl text-slate-700">{selectedUserProfile.phone || 'No phone set'}</p>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="flex gap-4 mb-10">
                                    <button
                                        onClick={() => {
                                            setCurrentTab('incidents');
                                            setSearchQuery(selectedUserProfile.full_name);
                                            setSelectedUserProfile(null);
                                        }}
                                        className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-200 transition-all flex items-center justify-center gap-2"
                                    >
                                        <Search size={18} /> Deep View Activity
                                    </button>
                                </div>

                                {/* History Lists */}
                                <div className="grid md:grid-cols-2 gap-8">
                                    <div>
                                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                                            <div className="w-1.5 h-1.5 rounded-full bg-blue-600" /> Recent Incident Logs
                                        </h4>
                                        <div className="space-y-3">
                                            {allIncidents.filter(i => i.user_id === selectedUserProfile.id).length > 0 ? (
                                                allIncidents.filter(i => i.user_id === selectedUserProfile.id).slice(0, 5).map(i => (
                                                    <div key={i.id} className="flex justify-between items-center bg-slate-50 p-3 rounded-xl border border-slate-100">
                                                        <div>
                                                            <p className="text-xs font-bold text-slate-800">{i.type}</p>
                                                            <p className="text-[9px] text-slate-400 uppercase font-black">{new Date(i.created_at).toLocaleDateString()}</p>
                                                        </div>
                                                        <span className={`text-[9px] font-black uppercase px-2 py-1 rounded ${i.status === 'Resolved' ? 'bg-emerald-100 text-emerald-600' : 'bg-blue-100 text-blue-600'}`}>{i.status}</span>
                                                    </div>
                                                ))
                                            ) : (
                                                <p className="text-xs text-slate-400 italic py-4 text-center bg-slate-50 rounded-xl">No reports logged for this resident.</p>
                                            )}
                                        </div>
                                    </div>

                                </div>
                            </div>
                        </div>
                    )
                }

                {/* --- FULLSCREEN LIGHTBOX --- */}
                <AnimatePresence>
                    {lightboxImage && (
                        <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 z-[200] bg-slate-900/95 backdrop-blur-xl flex items-center justify-center p-4"
                            onClick={() => setLightboxImage(null)}
                        >
                            <button className="absolute top-8 right-8 text-white/50 hover:text-white transition-colors">
                                <AlertCircle size={32} className="rotate-45" />
                            </button>
                            <motion.img 
                                initial={{ scale: 0.9, y: 20 }}
                                animate={{ scale: 1, y: 0 }}
                                exit={{ scale: 0.9, y: 20 }}
                                src={lightboxImage} 
                                className="max-w-full max-h-[90vh] rounded-3xl shadow-2xl border-4 border-white/10"
                                onClick={(e) => e.stopPropagation()}
                            />
                        </motion.div>
                    )}
                </AnimatePresence>


                {/* Notification Toast */}
                {
                    notification && (
                        <div className={`fixed bottom-6 right-6 z-[110] px-6 py-4 rounded-xl shadow-2xl flex items-center gap-4 animate-slide-up ${notification.type === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'}`}>
                            {notification.type === 'error' ? <AlertCircle size={20} /> : <CheckCircle size={20} />}
                            <span className="font-bold text-sm">{notification.message}</span>
                        </div>
                    )
                }

                {/* Confirm Modal */}
                {
                    confirmModal.isOpen && (
                        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                            <div className="bg-white rounded-3xl p-8 max-w-sm w-full">
                                <h3 className="text-xl font-black text-slate-800 text-center mb-2">{confirmModal.title}</h3>
                                <p className="text-slate-500 text-center mb-6">{confirmModal.message}</p>
                                <div className="flex gap-3">
                                    <button onClick={() => setConfirmModal({ ...confirmModal, isOpen: false })} className="flex-1 py-3 bg-slate-100 rounded-xl font-bold text-slate-600">Cancel</button>
                                    <button onClick={confirmModal.onConfirm} className="flex-1 py-3 bg-rose-600 text-white rounded-xl font-bold shadow-lg">Confirm</button>
                                </div>
                            </div>
                        </div>
                    )
                }


                {/* Edit User Modal */}
                {
                    editModal.isOpen && (
                        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
                            <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl animate-scale-up">
                                <div className="flex justify-between items-center mb-6">
                                    <h3 className="text-xl font-black text-slate-800">{t('edit_user')}</h3>
                                    <button onClick={() => setEditModal({ isOpen: false, user: null })} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><X className="text-slate-400" /></button>
                                </div>

                                <div className="space-y-4 mb-8">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">First Name</label>
                                            <input
                                                type="text"
                                                value={editForm.first_name}
                                                onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
                                                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                                                placeholder="Enter first name"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Last Name</label>
                                            <input
                                                type="text"
                                                value={editForm.last_name}
                                                onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
                                                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                                                placeholder="Enter last name"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Residential Area / Barangay</label>
                                        <input
                                            type="text"
                                            value={editForm.barangay}
                                            onChange={(e) => setEditForm({ ...editForm, barangay: e.target.value })}
                                            className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                                            placeholder="e.g. Barangay Casisang"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Display Name Reference</label>
                                        <input
                                            type="text"
                                            value={editForm.full_name}
                                            onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                                            className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Role</label>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => setEditForm({ ...editForm, role: 'customer' })}
                                                className={`flex-1 py-3 rounded-xl font-bold text-xs uppercase tracking-widest border-2 transition-all ${editForm.role === 'customer' ? 'border-blue-500 bg-blue-50 text-blue-600' : 'border-slate-100 bg-white text-slate-400 hover:border-slate-200'}`}
                                            >
                                                Customer
                                            </button>
                                            <button
                                                onClick={() => setEditForm({ ...editForm, role: 'admin' })}
                                                className={`flex-1 py-3 rounded-xl font-bold text-xs uppercase tracking-widest border-2 transition-all ${editForm.role === 'admin' ? 'border-purple-500 bg-purple-50 text-purple-600' : 'border-slate-100 bg-white text-slate-400 hover:border-slate-200'}`}
                                            >
                                                Admin
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <button
                                    onClick={handleUpdateUser}
                                    className="w-full py-4 rounded-xl bg-blue-600 text-white font-black uppercase tracking-widest shadow-lg shadow-blue-500/30 hover:bg-blue-700 hover:scale-[1.02] active:scale-[0.98] transition-all"
                                >
                                    {t('save_changes')}
                                </button>
                            </div>
                        </div>
                    )
                }

                {/* --- NEW: Profile Management Modal --- */}
                <ProfileManagementModal
                    isOpen={isProfileModalOpen}
                    onClose={() => setIsProfileModalOpen(false)}
                    user={user}
                    onUpdate={handleUpdateProfile}
                />

                {/* Advisory Creation Modal */}
                {
                    isAnnouncementModalOpen && (
                        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md">
                            <div className="bg-white rounded-[40px] p-10 max-w-lg w-full shadow-2xl relative animate-slide-up">
                                <button onClick={() => setIsAnnouncementModalOpen(false)} className="absolute top-8 right-8 p-2 hover:bg-slate-100 rounded-full transition-colors"><X size={20} className="text-slate-400" /></button>

                                <div className="flex items-center gap-4 mb-8">
                                    <div className="p-3 bg-rose-50 text-rose-600 rounded-2xl">
                                        <Zap size={24} />
                                    </div>
                                    <div>
                                        <h3 className="text-2xl font-black text-slate-800 tracking-tight">{t('post_new_advisory')}</h3>
                                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{t('broadcast_subtitle')}</p>
                                    </div>
                                </div>

                                <form onSubmit={handleCreateAnnouncement} className="space-y-6">
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Category</label>
                                        <div className="flex gap-2">
                                            {['Emergency', 'Maintenance', 'Update'].map(type => (
                                                <button
                                                    key={type}
                                                    type="button"
                                                    onClick={() => setAnnouncementForm({ ...announcementForm, type })}
                                                    className={`flex-1 py-3 rounded-xl font-bold text-[10px] uppercase tracking-widest border-2 transition-all ${announcementForm.type === type ? (type === 'Emergency' ? 'border-rose-500 bg-rose-50 text-rose-600' : type === 'Maintenance' ? 'border-blue-500 bg-blue-50 text-blue-600' : 'border-emerald-500 bg-emerald-50 text-emerald-600') : 'border-slate-100 bg-white text-slate-400'}`}
                                                >
                                                    {type}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Headline</label>
                                        <input
                                            type="text"
                                            required
                                            placeholder="e.g. Scheduled Maintenance"
                                            value={announcementForm.title}
                                            onChange={e => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                                            className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 font-bold text-sm text-slate-700 outline-none focus:ring-2 focus:ring-blue-600/20"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Detailed Message</label>
                                        <textarea
                                            required
                                            placeholder="Explain the details here..."
                                            rows={4}
                                            value={announcementForm.content}
                                            onChange={e => setAnnouncementForm({ ...announcementForm, content: e.target.value })}
                                            className="w-full px-5 py-4 rounded-2xl border border-slate-100 bg-slate-50 font-bold text-sm text-slate-700 outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
                                        />
                                    </div>

                                    <div className="flex items-center gap-3 p-4 bg-rose-50 border border-rose-100 rounded-2xl">
                                        <input
                                            type="checkbox"
                                            id="sendSmsOption"
                                            checked={announcementForm.send_sms}
                                            onChange={e => setAnnouncementForm({ ...announcementForm, send_sms: e.target.checked })}
                                            className="w-5 h-5 rounded border-gray-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                                        />
                                        <div className="flex flex-col">
                                            <label htmlFor="sendSmsOption" className="text-sm font-black text-rose-700 cursor-pointer">Mass SMS Broadcast</label>
                                            <span className="text-[10px] text-rose-500 font-bold leading-tight">Send this alert directly to all registered resident phone numbers via Twilio.</span>
                                        </div>
                                    </div>

                                    <button
                                        type="submit"
                                        className="w-full py-5 bg-slate-900 text-white font-black uppercase text-sm rounded-2xl shadow-xl hover:bg-black transition-all active:scale-95 flex items-center justify-center gap-3 mt-4"
                                    >
                                        {t('publish_alert')} <Send size={20} />
                                    </button>
                                </form>
                            </div>
                        </div>
                    )
                }
                {/* Transcript Modal */}
                {
                    selectedTranscript && (
                        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                            <div className="bg-white rounded-3xl p-8 max-w-2xl w-full shadow-2xl max-h-[90vh] flex flex-col">
                                <div className="flex justify-between items-center mb-6">
                                    <div>
                                        <h3 className="text-xl font-black text-slate-800">{t('chat_transcript')}</h3>
                                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">
                                            Resident: {selectedTranscript.user_name || 'Anonymous Resident'}
                                        </p>
                                    </div>
                                    <button onClick={() => setSelectedTranscript(null)} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><X size={20} className="text-slate-400" /></button>
                                </div>

                                <div className="flex-1 overflow-y-auto space-y-4 p-4 bg-slate-50 rounded-2xl border border-slate-100 min-h-[300px]">
                                    {selectedTranscript.metadata?.transcript?.length > 0 ? (
                                        selectedTranscript.metadata.transcript.map((msg, i) => (
                                            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                                <div className={`max-w-[80%] rounded-2xl px-4 py-3 ${msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200 shadow-sm'}`}>
                                                    <p className="text-sm font-bold whitespace-pre-wrap">{msg.content}</p>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="h-full flex flex-col items-center justify-center text-slate-400 italic">
                                            <Bot size={32} className="mb-2 text-slate-300" />
                                            <p>{t('no_chat_history')}</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )
                }

                {/* --- GAP 4: Enhanced Delivery Tracking Report Modal --- */}
                {
                    deliveryReport && (
                        <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md">
                            <div className="bg-white rounded-[40px] p-10 max-w-lg w-full shadow-2xl relative animate-scale-up text-center border-4 border-slate-50">
                                <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner ${deliveryReport.success ? 'bg-emerald-100 text-emerald-500' : 'bg-rose-100 text-rose-500'
                                    }`}>
                                    <Send size={40} className={deliveryReport.success ? 'animate-bounce' : ''} />
                                </div>
                                <h3 className="text-3xl font-black text-slate-800 mb-2 tracking-tight">
                                    {deliveryReport.success ? 'Broadcast Sent Successfully' : 'Broadcast Completed'}
                                </h3>
                                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-8">
                                    Delivery Report Generated • {new Date(deliveryReport.timestamp).toLocaleString()}
                                </p>

                                <div className="bg-slate-50 rounded-2xl p-6 mb-8 text-left border border-slate-100">
                                    <h4 className="font-bold text-slate-800 mb-4">{deliveryReport.announcement.title}</h4>
                                    <p className="text-xs text-slate-500 mb-4">Type: {deliveryReport.announcement.type}</p>

                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                                            <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">{t('total_targets')}</span>
                                            <span className="font-black text-slate-800">{deliveryReport.totalTargeted || deliveryReport.totalTarget || 'N/A'}</span>
                                        </div>
                                        <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                                            <span className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-emerald-500"></div> {t('delivered')}
                                            </span>
                                            <span className="font-black text-emerald-600">{deliveryReport.total_sent || deliveryReport.successCount || 0}</span>
                                        </div>
                                        <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                                            <span className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-rose-500"></div> {t('failed')}
                                            </span>
                                            <span className="font-black text-rose-600">{deliveryReport.total_failed || deliveryReport.failedCount || 0}</span>
                                        </div>

                                        {/* Success Rate */}
                                        <div className="flex justify-between items-center pt-2">
                                            <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Success Rate</span>
                                            <span className={`font-black ${(deliveryReport.total_sent || deliveryReport.successCount || 0) > 0 ? 'text-emerald-600' : 'text-rose-600'
                                                }`}>
                                                {deliveryReport.totalTargeted > 0
                                                    ? Math.round(((deliveryReport.total_sent || deliveryReport.successCount || 0) / deliveryReport.totalTargeted) * 100)
                                                    : 0}%
                                            </span>
                                        </div>
                                    </div>

                                    {/* Failure Reasons */}
                                    {deliveryReport.deliveryDetails?.failure_reasons && deliveryReport.deliveryDetails.failure_reasons.length > 0 && (
                                        <div className="mt-4 pt-4 border-t border-slate-200">
                                            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Failure Reasons</p>
                                            <div className="space-y-1">
                                                {deliveryReport.deliveryDetails.failure_reasons.map((reason, index) => (
                                                    <p key={index} className="text-xs text-rose-600">• {reason}</p>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="flex gap-3">
                                    <button
                                        onClick={() => {
                                            // Export delivery report as CSV
                                            const csvContent = [
                                                ['Metric', 'Value'],
                                                ['Broadcast Title', deliveryReport.announcement.title],
                                                ['Type', deliveryReport.announcement.type],
                                                ['Timestamp', new Date(deliveryReport.timestamp).toLocaleString()],
                                                ['Total Targeted', deliveryReport.totalTargeted || deliveryReport.totalTarget || 'N/A'],
                                                ['Delivered', deliveryReport.total_sent || deliveryReport.successCount || 0],
                                                ['Failed', deliveryReport.total_failed || deliveryReport.failedCount || 0],
                                                ['Success Rate', `${deliveryReport.totalTargeted > 0
                                                    ? Math.round(((deliveryReport.total_sent || deliveryReport.successCount || 0) / deliveryReport.totalTargeted) * 100)
                                                    : 0}%`]
                                            ].map(row => row.join(',')).join('\n');

                                            const blob = new Blob([csvContent], { type: 'text/csv' });
                                            const url = window.URL.createObjectURL(blob);
                                            const a = document.createElement('a');
                                            a.href = url;
                                            a.download = `delivery_report_${new Date().toISOString().split('T')[0]}.csv`;
                                            a.click();
                                            window.URL.revokeObjectURL(url);
                                        }}
                                        className="flex-1 py-3 bg-emerald-600 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl hover:bg-emerald-700 transition-all active:scale-95 flex items-center justify-center gap-2"
                                    >
                                        <Download size={16} />
                                        Export Report
                                    </button>
                                    <button
                                        onClick={() => setDeliveryReport(null)}
                                        className="flex-1 py-3 bg-slate-900 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl hover:bg-black transition-all active:scale-95"
                                    >
                                        {t('acknowledge')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )
                }
            </main >

            <ProfileManagementModal
                isOpen={isProfileModalOpen}
                onClose={() => setIsProfileModalOpen(false)}
                user={user}
                onUpdate={handleUpdateProfile}
            />

            {/* Create Admin Modal */}
            {isCreateAdminModalOpen && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md">
                    <div className="bg-white rounded-[2rem] p-8 max-w-md w-full shadow-2xl relative animate-fade-in">
                        <button onClick={() => setIsCreateAdminModalOpen(false)} className="absolute top-6 right-6 text-slate-400 hover:text-slate-800 transition-colors">
                            <X size={24} />
                        </button>
                        <div className="w-16 h-16 bg-blue-600 text-white rounded-2xl flex items-center justify-center mb-6 shadow-xl shadow-blue-200">
                            <Shield size={32} />
                        </div>
                        <h2 className="text-2xl font-black text-slate-800 tracking-tight mb-2">Create Administrator</h2>
                        <p className="text-xs text-slate-500 font-bold mb-8">Setup a new admin account. They will be able to log in immediately.</p>
                        
                        <div className="space-y-4">
                            <div>
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block mb-2">Full Name</label>
                                <input 
                                    type="text"
                                    value={newAdminForm.fullName}
                                    onChange={e => setNewAdminForm({...newAdminForm, fullName: e.target.value})}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold focus:border-blue-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block mb-2">Email Address</label>
                                <input 
                                    type="email"
                                    value={newAdminForm.email}
                                    onChange={e => setNewAdminForm({...newAdminForm, email: e.target.value})}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold focus:border-blue-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block mb-2">Password</label>
                                <div className="relative">
                                    <input 
                                        type={showAdminPassword ? "text" : "password"}
                                        value={newAdminForm.password}
                                        onChange={e => setNewAdminForm({...newAdminForm, password: e.target.value})}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pr-12 text-sm font-bold focus:border-blue-500 outline-none"
                                    />
                                    <button 
                                        onClick={() => setShowAdminPassword(!showAdminPassword)}
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors"
                                    >
                                        {showAdminPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>
                            </div>
                            
                            <button 
                                onClick={async () => {
                                    if (!newAdminForm.email || !newAdminForm.password || !newAdminForm.fullName) {
                                        setNotification({ type: 'error', message: 'Please fill all fields' });
                                        return;
                                    }
                                    try {
                                        const tempSupabase = createClient(
                                            import.meta.env.VITE_SUPABASE_URL,
                                            import.meta.env.VITE_SUPABASE_ANON_KEY,
                                            { auth: { persistSession: false, autoRefreshToken: false } }
                                        );
                                        
                                        const { data, error } = await tempSupabase.auth.signUp({
                                            email: newAdminForm.email,
                                            password: newAdminForm.password,
                                            options: {
                                                data: {
                                                    full_name: newAdminForm.fullName,
                                                    role: 'admin'
                                                }
                                            }
                                        });
                                        if (error) throw error;
                                        
                                        if (data.user) {
                                            await supabase.from('profiles').update({ role: 'admin' }).eq('id', data.user.id);
                                            
                                            // Audit Log
                                            await logAuditAction({
                                                action: 'CREATE_ADMIN',
                                                table: 'profiles',
                                                details: `Created new administrator account for ${newAdminForm.fullName} (${newAdminForm.email})`,
                                                rawData: { target_email: newAdminForm.email, target_name: newAdminForm.fullName, target_id: data.user.id },
                                                severity: 'high',
                                                category: 'security'
                                            });
                                        }
                                        
                                        setNotification({ type: 'success', message: 'Admin account created!' });
                                        setIsCreateAdminModalOpen(false);
                                        setNewAdminForm({ fullName: '', email: '', password: '', confirmPassword: '' });
                                        fetchUsers();
                                    } catch(err) {
                                        setNotification({ type: 'error', message: err.message || 'Failed to create admin' });
                                    }
                                }}
                                className="w-full mt-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl py-4 font-black uppercase tracking-widest text-xs transition-colors"
                            >
                                Create Account
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Notification Toast */}
            {
                notification && (
                    <div className={`fixed bottom-8 right-8 z-[150] px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-slide-up ${notification.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}>
                        {notification.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
                        <p className="font-black text-sm uppercase tracking-widest">{notification.message}</p>
                    </div>
                )
            }
        </div >
    );
}
