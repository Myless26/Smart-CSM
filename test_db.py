import sys
sys.path.append(r'd:\Capstone 2_Smart_CSM\src')

from utils.supabaseClient import supabase

print('Supabase client initialized')
print('Testing connection...')

try:
    result = supabase.from('incidents').select('count', count='*').execute()
    print('Database connection successful:', result.data[0].count if result.data else 'Failed')
except Exception as e:
    print('Database connection failed:', str(e))
