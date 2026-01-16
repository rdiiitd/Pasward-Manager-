// LPH Password Manager - Supabase Configuration
// This file contains your Supabase project credentials

export const SUPABASE_CONFIG = {
  // Your Supabase Project URL
  url: 'https://vovuikxbuqzadrvguadu.supabase.co',
  
  // Your Supabase Anonymous (Public) Key
  // This key is safe to expose in client-side code
  // It only works with Row Level Security (RLS) policies
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZvdnVpa3hidXF6YWRydmd1YWR1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQxNzE4NzIsImV4cCI6MjA3OTc0Nzg3Mn0.V3VdRi9ettMJTInwZNGkHGFfSPozZstqVMXgIId1rrg'
};

// ✅ Configuration is complete and ready to use!
// 
// SECURITY NOTES:
// - The anon key is safe to use in client-side code
// - Row Level Security (RLS) ensures users can only access their own data
// - NEVER use the 'service_role' key in client-side code
// - Your master password and decrypted data never reach Supabase
// - Only encrypted blobs are stored in the database
//
// NEXT STEPS:
// 1. Save this file as: extension/config.js
// 2. Make sure you've created the database tables (see QUICKSTART.md)
// 3. Update manifest.json to include config.js in web_accessible_resources
// 4. Reload your extension in Chrome
// 5. Test by signing up and syncing passwords