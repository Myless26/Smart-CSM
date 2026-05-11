import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';

/**
 * ProtectedRoute now trusts the state managed by AuthHandler in App.jsx.
 * 
 * We primarily check localStorage for the 'smart_csm_current_user'.
 * If it's missing, we redirect to login. 
 * 
 * Why we removed supabase.auth.getSession() from here:
 * It was causing a race condition where this component and App.jsx 
 * both tried to process the OAuth code simultaneously, leading to 401 errors.
 */
const ProtectedRoute = ({ children }) => {
    const location = useLocation();
    const localUser = localStorage.getItem('smart_csm_current_user');

    if (!localUser) {
        // If we are currently in the middle of an auth flow (code in URL), 
        // we might want to show a loader instead of redirecting.
        // However, App.jsx's global loading state usually covers this.
        const hasCode = window.location.search.includes('code=');
        
        if (hasCode) {
            return (
                <div className="min-h-screen flex items-center justify-center bg-slate-50">
                    <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
                </div>
            );
        }

        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return children;
};

export default ProtectedRoute;
