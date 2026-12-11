import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://tbxyipzmsuoyzcdtyrnx.supabase.co';

const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_nOJX9Jl9nofxpTS1ptVgjA_3cxeF6qJ';

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

console.log('Supabase URL:', SUPABASE_URL);
console.log('Supabase Key exists:', SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_'));