import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

console.log('🔍 DEBUG - Supabase URL:', supabaseUrl)
console.log('🔍 DEBUG - Supabase Key exists:', !!supabaseAnonKey)
console.log('🔍 DEBUG - All env vars:', import.meta.env)

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ Missing environment variables!')
  console.error('URL:', supabaseUrl)
  console.error('Key exists:', !!supabaseAnonKey)
  throw new Error('Missing Supabase environment variables')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)