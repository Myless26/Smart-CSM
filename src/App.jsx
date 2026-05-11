import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, Navigate } from 'react-router-dom';
import { supabase } from './utils/supabaseClient';
import { getCurrentUser } from './utils/auth';
import Home from './pages/Home';
import Login from './pages/Login';
import SignUp from './pages/SignUp';
import ForgotPassword from './pages/ForgotPassword';
import AuthCallback from './pages/AuthCallback';
import UserDashboard from './pages/user/UserDashboard';
import ReportIncident from './pages/user/ReportIncident';
import Analytics from './pages/user/Analytics';
import Inbox from './pages/user/Inbox';
import Settings from './pages/user/Settings';
import Support from './pages/user/Support';
import AdminDashboard from './pages/admin/AdminDashboard';
import IncidentCommandCenter from './pages/admin/MapDashboard';
import AdminAuditLog from './pages/admin/AdminAuditLog';
import AILearning from './pages/admin/AILearning';
import SystemConfig from './pages/admin/SystemConfig';
import AdminSettings from './pages/admin/AdminSettings';
import SystemPerformanceDashboard from './pages/admin/RealTimeAnalytics';
import AppHistory from './pages/user/History';
import PublicLog from './pages/user/PublicLog';
import InfoHub from './pages/user/InfoHub';
import AboutHistory from './pages/AboutHistory';
import CustomerService from './pages/CustomerService';
import BarangayDetail from './pages/admin/BarangayDetail';
import Chatbot from './components/Chatbot';
import RealTimeTracking from './pages/features/RealTimeTracking';
import SecurePlatform from './pages/features/SecurePlatform';
import ServiceActivityMap from './pages/user/ServiceMap';
import MultiStageServiceTracking from './pages/user/MultiStageServiceTracking';
import InstallPrompt from './components/InstallPrompt';
import GlobalTicker from './components/common/GlobalTicker';
import ProtectedRoute from './components/auth/ProtectedRoute';
import AdminRoute from './components/auth/AdminRoute';
import { NotificationProvider } from './context/NotificationContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { GoogleReCaptchaProvider } from 'react-google-recaptcha-v3';

// Auth State Handler Component
function AuthHandler({ setGlobalLoading, setAuthSettled }) {
  const navigate = useNavigate();

  useEffect(() => {
    // SECURITY: Auto-fix any active dev overrides
    if (localStorage.getItem('smart_csm_dev_admin_override')) {
      localStorage.clear();
      supabase.auth.signOut().then(() => {
        window.location.href = '/';
      });
      return;
    }

    // SAFETY TIMEOUT: Resilience for slow connections
    const safetyTimer = setTimeout(() => {
      setGlobalLoading(false);
      setAuthSettled(true);
    }, 12000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      try {
        const currentPath = window.location.pathname;
        const hasAuthParams = window.location.search.includes('code=') || window.location.hash.includes('access_token=');
        const isAuthPage = ['/login', '/signup', '/', '', '/auth/callback'].includes(currentPath) || hasAuthParams;
        
        console.log(`[AuthHandler] Event: ${event}`, session ? "Session Active" : "No Session");
        
        // Handle SIGNED_OUT first and return early
        if (event === 'SIGNED_OUT') {
          console.log("[AuthHandler] NUCLEAR LOGOUT: Redirecting to Home...");
          localStorage.clear();
          // Set a "lock" to prevent auto-login for 2 seconds
          sessionStorage.setItem('csm_logout_lock', 'true');
          setGlobalLoading(false);
          setAuthSettled(true);
          
          if (currentPath !== '/') {
            window.location.href = '/';
          }
          return;
        }

        // Check for logout lock
        if (sessionStorage.getItem('csm_logout_lock')) {
          console.log("[AuthHandler] Ignoring event due to logout lock.");
          if (!session) {
             // If we've confirmed there's no session, we can release the lock soon
             setTimeout(() => sessionStorage.removeItem('csm_logout_lock'), 2000);
          }
          setGlobalLoading(false);
          setAuthSettled(true);
          return;
        }

        setAuthSettled(true);

        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
          const user = session?.user;
          
          if (user) {
            console.log("[AuthHandler] User detected. Syncing...");
            if (isAuthPage) setGlobalLoading(true);
            clearTimeout(safetyTimer);

            // SPEED-PASS: Non-blocking profile sync with 3s timeout
            const syncPromise = (async () => {
              try {
                if (!user?.id) return null;
                let { data: profile, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
                
                if (!profile && !error) {
                  const isBoss = user.email === 'akazayasussy@gmail.com';
                  const { data: newProfile } = await supabase.from('profiles').insert([{
                    id: user.id,
                    full_name: user.user_metadata?.full_name || user.email.split('@')[0],
                    role: isBoss ? 'admin' : 'customer',
                    email: user.email
                  }]).select().maybeSingle();
                  profile = newProfile;
                }
                return profile;
              } catch (e) { return null; }
            })();

            const profile = await Promise.race([
              syncPromise,
              new Promise(resolve => setTimeout(() => resolve(null), 3000))
            ]);

            const userRole = profile?.role || (user.email === 'akazayasussy@gmail.com' ? 'admin' : 'customer');
            const sessionUser = {
              id: user.id,
              email: user.email,
              name: profile?.full_name || user.user_metadata?.full_name || user.email.split('@')[0],
              role: userRole,
              account_no: profile?.account_no || null
            };

            localStorage.setItem('smart_csm_current_user', JSON.stringify(sessionUser));
            console.log(`[AuthHandler] Local session updated. Role: ${userRole}`);

            if (isAuthPage) {
              const target = userRole === 'admin' ? '/admin' : '/dashboard';
              setGlobalLoading(false);
              navigate(target, { replace: true });
            } else {
              setGlobalLoading(false);
            }
          } else {
            setGlobalLoading(false);
            clearTimeout(safetyTimer);
          }
        }
      } catch (error) {
        console.error("[AuthHandler] Error:", error);
        setGlobalLoading(false);
      }
    });

    return () => {
      subscription.unsubscribe();
      clearTimeout(safetyTimer);
    };
  }, [setGlobalLoading, setAuthSettled, navigate]);

  return null;
}

function App() {
  const [loading, setLoading] = useState(false);
  const [authSettled, setAuthSettled] = useState(false);

  return (
    <GoogleReCaptchaProvider reCaptchaKey={import.meta.env.VITE_RECAPTCHA_SITE_KEY}>
      <Router>
        <div className="app-container">
        <AuthHandler setGlobalLoading={setLoading} setAuthSettled={setAuthSettled} />

        {loading && (
          <div className="fixed inset-0 z-[99999] flex flex-col items-center justify-center bg-white/95 backdrop-blur-md text-center p-6">
            <div className="w-24 h-24 mb-8 relative">
              <div className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-10 h-10 bg-blue-600 rounded-2xl rotate-45 animate-pulse"></div>
              </div>
            </div>
            <h2 className="text-3xl font-black text-slate-800 tracking-tight mb-2">Preparing Dashboard...</h2>
            <p className="text-slate-500 font-bold uppercase tracking-[0.3em] text-[10px] animate-pulse">Synchronizing Secure Session</p>
          </div>
        )}

        {authSettled && (
          <PreferencesProvider>
            <NotificationProvider>
              <GlobalTicker />
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/services" element={<Home />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<SignUp />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/about-history" element={<AboutHistory />} />
                <Route path="/auth/callback" element={<AuthCallback />} />

                {/* Protected Resident Routes */}
                <Route path="/dashboard" element={<ProtectedRoute><UserDashboard /></ProtectedRoute>} />
                <Route path="/report-incident" element={<ProtectedRoute><ReportIncident /></ProtectedRoute>} />
                <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
                <Route path="/messages" element={<ProtectedRoute><Inbox /></ProtectedRoute>} />
                <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
                <Route path="/help" element={<ProtectedRoute><Support /></ProtectedRoute>} />
                <Route path="/support" element={<ProtectedRoute><Support /></ProtectedRoute>} />
                <Route path="/history" element={<ProtectedRoute><AppHistory /></ProtectedRoute>} />
                <Route path="/public-log" element={<ProtectedRoute><PublicLog /></ProtectedRoute>} />
                <Route path="/info-hub" element={<ProtectedRoute><InfoHub /></ProtectedRoute>} />
                <Route path="/service-map" element={<ProtectedRoute><ServiceActivityMap /></ProtectedRoute>} />
                <Route path="/service-tracking" element={<ProtectedRoute><MultiStageServiceTracking /></ProtectedRoute>} />

                {/* Protected Admin Routes */}
                <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
                <Route path="/admin/dashboard" element={<Navigate to="/admin" replace />} />
                <Route path="/admin/map" element={<AdminRoute><IncidentCommandCenter /></AdminRoute>} />
                <Route path="/admin/analytics" element={<AdminRoute><SystemPerformanceDashboard /></AdminRoute>} />
                <Route path="/admin/audit" element={<AdminRoute><AdminAuditLog /></AdminRoute>} />
                <Route path="/admin/learning" element={<AdminRoute><AILearning /></AdminRoute>} />
                <Route path="/admin/ai-learning" element={<Navigate to="/admin/learning" replace />} />
                <Route path="/admin/config" element={<AdminRoute><SystemConfig /></AdminRoute>} />
                <Route path="/admin/settings" element={<AdminRoute><AdminSettings /></AdminRoute>} />
                <Route path="/admin/barangay/:name" element={<AdminRoute><BarangayDetail /></AdminRoute>} />

                {/* Public/Other Routes */}
                <Route path="/customer-service" element={<CustomerService />} />
                <Route path="/features/tracking" element={<RealTimeTracking />} />
                <Route path="/features/security" element={<SecurePlatform />} />
              </Routes>
              <Chatbot />
              <InstallPrompt />
            </NotificationProvider>
          </PreferencesProvider>
        )}
      </div>
      </Router>
    </GoogleReCaptchaProvider>
  );
}

export default App;
