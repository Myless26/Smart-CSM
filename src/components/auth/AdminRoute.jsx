import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { supabase } from '../../utils/supabaseClient';

/**
 * A wrapper component for routes that require an admin user.
 * Redirects to /dashboard if authenticated but not an admin.
 * Redirects to /login if not authenticated at all.
 *
 * Like ProtectedRoute, we verify the live Supabase session when
 * localStorage hasn't been populated yet (e.g. right after Google OAuth).
 */
const AdminRoute = ({ children }) => {
    const location = useLocation();

    const localUserRaw = localStorage.getItem('smart_csm_current_user');
    const localUser = localUserRaw ? JSON.parse(localUserRaw) : null;

    const [checking, setChecking] = useState(!localUser);
    const [status, setStatus] = useState(
        localUser ? (localUser.role === 'admin' ? 'admin' : 'user') : 'unknown'
    );

    useEffect(() => {
        if (localUser) return;

        let cancelled = false;

        const resolve = async () => {
            try {
                const { data } = await supabase.auth.getSession();
                if (cancelled) return;

                const user = data?.session?.user;
                if (!user) {
                    setStatus('unauthenticated');
                    setChecking(false);
                    return;
                }

                // Fetch role from profiles table
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('role')
                    .eq('id', user.id)
                    .single();

                const role = profile?.role || (user.email === 'akazayasussy@gmail.com' ? 'admin' : 'customer');
                setStatus(role === 'admin' ? 'admin' : 'user');
            } catch {
                setStatus('unauthenticated');
            } finally {
                if (!cancelled) setChecking(false);
            }
        };

        resolve();
        return () => { cancelled = true; };
    }, [localUser]);

    if (checking) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (status === 'unauthenticated' || status === 'unknown') {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (status !== 'admin') {
        return <Navigate to="/dashboard" replace />;
    }

    return children;
};

export default AdminRoute;
