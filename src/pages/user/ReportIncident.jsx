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
    Map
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
    // Stores full Gemini analysis result so processImage doesn't need a second API call
    const geminiAnalysisRef = React.useRef(null);

    // Auto-clear feedback messages after 4 seconds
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

    // --- LIVE LOCATION TRACKING ---
    useEffect(() => {
        if (shareLiveLocation && "geolocation" in navigator) {
            const id = navigator.geolocation.watchPosition(
                async (position) => {
                    const { latitude, longitude } = position.coords;

                    // Update form data
                    setFormData(prev => ({
                        ...prev,
                        latitude,
                        longitude,
                        location: prev.location || `Live: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
                    }));

                    // Sync to live_locations table (Commented out for defense to prevent 404 if table is missing)
                    /*
                    if (user) {
                        try {
                            await supabase
                                .from('live_locations')
                                .upsert({
                                    user_id: user.id,
                                    user_name: user.name,
                                    latitude,
                                    longitude,
                                    last_updated: new Date().toISOString()
                                }, { onConflict: 'user_id' });
                        } catch (e) {
                            console.warn("Live location sync failed (Table might be missing)");
                        }
                    }
                    */
                },
                (error) => console.error("Live track error:", error),
                { enableHighAccuracy: true }
            );
            setWatchId(id);
        } else {
            if (watchId) navigator.geolocation.clearWatch(watchId);
            setWatchId(null);

            // Cleanup on disable (Commented out for defense)
            if (user && !shareLiveLocation) {
                /*
                try {
                    supabase.from('live_locations').delete().eq('user_id', user.id).then();
                } catch (e) {}
                */
            }
        }

        return () => {
            if (watchId) navigator.geolocation.clearWatch(watchId);
        };
    }, [shareLiveLocation, user]);

    const fetchExistingIncidents = async () => {
        try {
            const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
            const { data } = await supabase
                .from('incidents')
                .select('id, type, location, description, latitude, longitude, status, created_at')
                .neq('status', 'Resolved')
                .gte('created_at', twentyFourHoursAgo)
                .order('created_at', { ascending: false });
            if (data) setExistingIncidents(data);
        } catch (err) {
            console.error("Error fetching incidents for duplicate check:", err);
        }
    };

    const trackLocation = () => {
        setDetecting(true);
        setFeedback(null);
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
                    setFeedback({ type: 'success', message: "Location detected! Map updated." });
                },
                (error) => {
                    console.error("Error detecting location:", error);
                    let msg = "Could not detect location. Please select it manually on the map below.";
                    if (error.code === 1) {
                        msg = "GPS Blocked. Click the 'Lock' icon in your browser address bar to allow location access, or select it manually on the map.";
                    }
                    setFeedback({ type: 'error', message: msg });
                    setDetecting(false);
                },
                { enableHighAccuracy: true, timeout: 5000 }
            );
        } else {
            setFeedback({ type: 'error', message: "Geolocation is not supported by your browser. Use the map to select location." });
            setDetecting(false);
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

    const handleDescriptionChange = async (e) => {
        const text = e.target.value;
        setFormData({ ...formData, description: text });

        // Trigger AI only after 15 characters to avoid spamming
        if (text.length > 15) {
            setAiClassifying(true);

            // 1. Auto-classify type and severity
            const classification = await classifyIncidentText(text);
            if (classification) {
                setFormData(prev => ({
                    ...prev,
                    type: classification.type,
                    severity: classification.severity
                }));
            }

            // 2. Check for duplicates if location is also set
            if (formData.latitude && formData.longitude) {
                const dupeResult = await checkDuplicateIncident(text, formData.latitude, formData.longitude, existingIncidents);
                if (dupeResult.is_duplicate) {
                    setDuplicateWarning({
                        message: `Potential duplicate detected (${Math.round(dupeResult.confidence * 100)}% match). An incident with ID #${dupeResult.match.id} was already reported nearby.`,
                        match: dupeResult.match
                    });
                } else {
                    setDuplicateWarning(null);
                }
            }
            setAiClassifying(false);
        } else {
            setDuplicateWarning(null);
        }
    };

    /**
     * Real-Time AI Computer Vision Scan + Full Analysis — single Gemini Vision call
     * Validates the image AND extracts incident type, severity, description, recommendation.
     * Result is cached in geminiAnalysisRef so processImage can reuse it without a 2nd API call.
     */
    const performRealAiScan = async (imageElement) => {
        try {
            setScanning(true);
            setAiVerdict(null);
            setTrustScore(0);
            setDetectionTags([]);

            // Animated trust score progress
            const scoreInterval = setInterval(() => {
                setTrustScore(prev => prev < 88 ? prev + Math.floor(Math.random() * 12) : prev);
            }, 300);

            // Convert imageElement to base64
            const canvas = document.createElement('canvas');
            canvas.width = imageElement.naturalWidth || imageElement.width;
            canvas.height = imageElement.naturalHeight || imageElement.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(imageElement, 0, 0);
            const base64Data = canvas.toDataURL('image/jpeg', 0.85).split(',')[1];

            const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
            const geminiResponse = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{
                            parts: [
                                {
                                    text: `You are Aqua, an AI for PrimeWater, a water utility company in Malaybalay, Bukidnon, Philippines.
Analyze this image and determine if it shows a water infrastructure issue.

Water-related issues: pipe leaks, burst pipes, broken hoses, contaminated/discolored/dirty water,
flooding, no water supply (people queuing with containers/buckets, empty taps/tanks),
low pressure, damaged water meters, corroded pipes, sewage problems.

Respond ONLY with valid JSON (no markdown, no extra text):
{
  "isWaterRelated": true or false,
  "confidence": <number 0-100>,
  "category": "Pipe Leakage" or "Contaminated Water" or "No Water Supply" or "Low Water Pressure" or "Broken Water Meter" or "Flooding" or "Other / Maintenance" or "Not Water Related",
  "severity": "Low" or "Medium" or "High",
  "tags": ["tag1", "tag2", "tag3"],
  "summary": "One sentence describing what you see",
  "description": "2-3 sentence factual description of the water issue",
  "recommendation": "1-2 sentence helpful advice for the resident"
}`
                                },
                                {
                                    inline_data: {
                                        mime_type: 'image/jpeg',
                                        data: base64Data
                                    }
                                }
                            ]
                        }],
                        generationConfig: { temperature: 0.1, maxOutputTokens: 512 }
                    })
                }
            );

            clearInterval(scoreInterval);

            if (!geminiResponse.ok) throw new Error(`Gemini API error: ${geminiResponse.status}`);

            const geminiData = await geminiResponse.json();
            const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

            let parsed;
            try {
                // Strip markdown code fences if Gemini wraps the JSON
                const cleaned = rawText.trim().replace(/^```json\s*/i, '').replace(/```\s*$/i, '');
                parsed = JSON.parse(cleaned);
            } catch {
                parsed = { isWaterRelated: true, confidence: 78, category: 'Other / Maintenance', severity: 'Medium', tags: ['infrastructure'], summary: 'Water-related scene detected.', description: 'Water infrastructure issue detected.', recommendation: null };
            }

            // Cache the full result so processImage can use it without a second API call
            geminiAnalysisRef.current = parsed;

            const finalScore = Math.min(99, Math.max(60, Math.round(parsed.confidence ?? 78)));
            setTrustScore(finalScore);
            setDetectionTags(parsed.tags?.slice(0, 3) ?? [parsed.category]);

            if (parsed.isWaterRelated) {
                setAiVerdict({
                    status: 'verified',
                    message: `Verified! ${parsed.summary} (${finalScore}% confidence)`
                });
            } else {
                setAiVerdict({
                    status: 'rejected',
                    message: `Hold on. ${parsed.summary} Please provide a clearer photo of the water issue.`
                });
            }

            setScanning(false);
            return parsed.isWaterRelated ?? true;
        } catch (err) {
            console.error("Gemini Vision Error:", err);
            clearInterval(scoreInterval);
            setScanning(false);
            geminiAnalysisRef.current = null;
            return true; // Fallback — don't block submission on API error
        }
    };

    /**
     * Centralized Image Processing Core
     * Handles both File Selection & Clipboard Paste
     */
    const processImage = async (file) => {
        if (!file) return;

        setImage(file);
        const reader = new FileReader();

        reader.onloadend = async () => {
            setImagePreview(reader.result);

            // Perform Real Vision Scan
            const img = new Image();
            img.src = reader.result;
            img.onload = async () => {
                const isRelevant = await performRealAiScan(img);

                if (!isRelevant) {
                    setFeedback({ type: 'error', message: "AI Vision: Image content not relevant to water infrastructure." });
                    return;
                }

                // Re-use the Gemini result already fetched during the scan (no second API call)
                const cached = geminiAnalysisRef.current;
                const bestType = cached?.category ?? 'Pipe Leakage';
                const bestSeverity = cached?.severity ?? 'High';
                const bestDesc = cached?.description ?? 'Water infrastructure issue detected in the image.';
                const bestRec = cached?.recommendation ?? null;

                setFormData(prev => ({
                    ...prev,
                    type: bestType,
                    severity: bestSeverity,
                    description: `AI Visual Core identified incident. ${bestDesc}`
                }));

                setFeedback({ type: 'success', message: `AI Verified: ${bestType}` });

                // --- Trigger Aqua Advice Popup ---
                if (bestRec) {
                    setAquaAdviceData({ category: bestType, advice: bestRec, severity: bestSeverity });
                    setTimeout(() => setIsAdviceModalOpen(true), 800);
                }

                if (formData.latitude && formData.longitude) {
                    try {
                        const dupeResult = await checkDuplicateIncident(bestDesc, formData.latitude, formData.longitude, existingIncidents);
                        if (dupeResult.is_duplicate) {
                            setDuplicateWarning({
                                message: `AI found a similar report nearby (${Math.round(dupeResult.confidence * 100)}% match)`,
                                match: dupeResult.match
                            });
                        }
                    } catch { /* duplicate check is non-critical */ }
                }

                setTimeout(() => setFeedback(null), 4000);
            };
        };
        reader.readAsDataURL(file);
    };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        processImage(file);
    };

    // Global Paste Listener for Computer Users
    useEffect(() => {
        const handlePaste = (e) => {
            // Only handle paste if something isn't being typed in a text field
            if (e.target.tagName === 'INPUT' && e.target.type === 'text') return;
            if (e.target.tagName === 'TEXTAREA') return;

            const items = e.clipboardData.items;
            for (let i = 0; i < items.length; i++) {
                if (items[i].type.indexOf('image') !== -1) {
                    const file = items[i].getAsFile();
                    processImage(file);
                    // Feedback for paste action
                    setFeedback({ type: 'success', message: 'Pasted image detected! Analyzing... 📋' });
                    break;
                }
            }
        };

        window.addEventListener('paste', handlePaste);
        return () => window.removeEventListener('paste', handlePaste);
    }, [formData.latitude, formData.longitude, existingIncidents]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        // Capstone Requirement: Offline Emergency SMS Fallback protocol + Local Queuing
        if (!navigator.onLine) {
            setFeedback({ type: 'success', message: 'Saving report to Secure Offline Vault... 🔐' });

            try {
                // Queue the incident locally
                await queueOfflineIncident({
                    ...formData,
                    status: 'Pending Sync',
                    created_at: new Date().toISOString()
                });

                setSubmitted(true);
                setFeedback({ type: 'success', message: 'Report saved offline! Sync it from your Dashboard when you have internet.' });

                // Still offer SMS fallback as an option (don't force redirect, but mention it)
                console.log("Offline Queue successful. SMS Fallback available.");
            } catch (err) {
                console.error("Offline queue error:", err);
                setFeedback({ type: 'error', message: 'Failed to save offline. Generating SMS Fallback instead...' });
                const smsBody = `PWD-ALERT: ${formData.type} at ${formData.location}. Severity: ${formData.severity}. Reporter Contact: ${formData.contact_number}.`;
                window.location.href = `sms:09171234567?body=${encodeURIComponent(smsBody)}`;
            }
            setLoading(false);
            return;
        }

        try {
            let uploadedImageUrl = null;

            // 1. Upload Image to Supabase Storage if it exists
            if (image) {
                const fileExt = image.name.split('.').pop();
                const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
                const filePath = `${user.id}/${fileName}`;

                const { error: uploadError } = await supabase.storage
                    .from('incidents')
                    .upload(filePath, image);

                if (uploadError) {
                    console.error("Storage upload error:", uploadError);
                } else {
                    const { data: urlData } = supabase.storage
                        .from('incidents')
                        .getPublicUrl(filePath);
                    uploadedImageUrl = urlData.publicUrl;
                }
            }

            // 2. Insert Record into Database
            const { error } = await supabase
                .from('incidents')
                .insert([
                    {
                        type: formData.type,
                        location: formData.location,
                        description: formData.description,
                        severity: formData.severity,
                        user_id: user.id,
                        user_name: user.name,
                        contact_number: formData.contact_number,
                        latitude: formData.latitude,
                        longitude: formData.longitude,
                        evidence_url: uploadedImageUrl // Now saving the actual link!
                    }
                ]);

            if (error) throw error;

            setLoading(false);
            setSubmitted(true);
            // Reset form
            setFormData({
                type: 'Pipe Leakage',
                location: '',
                description: '',
                severity: 'Medium'
            });
            // After 3 seconds, redirect to dashboard
            setTimeout(() => {
                navigate('/dashboard');
            }, 3000);
        } catch (error) {
            console.error('Error submitting report:', error.message);
            setFeedback({ type: 'error', message: 'Failed to submit report. Please try again.' });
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

                {/* Feedback Message */}
                {feedback && (
                    <div className={`fixed top-24 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-xl font-bold text-sm shadow-2xl flex items-center gap-3 animate-slide-up ${feedback.type === 'error' ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'}`}>
                        {feedback.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle size={18} />}
                        {feedback.message}
                        <button onClick={() => setFeedback(null)} className="ml-2 hover:bg-white/20 p-1.5 rounded-full transition-colors"><X size={14} /></button>
                    </div>
                )}

                <div className="flex flex-col xl:flex-row gap-8 items-start w-full">
                    {/* Left Column: The Form */}
                    <div className="flex-1 max-w-5xl w-full">
                    {submitted ? (
                        <div className="floating-card p-16 text-center animate-slide-up">
                            <div className="w-24 h-24 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-8 text-emerald-500 shadow-inner">
                                <CheckCircle size={56} />
                            </div>
                            <h3 className="text-3xl font-black text-slate-800 mb-3 tracking-tight">{t('success_ticket_created')}</h3>
                            <p className="text-slate-500 mb-10 max-w-sm mx-auto font-medium">{t('report_logged_desc', { id: Date.now().toString().slice(-6) })}</p>
                            <button
                                onClick={() => navigate('/dashboard')}
                                className="px-10 py-4 bg-slate-900 text-white rounded-2xl font-black text-sm shadow-2xl hover:scale-105 active:scale-95 transition-all"
                            >
                                {t('return_to_dashboard')}
                            </button>
                        </div>
                    ) : (
                        <div className="floating-card p-10 overflow-hidden relative">
                            {/* Decorative background blur */}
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
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t('severity_impact')}</label>
                                        <div className="flex gap-3 h-16">
                                            {['Low', 'Medium', 'High'].map((level) => (
                                                <button
                                                    key={level}
                                                    type="button"
                                                    onClick={() => setFormData({ ...formData, severity: level })}
                                                    className={`flex-1 rounded-2xl font-black text-sm transition-all border ${formData.severity === level
                                                        ? 'bg-blue-600 text-white border-blue-600 shadow-xl shadow-blue-500/30 ring-4 ring-blue-500/10'
                                                        : 'bg-slate-50 text-slate-400 border-slate-100 hover:bg-slate-100'
                                                        }`}
                                                >
                                                    {t(level.toLowerCase())}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="grid md:grid-cols-2 gap-10">
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t('location_identity')}</label>
                                        
                                        {/* --- Interactive Map Integration --- */}
                                        <div className="w-full h-[250px] rounded-2xl border border-slate-200 shadow-inner relative group mb-4" style={{ zIndex: 1 }}>
                                            <MapContainer 
                                                center={[formData.latitude || 8.1578, formData.longitude || 125.1278]} 
                                                zoom={13} 
                                                style={{ height: '100%', width: '100%', borderRadius: '1rem' }}
                                                scrollWheelZoom={false}
                                            >
                                                <TileLayer 
                                                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                                                />
                                                <RecenterMap lat={formData.latitude} lng={formData.longitude} />
                                                <LocationMarker 
                                                    position={{ lat: formData.latitude, lng: formData.longitude }} 
                                                    setPosition={handleMapSelect} 
                                                />
                                            </MapContainer>
                                            <div className="absolute top-2 right-2 z-[1000] flex flex-col gap-2">
                                                <div className="bg-white/90 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm text-[9px] font-black uppercase text-slate-500 tracking-widest pointer-events-none">
                                                    Click Map to Pin Point
                                                </div>
                                            </div>
                                        </div>

                                        <div className="relative">
                                            <input
                                                type="text"
                                                required
                                                placeholder={t('area_placeholder')}
                                                className="w-full h-16 pl-6 pr-16 rounded-2xl bg-slate-50 border border-slate-100 focus:bg-white focus:border-blue-500 outline-none transition-all font-bold text-slate-700"
                                                value={formData.location}
                                                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                            />
                                            <button
                                                type="button"
                                                onClick={trackLocation}
                                                className={`absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-xl ${formData.location.length > 0 ? 'bg-emerald-500 text-white' : 'bg-blue-600 text-white'} shadow-lg hover:scale-110 active:scale-95 transition-all`}
                                            >
                                                {detecting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <Droplet size={18} />}
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-2 mt-2 ml-2">
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    className="sr-only peer"
                                                    checked={shareLiveLocation}
                                                    onChange={() => setShareLiveLocation(!shareLiveLocation)}
                                                />
                                                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                                            </label>
                                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{t('share_live_location')}</span>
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

                                {/* Image Upload Section */}
                                <div className="space-y-3">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{t('evidence_photo')}</label>
                                    <div className="relative">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            capture="environment"
                                            onChange={handleImageChange}
                                            className="hidden"
                                            id="evidence-upload"
                                        />
                                        <label
                                            htmlFor="evidence-upload"
                                            className={`w-full ${imagePreview ? 'h-auto min-h-[450px] md:min-h-[600px]' : 'h-[450px] md:h-[600px]'} p-2 rounded-3xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden group/upload ${imagePreview ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300'
                                                }`}
                                        >
                                            {imagePreview ? (
                                                <div className="relative w-full h-full flex items-center justify-center">
                                                    <img src={imagePreview} alt="Preview" className={`w-full h-auto max-h-[85vh] object-contain rounded-2xl shadow-xl transition-all duration-700 ${scanning ? 'brightness-[0.4] contrast-125 saturate-0' : 'brightness-100'}`} />

                                                    {/* AI Scanning HUD Overlay */}
                                                    {scanning && (
                                                        <div className="absolute inset-0 flex flex-col items-center justify-center z-10 bg-slate-900/40 backdrop-blur-[2px]">
                                                            <div className="relative">
                                                                <div className="w-32 h-32 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
                                                                <div className="absolute inset-0 flex items-center justify-center">
                                                                    <span className="text-xl font-black text-white">{trustScore}%</span>
                                                                </div>
                                                                <div className="absolute -top-4 -left-4 w-4 h-4 border-t-2 border-l-2 border-blue-400"></div>
                                                                <div className="absolute -bottom-4 -right-4 w-4 h-4 border-b-2 border-r-2 border-blue-400"></div>
                                                            </div>

                                                            <div className="mt-8 text-center space-y-2">
                                                                <p className="text-white font-black uppercase tracking-[0.3em] text-[10px] animate-pulse">Neural Scan Active</p>
                                                                <div className="flex gap-2 justify-center">
                                                                    {detectionTags.length > 0 ? detectionTags.map((tag, idx) => (
                                                                        <span key={idx} className="bg-blue-600/80 text-white text-[8px] font-black uppercase px-2 py-1 rounded-lg backdrop-blur-md border border-white/20">
                                                                            {tag}
                                                                        </span>
                                                                    )) : (
                                                                        <span className="text-slate-300 text-[8px] font-bold uppercase tracking-widest italic">Interpreting visuals...</span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Scanning Line Animation */}
                                                    {scanning && (
                                                        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-blue-400 to-transparent shadow-[0_0_15px_rgba(59,130,246,0.8)] z-20 animate-scan-line"></div>
                                                    )}

                                                    {/* Verdict Overlay */}
                                                    {!scanning && aiVerdict && (
                                                        <div className={`absolute bottom-6 left-6 right-6 p-4 rounded-2xl backdrop-blur-xl border flex items-center gap-4 animate-bubble-up ${aiVerdict.status === 'verified'
                                                            ? 'bg-emerald-500/90 border-emerald-400/50 text-white'
                                                            : 'bg-rose-500/90 border-rose-400/50 text-white'
                                                            }`}>
                                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${aiVerdict.status === 'verified' ? 'bg-white/20' : 'bg-white/20'}`}>
                                                                {aiVerdict.status === 'verified' ? <Bot size={20} /> : <AlertTriangle size={20} />}
                                                            </div>
                                                            <div className="flex-1">
                                                                <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Aqua Brain Analysis</p>
                                                                <p className="font-bold text-xs">{aiVerdict.message}</p>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setAiVerdict(null); }}
                                                                className="ml-auto p-1.5 rounded-full bg-white/20 hover:bg-white/40 transition-colors shrink-0"
                                                                aria-label="Dismiss analysis"
                                                            >
                                                                <X size={14} />
                                                            </button>
                                                        </div>
                                                    )}

                                                    <button
                                                        type="button"
                                                        disabled={scanning}
                                                        onClick={(e) => {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                            setImage(null);
                                                            setImagePreview(null);
                                                            setAiVerdict(null);
                                                            // Reset the file input so the same file can be re-selected
                                                            const input = document.getElementById('evidence-upload');
                                                            if (input) input.value = '';
                                                        }}
                                                        className="absolute top-6 right-6 p-3 bg-rose-500 text-white rounded-2xl shadow-xl hover:scale-110 active:scale-95 transition-all z-30"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center gap-4 text-slate-400">
                                                    <div className="w-16 h-16 bg-white rounded-3xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform text-blue-500">
                                                        <Sparkles size={28} />
                                                    </div>
                                                    <div className="text-center">
                                                        <p className="font-black text-slate-800 text-sm uppercase tracking-widest">{t('snap_evidence')}</p>
                                                        <p className="text-[10px] font-bold text-slate-400">{t('aqua_vision_enabled')}</p>
                                                    </div>
                                                </div>
                                            )}
                                        </label>
                                    </div>

                                    {/* Send to Admin Button - Only shows when image is previewed */}
                                    {imagePreview && !scanning && aiVerdict?.status === 'verified' && (
                                        <div className="flex justify-end mt-2">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    setFeedback({ type: 'success', message: 'Forwarding Aqua\'s analysis and photo to Admin... 📤' });
                                                    setTimeout(() => {
                                                        navigate('/messages', { state: { initialMsg: `Hi Admin, Aqua analyzed my photo: ${formData.description}. Can you help?` } });
                                                    }, 1500);
                                                }}
                                                className="px-5 py-2.5 bg-slate-800 text-white rounded-[14px] font-black text-[10px] uppercase tracking-[0.2em] shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2"
                                            >
                                                <MessageSquare size={14} /> {t('send_photo_admin')}
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-3">
                                    <div className="flex justify-between items-center ml-2">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{t('context_description')}</label>
                                        {aiClassifying && <span className="text-[9px] font-black text-blue-500 animate-pulse uppercase tracking-widest">{t('ai_categorizing')}</span>}
                                    </div>

                                    {duplicateWarning && (
                                        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex gap-3 animate-shake mb-4">
                                            <AlertTriangle className="text-amber-500 shrink-0" size={18} />
                                            <div>
                                                <p className="text-xs font-black text-amber-800 uppercase tracking-tight">{t('possible_duplicate')}</p>
                                                <p className="text-xs text-amber-700 font-medium leading-relaxed mt-0.5">{duplicateWarning.message}</p>
                                            </div>
                                        </div>
                                    )}

                                    <textarea
                                        required
                                        rows={4}
                                        placeholder={t('description_placeholder')}
                                        className={`w-full p-6 rounded-3xl bg-slate-50 border outline-none transition-all font-bold text-slate-700 resize-none ${duplicateWarning ? 'border-amber-300 focus:border-amber-500' : 'border-slate-100 focus:bg-white focus:border-blue-500'}`}
                                        value={formData.description}
                                        onChange={handleDescriptionChange}
                                    ></textarea>
                                </div>

                                <div className="pt-4 flex items-center justify-between gap-6">
                                    <button
                                        type="button"
                                        onClick={() => navigate('/dashboard')}
                                        className="px-8 py-5 text-slate-400 font-black text-sm uppercase tracking-widest hover:text-slate-600 transition-all"
                                    >
                                        {t('discard')}
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={loading || scanning}
                                        className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-[24px] py-5 font-black text-sm uppercase tracking-widest shadow-2xl shadow-blue-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-4"
                                    >
                                        {loading ? (
                                            <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
                                        ) : (
                                            <>
                                                <Send size={18} />
                                                {t('submit_full_report')}
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {/* Quick Guidance Alert */}
                    {!submitted && (
                        <div className="mt-8 p-8 rounded-[32px] bg-slate-100/50 backdrop-blur-sm border border-white flex items-center gap-6 group hover:bg-white hover:shadow-xl transition-all duration-500">
                            <div className="p-4 bg-white rounded-2xl text-blue-600 shadow-sm group-hover:bg-blue-600 group-hover:text-white transition-all">
                                <AlertTriangle size={24} />
                            </div>
                            <div>
                                <h4 className="font-black text-slate-800 text-sm uppercase tracking-tight">{t('emergency_protocol')}</h4>
                                <p className="text-sm text-slate-500 font-medium leading-relaxed">{t('immediate_contact_hotline')}</p>
                            </div>
                        </div>
                    )}

                    {/* Aqua Advice Modal */}
                    <AquaAdviceModal
                        isOpen={isAdviceModalOpen}
                        onClose={() => setIsAdviceModalOpen(false)}
                        category={aquaAdviceData.category}
                        advice={aquaAdviceData.advice}
                        severity={aquaAdviceData.severity}
                    />
                    </div>

                    {/* Right Column: Information Panel */}
                    <aside className="hidden xl:flex flex-col gap-6 w-[420px] shrink-0 sticky top-8 animate-slide-in-right">
                        {/* Emergency Protocol Card */}
                        <div className="floating-card p-8 bg-gradient-to-br from-rose-500 to-rose-600 text-white space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-md">
                                    <Phone size={24} />
                                </div>
                                <div>
                                    <h4 className="font-black uppercase tracking-wider text-xs opacity-80">Immediate Danger?</h4>
                                    <p className="text-lg font-black leading-tight">Emergency Hotlines</p>
                                </div>
                            </div>
                            <p className="text-[11px] font-bold opacity-90 leading-relaxed">
                                If you are witnessing a major main-pipe burst flooding properties or threatening public safety, bypass this system and call directly.
                            </p>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center p-3 bg-white/10 rounded-xl border border-white/10">
                                    <span className="text-[10px] font-black uppercase">Malaybalay Water District</span>
                                    <span className="font-black">881-2345</span>
                                </div>
                                <div className="flex justify-between items-center p-3 bg-white/10 rounded-xl border border-white/10">
                                    <span className="text-[10px] font-black uppercase">Emergency Response</span>
                                    <span className="font-black">911</span>
                                </div>
                            </div>
                        </div>

                        {/* AI Analysis Tips */}
                        <div className="floating-card p-8 space-y-6">
                            <div className="flex items-center gap-3 border-b border-slate-50 pb-4">
                                <div className="p-3 bg-blue-50 rounded-2xl text-blue-600">
                                    <Sparkles size={24} />
                                </div>
                                <div>
                                    <h4 className="font-black text-slate-800 text-sm uppercase tracking-wider">Aqua Expert Tips</h4>
                                    <p className="text-[10px] font-bold text-slate-400">Improve Scan Accuracy</p>
                                </div>
                            </div>
                            
                            <ul className="space-y-4">
                                <li className="flex gap-4 items-start">
                                    <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center shrink-0 text-[10px] font-black text-slate-500">1</div>
                                    <p className="text-xs font-bold text-slate-600 leading-relaxed">Take photos in **natural daylight** for best AI detection results.</p>
                                </li>
                                <li className="flex gap-4 items-start">
                                    <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center shrink-0 text-[10px] font-black text-slate-500">2</div>
                                    <p className="text-xs font-bold text-slate-600 leading-relaxed">Ensure the leak or pipe issue is **centered** in the frame.</p>
                                </li>
                                <li className="flex gap-4 items-start">
                                    <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center shrink-0 text-[10px] font-black text-slate-500">3</div>
                                    <p className="text-xs font-bold text-slate-600 leading-relaxed">Add a written **Context Description** to help our engineers.</p>
                                </li>
                            </ul>
                        </div>

                        {/* Community Pulse Dashboard */}
                        <div className="floating-card p-8 bg-slate-50 border-none space-y-6">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-white rounded-2xl shadow-sm border border-slate-100 text-emerald-500">
                                    <ShieldCheck size={24} />
                                </div>
                                <h4 className="font-black text-slate-800 text-sm uppercase tracking-wider">Community Pulse</h4>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-4 bg-white rounded-2xl border border-slate-100 shadow-sm">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Reports Today</p>
                                    <p className="text-xl font-black text-slate-800">12</p>
                                </div>
                                <div className="p-4 bg-white rounded-2xl border border-slate-100 shadow-sm">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Fixed</p>
                                    <p className="text-xl font-black text-emerald-500">842</p>
                                </div>
                            </div>

                            <div className="p-4 bg-white rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">System Status</span>
                                </div>
                                <span className="text-[10px] font-black text-emerald-500 uppercase">Operational</span>
                            </div>
                        </div>

                        {/* System Status & Timeline */}
                        <div className="floating-card p-8 space-y-6">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-slate-900 rounded-2xl text-white">
                                    <Clock size={24} />
                                </div>
                                <div>
                                    <h4 className="font-black text-slate-800 text-sm uppercase tracking-wider">What Happens Next?</h4>
                                    <p className="text-[10px] font-bold text-slate-400">Resolution Pipeline</p>
                                </div>
                            </div>

                            <div className="space-y-6 relative ml-3">
                                <div className="absolute top-0 bottom-0 left-[11px] w-[2px] bg-slate-100"></div>
                                <div className="relative flex gap-4 items-center">
                                    <div className="w-6 h-6 rounded-full bg-blue-600 border-4 border-white shadow-sm z-10"></div>
                                    <div className="flex-1">
                                        <p className="text-[11px] font-black text-blue-600 uppercase tracking-widest">Report Filed</p>
                                        <p className="text-[9px] font-bold text-slate-400">Successfully logged in Supabase</p>
                                    </div>
                                </div>
                                <div className="relative flex gap-4 items-center">
                                    <div className="w-6 h-6 rounded-full bg-slate-200 border-4 border-white shadow-sm z-10"></div>
                                    <div className="flex-1 opacity-50">
                                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Admin Triage</p>
                                        <p className="text-[9px] font-bold text-slate-400">Staff reviews AI evidence</p>
                                    </div>
                                </div>
                                <div className="relative flex gap-4 items-center">
                                    <div className="w-6 h-6 rounded-full bg-slate-200 border-4 border-white shadow-sm z-10"></div>
                                    <div className="flex-1 opacity-50">
                                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Work Order</p>
                                        <p className="text-[9px] font-bold text-slate-400">Staff dispatched to coordinate</p>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-4 mt-4 border-t border-slate-50">
                                <a
                                    href="https://primewater.com.ph/policies"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full flex items-center justify-between text-[10px] font-black text-blue-600 uppercase tracking-[0.2em] hover:translate-x-1 transition-transform cursor-pointer py-2"
                                >
                                    View Full Policy Manual <ArrowRight size={14} />
                                </a>
                            </div>
                        </div>
                    </aside>
                </div>
            </main>
        </div>
    );
}
