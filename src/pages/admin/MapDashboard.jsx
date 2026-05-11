import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, GeoJSON, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { supabase } from '../../utils/supabaseClient';
import { logAuditAction } from '../../utils/auditService';
import Sidebar from '../../components/Sidebar';
import DashboardHeader from '../../components/common/DashboardHeader';
import { getCurrentUser, isAuthenticated } from '../../utils/auth';
import { useNavigate } from 'react-router-dom';
import { Map as MapIcon, Navigation, Layers, AlertTriangle, Activity, Thermometer, MapPin } from 'lucide-react';
import L from 'leaflet';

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

// Custom Icons for Status
const redIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

const greenIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

const userIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});


function MapController({ center, zoom }) {
    const map = useMap();
    useEffect(() => {
        if (center) {
            map.flyTo(center, zoom || map.getZoom(), { duration: 1.5 });
        }
    }, [center, zoom, map]);
    return null;
}

export default function IncidentCommandCenter() {
    const [user, setUser] = useState(() => getCurrentUser());
    const [incidents, setIncidents] = useState([]);
    const [barangays, setBarangays] = useState(null);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [showHeatmap, setShowHeatmap] = useState(false);
    const [heatmapIntensity, setHeatmapIntensity] = useState('medium');
    const [selectedTimeRange, setSelectedTimeRange] = useState('24h');
    const [heatmapData, setHeatmapData] = useState([]);
    const [liveUsers, setLiveUsers] = useState([]);
    const [showLiveUsers, setShowLiveUsers] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        if (!isAuthenticated()) {
            navigate('/login');
            return;
        }
        setUser(getCurrentUser());
    }, [navigate]);
    // Center of Malaybalay City, Bukidnon
    const defaultCenter = [8.1299, 125.1320];

    const [filterPriority, setFilterPriority] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedMapIncident, setSelectedMapIncident] = useState(null);
    const [mapView, setMapView] = useState({ center: defaultCenter, zoom: 13 });

    const panToIncident = (incident) => {
        if (incident.latitude && incident.longitude) {
            setMapView({
                center: [parseFloat(incident.latitude), parseFloat(incident.longitude)],
                zoom: 16
            });
            setSelectedMapIncident(incident.id);
        }
    };

    const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
    const [selectedBarangayForBroadcast, setSelectedBarangayForBroadcast] = useState(null);
    const [broadcastContent, setBroadcastContent] = useState('');
    const [broadcastTitle, setBroadcastTitle] = useState('Service Advisory');
    const [broadcastType, setBroadcastType] = useState('Maintenance');
    const [sendingBroadcast, setSendingBroadcast] = useState(false);

    const handleSendBroadcast = async () => {
        if (!broadcastContent.trim()) return;
        setSendingBroadcast(true);
        try {
            const { error } = await supabase
                .from('announcements')
                .insert([{
                    title: broadcastTitle,
                    content: broadcastContent,
                    type: broadcastType,
                    target_barangay: selectedBarangayForBroadcast,
                    is_active: true
                }]);

            if (error) throw error;
            setIsBroadcastModalOpen(false);
            setBroadcastContent('');
        } catch (err) {
            console.error('Broadcast error:', err);
        } finally {
            setSendingBroadcast(false);
        }
    };

    useEffect(() => {
        fetchIncidents();
        fetchBarangays();
        fetchLiveUsers();

        const channel = supabase
            .channel('map_incidents')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'incidents' },
                () => {
                    console.log('Incident updated, refreshing map...');
                    fetchIncidents();
                }
            )
            .subscribe();

        const userChannel = supabase
            .channel('live_users_ping')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'live_locations' },
                () => {
                    fetchLiveUsers();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
            supabase.removeChannel(userChannel);
        };
    }, []);

    const fetchLiveUsers = async () => {
        try {
            const { data, error } = await supabase
                .from('live_locations')
                .select('*')
                .gt('last_updated', new Date(Date.now() - 5 * 60 * 1000).toISOString()) // Last 5 mins
                .abortSignal(AbortSignal.timeout(5000)); // Safety timeout

            if (error) {
                // Silently handle 404 (Missing table) as it's an optional feature for the demo
                if (error.code === 'PGRST116' || error.status === 404) {
                    console.log('Live responder tracking is currently inactive (Table not found).');
                } else {
                    throw error;
                }
            }
            setLiveUsers(data || []);
        } catch (err) {
            console.warn('Responder tracking unavailable:', err.message);
        }
    };

    const fetchBarangays = async () => {
        try {
            const response = await fetch('/data/malaybalay-barangays.json');
            const data = await response.json();
            setBarangays(data);
        } catch (err) {
            console.error('Error loading geojson:', err);
        }
    };

    const fetchIncidents = async () => {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('incidents')
                .select('*')
                .not('latitude', 'is', null)
                .not('longitude', 'is', null);

            if (error) throw error;
            setIncidents(data || []);
            processHeatmapData(data || []);
        } catch (err) {
            console.error('Error fetching incidents:', err.message);
        } finally {
            setLoading(false);
        }
    };

    const processHeatmapData = (incidentsData) => {
        // Filter incidents based on time range
        const now = new Date();
        let startDate = new Date();

        switch (selectedTimeRange) {
            case '24h':
                startDate.setHours(now.getHours() - 24);
                break;
            case '7d':
                startDate.setDate(now.getDate() - 7);
                break;
            case '30d':
                startDate.setDate(now.getDate() - 30);
                break;
        }

        const filteredIncidents = incidentsData.filter(incident =>
            new Date(incident.created_at) >= startDate
        );

        // Group incidents by area for heatmap
        const heatmapPoints = filteredIncidents.map(incident => ({
            lat: parseFloat(incident.latitude),
            lng: parseFloat(incident.longitude),
            intensity: getHeatmapIntensity(incident),
            type: incident.type,
            severity: incident.severity,
            count: 1
        }));

        setHeatmapData(heatmapPoints);
    };

    const getHeatmapIntensity = (incident) => {
        const baseIntensity = incident.severity === 'High' ? 0.9 :
            incident.severity === 'Medium' ? 0.6 : 0.3;

        const timeMultiplier = heatmapIntensity === 'high' ? 1.5 :
            heatmapIntensity === 'medium' ? 1 : 0.7;

        return Math.min(baseIntensity * timeMultiplier, 1);
    };

    useEffect(() => {
        if (incidents.length > 0) {
            processHeatmapData(incidents);
        }
    }, [selectedTimeRange, heatmapIntensity, incidents]);

    const handleUpdateStatus = async (id, newStatus) => {
        try {
            const { error } = await supabase
                .from('incidents')
                .update({ status: newStatus })
                .eq('id', id);

            if (error) throw error;
            
            // Audit Log
            await logAuditAction({
                action: 'UPDATE_INCIDENT',
                table: 'incidents',
                details: `Updated incident #${id.slice(0,8)} status to ${newStatus}`,
                rawData: { incident_id: id, new_status: newStatus },
                severity: newStatus === 'Resolved' ? 'low' : 'medium',
                category: 'incident'
            });

            fetchIncidents();
        } catch (err) {
            console.error('Error updating status:', err);
        }
    };

    const filteredIncidents = incidents.filter(i => {
        const matchesPriority = filterPriority === 'All' || i.severity === filterPriority;
        const matchesSearch = i.location?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            i.type?.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesPriority && matchesSearch && i.status !== 'Resolved';
    });

    return (
        <div className="dashboard-layout">
            <Sidebar isOpen={sidebarOpen} toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />

            <main className="dashboard-main !p-0 flex flex-col h-screen overflow-hidden">
                <DashboardHeader
                    user={user}
                    onUpdateUser={setUser}
                    title="Incident Command Center"
                    subtitle="Real-time Service Monitoring & Response"
                    icon={<MapIcon size={28} />}
                    iconBgColor="bg-blue-600"
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                />
                <div className="flex-1 flex overflow-hidden relative">
                    {/* Left Side: Map Container */}
                    <div className="flex-1 relative">
                        {/* Map Filter Overlay */}
                        <div className="absolute top-6 left-16 z-[1000] flex flex-col gap-4">

                            {/* Heatmap Controls */}
                            <div className="bg-white/90 backdrop-blur p-3 rounded-xl shadow-2xl border border-slate-100">
                                <div className="flex items-center gap-2 mb-3">
                                    <Thermometer className="w-4 h-4 text-rose-600" />
                                    <span className="text-xs font-black text-slate-700">ACTIVITY DENSITY</span>
                                </div>

                                <button
                                    onClick={() => setShowHeatmap(!showHeatmap)}
                                    className={`w-full px-3 py-2 rounded-lg text-xs font-black transition-all mb-2 ${showHeatmap
                                            ? 'bg-rose-600 text-white shadow-lg'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                >
                                    {showHeatmap ? 'Hide Activity Map' : 'Show Activity Map'}
                                </button>

                                {showHeatmap && (
                                    <>
                                        <div className="mb-2">
                                            <label className="text-xs font-bold text-slate-600">Intensity</label>
                                            <div className="flex gap-1 mt-1">
                                                {['low', 'medium', 'high'].map(intensity => (
                                                    <button
                                                        key={intensity}
                                                        onClick={() => setHeatmapIntensity(intensity)}
                                                        className={`flex-1 px-2 py-1 rounded text-xs font-black transition-all ${heatmapIntensity === intensity
                                                                ? 'bg-rose-600 text-white'
                                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                                            }`}
                                                    >
                                                        {intensity}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div>
                                            <label className="text-xs font-bold text-slate-600">Time Range</label>
                                            <select
                                                value={selectedTimeRange}
                                                onChange={(e) => setSelectedTimeRange(e.target.value)}
                                                className="w-full mt-1 px-2 py-1 bg-slate-100 border border-slate-200 rounded text-xs font-bold"
                                            >
                                                <option value="24h">Last 24 Hours</option>
                                                <option value="7d">Last 7 Days</option>
                                                <option value="30d">Last 30 Days</option>
                                            </select>
                                        </div>
                                    </>
                                )}
                            </div>

                            {/* Live Responders Toggle */}
                            <div className="bg-white/90 backdrop-blur p-3 rounded-xl shadow-2xl border border-slate-100 min-w-[120px]">
                                <div className="flex items-center justify-between gap-4">
                                    <div className="flex items-center gap-2">
                                        <div className={`w-2 h-2 rounded-full ${showLiveUsers ? 'bg-blue-500 animate-ping' : 'bg-slate-300'}`}></div>
                                        <span className="text-[10px] font-black text-slate-700 uppercase tracking-widest">Live Users</span>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="sr-only peer"
                                            checked={showLiveUsers}
                                            onChange={() => setShowLiveUsers(!showLiveUsers)}
                                        />
                                        <div className="w-8 h-4 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-blue-600"></div>
                                    </label>
                                </div>
                            </div>

                            {/* Priority Filters */}
                            <div className="bg-white/90 backdrop-blur p-1 rounded-xl shadow-2xl border border-slate-100 flex gap-1">
                                {['All', 'High', 'Medium', 'Low'].map(p => (
                                    <button
                                        key={p}
                                        onClick={() => setFilterPriority(p)}
                                        className={`px-4 py-2 rounded-lg text-xs font-black transition-all ${filterPriority === p
                                            ? 'bg-slate-900 text-white shadow-lg'
                                            : 'text-slate-500 hover:bg-slate-100'
                                            }`}
                                    >
                                        {p}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <MapContainer
                            center={defaultCenter}
                            zoom={13}
                            style={{ height: '100%', width: '100%' }}
                            scrollWheelZoom={true}
                            className="z-0"
                        >
                            <TileLayer
                                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />
                            <MapController center={mapView.center} zoom={mapView.zoom} />

                            {barangays && (
                                <GeoJSON
                                    key={`geojson-${incidents.length}`}
                                    data={barangays}
                                    onEachFeature={(feature, layer) => {
                                        layer.on({
                                            click: (e) => {
                                                L.DomEvent.stopPropagation(e);
                                                setSelectedBarangayForBroadcast(feature.properties.name);
                                                setIsBroadcastModalOpen(true);
                                            }
                                        });
                                    }}
                                    style={(feature) => {
                                        const hasActive = incidents.some(i =>
                                            i.status !== 'Resolved' &&
                                            i.location?.toLowerCase().includes(feature.properties.name.toLowerCase())
                                        );
                                        return {
                                            fillColor: hasActive ? '#ef4444' : '#10b981',
                                            fillOpacity: 0.05,
                                            color: hasActive ? '#ef4444' : '#10b981',
                                            weight: 1,
                                            dashArray: '3'
                                        };
                                    }}
                                />
                            )}

                            {/* Activity Density Circles */}
                            {showHeatmap && heatmapData.map((point, index) => (
                                <CircleMarker
                                    key={`heatmap-${index}`}
                                    center={[point.lat, point.lng]}
                                    radius={300 + (point.intensity * 200)}
                                    fillColor={point.severity === 'High' ? '#ef4444' :
                                        point.severity === 'Medium' ? '#f97316' : '#facc15'}
                                    fillOpacity={point.intensity * 0.3}
                                    color={point.severity === 'High' ? '#ef4444' :
                                        point.severity === 'Medium' ? '#f97316' : '#facc15'}
                                    weight={1}
                                    opacity={point.intensity * 0.5}
                                >
                                    <Tooltip>
                                        <div className="text-xs">
                                            <p className="font-bold">{point.type}</p>
                                            <p>Severity: {point.severity}</p>
                                            <p>Activity: {(point.intensity * 100).toFixed(0)}%</p>
                                        </div>
                                    </Tooltip>
                                </CircleMarker>
                            ))}

                            {incidents.map((incident) => (
                                <Marker
                                    key={incident.id}
                                    position={[parseFloat(incident.latitude), parseFloat(incident.longitude)]}
                                    icon={incident.status === 'Resolved' ? greenIcon : redIcon}
                                >
                                    <Popup>
                                        <div className="min-w-[240px] p-1">
                                            <div className="flex justify-between items-start mb-2">
                                                <h4 className="font-black text-slate-800 text-base m-0 leading-tight">{incident.type}</h4>
                                                <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${incident.severity === 'High' ? 'bg-rose-600 text-white shadow-lg shadow-rose-500/20' :
                                                    incident.severity === 'Medium' ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20' : 'bg-yellow-400 text-slate-900 shadow-lg shadow-yellow-500/20'
                                                    }`}>
                                                    {incident.severity}
                                                </span>
                                            </div>
                                            <p className="text-[10px] text-slate-400 font-bold mb-3">{incident.location}</p>

                                            <div className="flex flex-col gap-2 mt-4">
                                                {incident.status !== 'Resolved' && (
                                                    <div className="flex gap-2">
                                                        <button
                                                            onClick={() => handleUpdateStatus(incident.id, 'Dispatched')}
                                                            className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-[10px] font-black uppercase tracking-wider hover:bg-blue-700 transition-colors"
                                                        >
                                                            Dispatch
                                                        </button>
                                                        <button
                                                            onClick={() => handleUpdateStatus(incident.id, 'Resolved')}
                                                            className="flex-1 py-2 bg-emerald-600 text-white rounded-lg text-[10px] font-black uppercase tracking-wider hover:bg-emerald-700 transition-colors"
                                                        >
                                                            Resolve
                                                        </button>
                                                    </div>
                                                )}
                                                <button
                                                    onClick={() => {
                                                        const barangayName = incident.location?.split(',')[0] || 'Unknown';
                                                        setSelectedBarangayForBroadcast(barangayName);
                                                        setBroadcastTitle(`Service Advisory: ${incident.type}`);
                                                        setBroadcastContent(`Notice to residents of ${barangayName}: We are currently attending to a ${incident.type} in your area. Expect possible service interruptions.`);
                                                        setIsBroadcastModalOpen(true);
                                                    }}
                                                    className="w-full py-2 bg-slate-900 text-white rounded-lg text-[10px] font-black uppercase tracking-wider hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                                                >
                                                    <AlertTriangle size={12} className="text-amber-400" /> Broadcast Advisory
                                                </button>
                                            </div>
                                        </div>
                                    </Popup>
                                </Marker>
                            ))}

                            {showLiveUsers && liveUsers.map((userPing) => (
                                <Marker
                                    key={`user-${userPing.user_id}`}
                                    position={[userPing.latitude, userPing.longitude]}
                                    icon={userIcon}
                                >
                                    <Popup>
                                        <div className="p-2 text-center">
                                            <div className="w-8 h-8 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-2">
                                                <MapPin size={16} />
                                            </div>
                                            <p className="text-xs font-black text-slate-800">{userPing.user_name}</p>
                                            <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mt-1">Live Responder</p>
                                            <p className="text-[9px] text-slate-400 mt-2">
                                                Last active: {new Date(userPing.last_updated).toLocaleTimeString()}
                                            </p>
                                        </div>
                                    </Popup>
                                </Marker>
                            ))}
                        </MapContainer>
                    </div>

                    {/* Right Side: Incident List Side Panel */}
                    <div className="w-96 bg-white border-l border-slate-100 flex flex-col shadow-2xl z-10">
                        <div className="p-8 border-b border-slate-50">
                            <h3 className="text-xl font-black text-slate-800 mb-4">Active Queue</h3>
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder="Search location..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm font-bold placeholder:text-slate-400 focus:bg-white focus:border-blue-500 transition-all outline-none"
                                />
                                <MapIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                            {filteredIncidents.length > 0 ? (
                                filteredIncidents.map(incident => (
                                    <div
                                        key={incident.id}
                                        onClick={() => panToIncident(incident)}
                                        className={`p-4 rounded-2xl border transition-all group cursor-pointer ${selectedMapIncident === incident.id ? 'border-blue-500 bg-blue-50/30 ring-2 ring-blue-500/10' : 'border-slate-100 bg-white hover:border-blue-200 hover:shadow-xl hover:shadow-blue-500/5'}`}
                                    >
                                        <div className="flex justify-between items-start mb-2">
                                            <span className={`px-2 py-0.5 rounded-md text-[8px] font-black uppercase ${
                                                incident.severity === 'High' ? 'bg-rose-600 text-white animate-pulse' : 
                                                incident.severity === 'Medium' ? 'bg-orange-500 text-white' : 
                                                'bg-yellow-400 text-slate-900'
                                                }`}>
                                                {incident.severity} Priority
                                            </span>
                                            <span className="text-[10px] font-bold text-slate-400">{new Date(incident.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                        </div>
                                        <h5 className="font-black text-slate-800 group-hover:text-blue-600 transition-colors mb-1">{incident.type}</h5>
                                        <p className="text-xs text-slate-500 font-medium mb-3 line-clamp-1">{incident.location}</p>

                                        <div className="flex items-center justify-between pt-3 border-t border-slate-50">
                                            <div className="flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></div>
                                                <span className="text-[10px] font-black uppercase text-slate-400">{incident.status || 'Pending'}</span>
                                            </div>
                                            <button className="p-1 text-slate-300 hover:text-blue-600 transition-colors">
                                                <Navigation size={14} />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="py-20 text-center">
                                    <AlertTriangle className="mx-auto text-slate-200 mb-4" size={48} />
                                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest">No Active Incidents</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Broadcast Modal */}
                {isBroadcastModalOpen && (
                    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-md">
                        <div className="bg-white w-full max-w-lg rounded-[40px] shadow-2xl overflow-hidden animate-slide-up">
                            <div className="p-10">
                                <div className="flex items-center justify-between mb-8">
                                    <div>
                                        <h3 className="text-2xl font-black text-slate-800 tracking-tight">Area Broadcast</h3>
                                        <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">Targeting: {selectedBarangayForBroadcast || 'All Areas'}</p>
                                    </div>
                                    <button onClick={() => setIsBroadcastModalOpen(false)} className="p-3 bg-slate-50 text-slate-400 hover:text-slate-800 rounded-2xl transition-all">
                                        <X size={20} />
                                    </button>
                                </div>

                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Advisory Title</label>
                                        <input
                                            type="text"
                                            value={broadcastTitle}
                                            onChange={(e) => setBroadcastTitle(e.target.value)}
                                            className="w-full h-14 px-6 rounded-2xl bg-slate-50 border border-slate-100 font-bold text-slate-700 outline-none focus:bg-white focus:border-blue-500 transition-all"
                                        />
                                    </div>

                                    <div className="grid grid-cols-3 gap-3">
                                        {['Maintenance', 'Emergency', 'System'].map(t => (
                                            <button
                                                key={t}
                                                onClick={() => setBroadcastType(t)}
                                                className={`py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${broadcastType === t ? 'bg-slate-900 text-white shadow-lg' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
                                            >
                                                {t}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Message Content</label>
                                        <textarea
                                            rows="4"
                                            value={broadcastContent}
                                            onChange={(e) => setBroadcastContent(e.target.value)}
                                            placeholder="Write your area-specific advisory..."
                                            className="w-full p-6 rounded-[30px] bg-slate-50 border border-slate-100 font-bold text-slate-700 outline-none focus:bg-white focus:border-blue-500 transition-all resize-none"
                                        ></textarea>
                                    </div>

                                    <button
                                        onClick={handleSendBroadcast}
                                        disabled={sendingBroadcast || !broadcastContent.trim()}
                                        className="w-full h-16 bg-blue-600 text-white rounded-[24px] font-black text-sm uppercase tracking-widest shadow-2xl shadow-blue-500/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:hover:scale-100"
                                    >
                                        {sendingBroadcast ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <><AlertTriangle size={18} /> Send Area Broadcast</>}
                                    </button>
                                    <p className="text-center text-[10px] text-slate-400 font-bold">This message will only be visible to residents of {selectedBarangayForBroadcast}.</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

const X = ({ size }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
);
