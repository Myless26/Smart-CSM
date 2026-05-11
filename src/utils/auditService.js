import { supabase } from './supabaseClient';
import { getCurrentUser } from './auth';

export const logAuditAction = async ({ action, table, details, rawData = null, severity = 'low', category = 'general' }) => {
    try {
        const user = getCurrentUser();
        
        if (!user) {
            console.warn('Audit Log: No authenticated user found, skipping log.');
            return false;
        }

        const { error } = await supabase.from('audit_logs').insert([{
            user_id: user.id,
            user_email: user.email || user.full_name || 'System User',
            action,
            target_table: table,
            details,
            raw_data: rawData,
            severity,
            category
        }]);

        if (error) {
            console.error('Audit Log Error:', error);
            return false;
        }
        
        return true;
    } catch (err) {
        console.error('Audit Log Exception:', err);
        return false;
    }
};
