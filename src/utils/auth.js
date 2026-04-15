import { supabase } from './supabaseClient';

// Google OAuth
export const signInWithGoogle = async () => {
    try {
        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}/dashboard`,
                queryParams: { access_type: 'offline', prompt: 'consent' }
            }
        });
        return error ? { success: false, message: error.message } : { success: true, data };
    } catch (error) {
        return { success: false, message: error.message };
    }
};

// Register new user
export const registerUser = async (userData) => {
    try {
        const { data: authData, error: authError } = await supabase.auth.signUp({
            email: userData.email,
            password: userData.password,
            options: {
                data: { full_name: userData.name, role: userData.role || 'customer' },
                captchaToken: userData.captchaToken
            }
        });

        if (authError) throw authError;

        if (authData.user) {
            const { error: profileError } = await supabase.from('profiles').insert([{
                id: authData.user.id,
                full_name: userData.name,
                role: userData.role || 'customer',
                email: userData.email,
                phone: userData.phone,
                barangay: userData.barangay,
                account_no: `PW-${userData.name?.split(' ')[0]?.toUpperCase() || 'NEW'}-${Math.floor(1000 + Math.random() * 9000)}`
            }]);

            if (profileError && profileError.code !== '23505') throw profileError;
        }

        return { success: true, user: authData.user };
    } catch (error) {
        return { success: false, message: error.message };
    }
};

// Login user
export const loginUser = async (email, password) => {
    try {
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;

        const { data: profile } = await supabase.from('profiles').select('*').eq('id', authData.user.id).single();
        
        const sessionUser = {
            id: authData.user.id,
            email: authData.user.email,
            name: profile?.full_name || authData.user.email.split('@')[0],
            role: profile?.role || 'customer',
            avatar_url: profile?.avatar_url,
            phone: profile?.phone,
            account_no: profile?.account_no || `PW-${authData.user.id.slice(0, 8).toUpperCase()}`,
            createdAt: authData.user.created_at
        };

        localStorage.setItem('smart_csm_current_user', JSON.stringify(sessionUser));
        return { success: true, user: sessionUser };
    } catch (error) {
        return { success: false, message: error.message };
    }
};

// Get current user
export const getCurrentUser = () => {
    const user = localStorage.getItem('smart_csm_current_user');
    return user ? JSON.parse(user) : null;
};

// Logout user
export const logoutUser = async () => {
    try {
        const { data } = await supabase.auth.getSession();
        if (data?.session) await supabase.auth.signOut();
    } catch (err) {
        console.warn("Sign out error:", err);
    }
    localStorage.removeItem('smart_csm_current_user');
    localStorage.removeItem('smart_csm_auth_intent');
    localStorage.removeItem('smart_csm_pending_role');
};

// Check authentication
export const isAuthenticated = () => getCurrentUser() !== null;

// Password reset
export const sendPasswordResetEmail = async (email) => {
    try {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/login`
        });
        return error ? { success: false, message: error.message } : { success: true };
    } catch (error) {
        return { success: false, message: error.message };
    }
};

// Update profile
export const updateUserProfile = async (userId, updates) => {
    try {
        const updateData = {
            full_name: updates.lastName && updates.firstName ? `${updates.lastName}, ${updates.firstName}` : (updates.name || updates.full_name),
            role: updates.role,
            barangay: updates.barangay,
            first_name: updates.firstName,
            last_name: updates.lastName
        };

        if (updates.avatar_url) updateData.avatar_url = updates.avatar_url;
        if (updates.phone) updateData.phone = updates.phone;

        const { data, error } = await supabase.from('profiles').update(updateData).eq('id', userId).select().single();
        if (error) throw error;

        const currentUser = getCurrentUser();
        if (currentUser && currentUser.id === userId) {
            const updatedSessionUser = { ...currentUser, ...data };
            localStorage.setItem('smart_csm_current_user', JSON.stringify(updatedSessionUser));
            return { success: true, user: updatedSessionUser };
        }

        return { success: true, user: data };
    } catch (error) {
        return { success: false, message: error.message };
    }
};

// Deactivate user
export const deactivateUser = async (userId) => {
    try {
        const { error } = await supabase.from('profiles').delete().eq('id', userId);
        if (error) throw error;
        await logoutUser();
        return { success: true };
    } catch (error) {
        return { success: false, message: error.message };
    }
};
