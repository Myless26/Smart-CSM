import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../../components/Sidebar';
import { getCurrentUser, isAuthenticated } from '../../utils/auth';
import { supabase } from '../../utils/supabaseClient';
import {
    Search,
    Bell,
    MessageSquare,
    ChevronDown,
    AlertTriangle,
    Droplet,
    Thermometer,
    Trash2,
    Send,
    CheckCircle,
    Sparkles,
    X,
    Phone,
    Info,
    ShieldCheck,
    Clock,
    ArrowRight,
    Map,
    Bot
} from 'lucide-react';
import { useTranslation } from '../../utils/translations';
import { usePreferences } from '../../context/PreferencesContext';
import AquaAdviceModal from '../../components/common/AquaAdviceModal';
import DashboardHeader from '../../components/common/DashboardHeader';
import { queueOfflineIncident } from '../../utils/offlineQueue';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix Leaflet icon issue
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

// Sub-component to re-center map when coordinates change
function RecenterMap({ lat, lng }) {
    const map = useMap();
    useEffect(() => {
        if (lat && lng) {
            map.flyTo([lat, lng], 15, { animate: true });
        }
    }, [lat, lng, map]);
    return null;
}

// Sub-component for manual map clicks
function LocationMarker({ position, setPosition }) {
    useMapEvents({
        click(e) {
            setPosition(e.latlng);
        },
    });

    return position.lat && position.lng ? (
        <Marker position={[position.lat, position.lng]} />
    ) : null;
}

export default function ReportIncident() {
    const [user, setUser] = useState(() => getCurrentUser());
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const toggleSidebar = () => setSidebarOpen(!sidebarOpen);
    const [submitted, setSubmitted] = useState(false);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const navigate = useNavigate();
    const { language } = usePreferences();
    const { t } = useTranslation(language);

    const [formData, setFormData] = useState({
        type: 'Pipe Leakage',
        location: '',
        description: '',
        severity: 'Medium',
        contact_number: '',
        latitude: 8.1578, // Default to Malaybalay City coordinates
        longitude: 125.1278
    });

    const [detecting, setDetecting] = useState(false);
    const [image, setImage] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const [scanning, setScanning] = useState(false);
    const [trustScore, setTrustScore] = useState(0);
    const [detectionTags, setDetectionTags] = useState([]);
    const [aiVerdict, setAiVerdict] = useState(null);
    const [feedback, setFeedback] = useState(null);
    const [existingIncidents, setExistingIncidents] = useState([]);
    const [duplicateWarning, setDuplicateWarning] = useState(null);
    const [aiClassifying, setAiClassifying] = useState(false);
    const [shareLiveLocation, setShareLiveLocation] = useState(false);
    const [watchId, setWatchId] = useState(null);
    const [isAdviceModalOpen, setIsAdviceModalOpen] = useState(false);
    const [aquaAdviceData, setAquaAdviceData] = useState({ category: '', advice: '', severity: '' });
    const geminiAnalysisRef = React.useRef(null);

    useEffect(() => {
        if (feedback) {
            const timer = setTimeout(() => setFeedback(null), 4000);
            return () => clearTimeout(timer);
        }
    }, [feedback]);

    useEffect(() => {
        if (!isAuthenticated()) {
            navigate('/login');
            return;
        }
        const currentUser = getCurrentUser();
        setUser(currentUser);
        fetchExistingIncidents();
    }, [navigate]);

    useEffect(() => {
        if (shareLiveLocation && "geolocation" in navigator) {
            const id = navigator.geolocation.watchPosition(
                async (position) => {
                    const { latitude, longitude } = position.coords;
                    setFormData(prev => ({
                        ...prev,
                        latitude,
                        longitude,
                        location: prev.location || `Live: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
                    }));
                },
                (error) => console.error("Live track error:", error),
                { enableHighAccuracy: true }
            );
            setWatchId(id);
        } else {
            if (watchId) navigator.geolocation.clearWatch(watchId);
            setWatchId(null);
        }
        return () => {
            if (watchId) navigator.geolocation.clearWatch(watchId);
        };
    }, [shareLiveLocation]);

    const fetchExistingIncidents = async () => {
        try {
            const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
            const { data } = await supabase
                .from('incidents')
                .select('*')
                .neq('status', 'Resolved')
                .gte('created_at', twentyFourHoursAgo);
            if (data) setExistingIncidents(data);
        } catch (err) {}
    };

    const trackLocation = () => {
        setDetecting(true);
        if ("geolocation" in navigator) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    setFormData({
                        ...formData,
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude,
                        location: `GPS: ${position.coords.latitude.toFixed(4)}, ${position.coords.longitude.toFixed(4)}`
                    });
                    setDetecting(false);
                    setFeedback({ type: 'success', message: "Location detected!" });
                },
                (error) => {
                    setFeedback({ type: 'error', message: "GPS Error. Please select manually." });
                    setDetecting(false);
                }
            );
        }
    };

    const handleMapSelect = (latlng) => {
        setFormData(prev => ({
            ...prev,
            latitude: latlng.lat,
            longitude: latlng.lng,
            location: `Pinned: ${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}`
        }));
    };

    const handleDescriptionChange = (e) => {
        const text = e.target.value;
        setFormData({ ...formData, description: text });
    };

    const performRealAiScan = async (imageElement) => {
        try {
            setScanning(true);
            setTrustScore(0);
            const scoreInterval = setInterval(() => {
                setTrustScore(prev => prev < 88 ? prev + Math.floor(Math.random() * 12) : prev);
            }, 300);

            const canvas = document.createElement('canvas');
            canvas.width = imageElement.naturalWidth || imageElement.width;
            canvas.height = imageElement.naturalHeight || imageElement.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(imageElement, 0, 0);
            const base64Data = canvas.toDataURL('image/jpeg', 0.85).split(',')[1];

            const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
            const geminiResponse = await fetch(
                `https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{
                            parts: [
                                { text: `Analyze water infrastructure issue. Return JSON: { isWaterRelated, confidence, category, severity, tags, summary, description, recommendation }` },
                                { inline_data: { mime_type: 'image/jpeg', data: base64Data } }
                            ]
                        }]
                    })
                }
            );

            clearInterval(scoreInterval);
            const geminiData = await geminiResponse.json();
            const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
            const cleaned = rawText.trim().replace(/^```json\s*/i, '').replace(/```\s*$/i, '');
            const parsed = JSON.parse(cleaned);

            geminiAnalysisRef.current = parsed;
            setTrustScore(Math.min(99, Math.max(60, Math.round(parsed.confidence ?? 78))));
            setDetectionTags(parsed.tags?.slice(0, 3) ?? [parsed.category]);
            setAiVerdict({ status: 'verified' });
            setScanning(false);
            return parsed.isWaterRelated ?? true;
        } catch (err) {
            setScanning(false);
            return true;
        }
    };

    const processImage = async (file) => {
        if (!file) return;
        setImage(file);
        const reader = new FileReader();
        reader.onloadend = async () => {
            setImagePreview(reader.result);
            const img = new Image();
            img.src = reader.result;
            img.onload = async () => {
                await performRealAiScan(img);
                const cached = geminiAnalysisRef.current;
                setFormData(prev => ({
                    ...prev,
                    type: cached?.category || prev.type,
                    severity: cached?.severity || 'High',
                    description: prev.description || cached?.description || ''
                }));
            };
        };
        reader.readAsDataURL(file);
    };

    const handleImageChange = (e) => processImage(e.target.files[0]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!user) {
            setFeedback({ type: 'error', message: 'You must be logged in to submit a report.' });
            return;
        }

        if (!formData.location || !formData.contact_number) {
            setFeedback({ type: 'error', message: 'Please fill in all required fields.' });
            return;
        }

        setLoading(true);
        try {
            let uploadedImageUrl = null;
            if (image) {
                const fileName = `${user.id}/${Date.now()}.jpg`;
                const { error: uploadError } = await supabase.storage.from('incidents').upload(fileName, image);
                if (!uploadError) {
                    const { data: urlData } = supabase.storage.from('incidents').getPublicUrl(fileName);
                    uploadedImageUrl = urlData.publicUrl;
                }
            }

            const { error } = await supabase.from('incidents').insert([{
                type: formData.type,
                location: formData.location,
                description: formData.description,
                severity: formData.severity,
                user_id: user.id,
                user_name: user.name,
                contact_number: formData.contact_number,
                latitude: formData.latitude,
                longitude: formData.longitude,
                evidence_url: uploadedImageUrl
            }]);

            if (error) throw error;

            setSubmitted(true);
            setFeedback({ type: 'success', message: 'Report submitted successfully!' });
            setTimeout(() => navigate('/dashboard'), 3000);
        } catch (error) {
            console.error('Submission Error:', error);
            setFeedback({ type: 'error', message: `Submission failed: ${error.message || 'Please try again.'}` });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="dashboard-layout">
            <Sidebar isOpen={sidebarOpen} toggleSidebar={toggleSidebar} />

            <main className="dashboard-main">
                {user && (
                    <DashboardHeader
                        user={user}
                        onUpdateUser={setUser}
                        searchQuery={searchQuery}
                        setSearchQuery={setSearchQuery}
                        title={t('report_incident')}
                        subtitle={t('keep_services_running')}
                        icon={<AlertTriangle size={28} />}
                        iconBgColor="bg-gradient-to-br from-blue-600 to-indigo-600"
                    />
                )}

                {feedback && (
                    <div className={`fixed top-24 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-xl font-bold text-sm shadow-2xl flex items-center gap-3 animate-slide-up ${feedback.type === 'error' ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'}`}>
                        {feedback.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle size={18} />}
                        {feedback.message}
                        <button onClick={() => setFeedback(null)} className="ml-2 hover:bg-white/20 p-1.5 rounded-full transition-colors"><X size={14} /></button>
                    </div>
                )}

                <div className="flex flex-col xl:flex-row gap-8 items-start w-full">
                    <div className="flex-1 max-w-5xl w-full">
                    {submitted ? (
                        <div className="floating-card p-16 text-center animate-slide-up">
                            <div className="w-24 h-24 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-8 text-emerald-500 shadow-inner">
                                <CheckCircle size={56} />
                            </div>
                            <h3 className="text-3xl font-black text-slate-800 mb-3 tracking-tight">Report Received!</h3>
                            <p className="text-slate-500 mb-10 max-w-sm mx-auto font-medium">Aqua is now routing this to the maintenance team.</p>
                        </div>
                    ) : (
                        <div className="floating-card p-10 overflow-hidden relative">
                            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl -mr-32 -mt-32"></div>

                            <form onSubmit={handleSubmit} className="space-y-10 relative z-10">
                                <div className="grid md:grid-cols-2 gap-10">
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t('incident_category')}</label>
                                        <div className="relative">
                                            <select
                                                className="w-full h-16 pl-6 pr-12 rounded-2xl bg-slate-50 border border-slate-100 focus:bg-white focus:border-blue-500 outline-none transition-all font-bold text-slate-700 appearance-none cursor-pointer"
                                                value={formData.type}
                                                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                                            >
                                                <option value="Pipe Leakage">{t('pipe_leakage')}</option>
                                                <option value="No Water Supply">{t('no_water_supply')}</option>
                                                <option value="Low Water Pressure">{t('low_pressure')}</option>
                                                <option value="Contaminated Water">{t('contaminated_water')}</option>
                                                <option value="Broken Water Meter">{t('broken_meter')}</option>
                                                <option value="Other / Maintenance">{t('other_maintenance')}</option>
                                            </select>
                                            <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={20} />
                                        </div>
                                    </div>
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t('contact_number')}</label>
                                        <input
                                            type="tel"
                                            required
                                            placeholder={t('contact_placeholder')}
                                            className="w-full h-16 px-6 rounded-2xl bg-slate-50 border border-slate-100 focus:bg-white focus:border-blue-500 outline-none transition-all font-bold text-slate-700"
                                            value={formData.contact_number}
                                            onChange={(e) => setFormData({ ...formData, contact_number: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="grid md:grid-cols-2 gap-10">
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t('location_identity')}</label>
                                        <div className="w-full h-[250px] rounded-2xl border border-slate-200 shadow-inner relative group mb-4" style={{ zIndex: 1 }}>
                                            <MapContainer center={[formData.latitude, formData.longitude]} zoom={13} style={{ height: '100%', width: '100%', borderRadius: '1rem' }} scrollWheelZoom={false}>
                                                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                                                <RecenterMap lat={formData.latitude} lng={formData.longitude} />
                                                <LocationMarker position={{ lat: formData.latitude, lng: formData.longitude }} setPosition={handleMapSelect} />
                                            </MapContainer>
                                        </div>
                                        <div className="relative">
                                            <input type="text" required placeholder={t('area_placeholder')} className="w-full h-16 pl-6 pr-16 rounded-2xl bg-slate-50 border border-slate-100 focus:bg-white focus:border-blue-500 outline-none transition-all font-bold text-slate-700" value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} />
                                            <button type="button" onClick={trackLocation} className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-xl bg-blue-600 text-white shadow-lg hover:scale-110 transition-all">
                                                {detecting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <Droplet size={18} />}
                                            </button>
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Smart AI Insights</label>
                                        <div className="p-8 rounded-[32px] bg-blue-600 text-white shadow-2xl shadow-blue-500/20 relative overflow-hidden h-[250px] flex flex-col justify-center group">
                                            <div className="absolute top-0 right-0 p-6 opacity-20 group-hover:scale-110 transition-transform">
                                                <Bot size={80} />
                                            </div>
                                            <h4 className="text-sm font-black uppercase tracking-[0.3em] mb-4 flex items-center gap-2">
                                                <Sparkles size={18} /> {scanning ? 'Neural Scan Active...' : (geminiAnalysisRef.current ? 'Aqua Vision Verified' : 'Smart AI Insights')}
                                            </h4>
                                            <p className="text-xs font-bold leading-relaxed opacity-90">
                                                {scanning 
                                                    ? "Aqua's neural core is analyzing the pixels for water infrastructure anomalies..." 
                                                    : (geminiAnalysisRef.current 
                                                        ? geminiAnalysisRef.current.recommendation 
                                                        : "To speed up maintenance, please ensure your photo shows the exact location of the leak and includes a nearby landmark.")
                                                }
                                            </p>
                                            {geminiAnalysisRef.current && (
                                                <div className="mt-4 flex items-center gap-3">
                                                    <div className="px-3 py-1 bg-white/20 rounded-full text-[10px] font-black uppercase tracking-widest border border-white/30">
                                                        {geminiAnalysisRef.current.severity} Priority
                                                    </div>
                                                    <div className="px-3 py-1 bg-white/20 rounded-full text-[10px] font-black uppercase tracking-widest border border-white/30">
                                                        {trustScore}% Match
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Additional Details (Optional)</label>
                                    <textarea
                                        rows="3"
                                        placeholder="Tell Aqua more about what's happening..."
                                        className="w-full p-6 rounded-3xl bg-slate-50 border border-slate-100 focus:bg-white focus:border-blue-500 outline-none transition-all font-bold text-slate-700 resize-none"
                                        value={formData.description}
                                        onChange={handleDescriptionChange}
                                    ></textarea>
                                </div>

                                <div className="space-y-3">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t('evidence_photo')}</label>
                                    <div className="relative">
                                        <input type="file" accept="image/*" capture="environment" onChange={handleImageChange} className="hidden" id="evidence-upload" />
                                        <label htmlFor="evidence-upload" className={`w-full ${imagePreview ? 'h-auto min-h-[400px]' : 'h-[400px]'} p-2 rounded-3xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden ${imagePreview ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-slate-50 hover:bg-slate-100'}`}>
                                            {imagePreview ? (
                                                <div className="relative w-full h-full flex items-center justify-center">
                                                    <img src={imagePreview} alt="Preview" className="w-full h-auto rounded-2xl shadow-xl" />
                                                    {scanning && (
                                                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/40 backdrop-blur-[2px] z-10">
                                                            <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                                                            <p className="mt-4 text-white font-black uppercase tracking-widest text-[10px]">Analyzing...</p>
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="text-center p-10">
                                                    <div className="w-20 h-20 bg-blue-100 text-blue-600 rounded-3xl flex items-center justify-center mx-auto mb-6">
                                                        <Search size={32} />
                                                    </div>
                                                    <p className="font-black text-slate-800 uppercase tracking-widest text-xs">Tap to Capture Evidence</p>
                                                    <p className="text-[10px] text-slate-400 font-bold mt-2">AI Neural Core will analyze automatically</p>
                                                </div>
                                            )}
                                        </label>
                                    </div>
                                </div>

                                <button type="submit" disabled={loading} className="w-full h-20 bg-slate-900 text-white rounded-3xl font-black text-lg shadow-2xl shadow-slate-900/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-4">
                                    {loading ? <div className="w-6 h-6 border-4 border-white border-t-transparent rounded-full animate-spin"></div> : <><Send size={24} /> Submit Smart Report</>}
                                </button>
                            </form>
                        </div>
                    )}
                    </div>
                </div>
            </main>
        </div>
    );
}
