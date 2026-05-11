import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../utils/supabaseClient';

/**
 * AuthCallback is now a visual-only component.
 * The actual session detection, profile syncing, and redirection 
 * are handled by the AuthHandler component in App.jsx.
 */
export default function AuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    // Safety check: if after 15 seconds we are still here, something failed.
    const timer = setTimeout(() => {
      supabase.auth.getSession().then(({ data }) => {
        if (!data.session) {
          console.warn("AuthCallback timeout: No session found. Redirecting to login.");
          navigate('/login', { replace: true });
        }
      });
    }, 15000);

    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="rounded-3xl bg-white shadow-2xl p-10 max-w-lg w-full text-center">
        <div className="flex justify-center mb-6">
          <div className="w-14 h-14 relative">
            <div className="absolute inset-0 border-4 border-blue-100 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
            <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-2 h-2 bg-blue-600 rounded-full animate-pulse"></div>
            </div>
          </div>
        </div>
        <h1 className="text-2xl font-black text-slate-900 mb-3">Finishing Google sign-in</h1>
        <p className="text-slate-500 font-medium tracking-tight">
          Synchronizing your secure session...
        </p>
        <div className="mt-8 pt-8 border-t border-slate-100">
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em]">
                Prime Water Security Hub
            </p>
        </div>
      </div>
    </div>
  );
}
