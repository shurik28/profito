import { createClient } from "@supabase/supabase-js";

// Ensure environment variables are loaded (when running locally or on VPS)
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("Error: SUPABASE_URL and SUPABASE_ANON_KEY must be set in your environment variables.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Test the connection to the 'properties' table (which exists in your schema)
supabase
  .from("properties")
  .select("id, name")
  .limit(1)
  .then(({ data, error }) => {
    if (error) {
      console.error("Connection error:", error);
    } else {
      console.log("Connected successfully! Test query returned:", data);
    }
  });

export default supabase;
