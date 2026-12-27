import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Pintu koneksi tunggal dari frontend React ke proyek Supabase.
// Bernilai null jika .env.local belum diisi agar aplikasi tidak langsung crash saat baru dibuka.
export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null
