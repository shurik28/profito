import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
if (!process.env.VITE_SUPABASE_URL) dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function test() {
  // We need to login as a user first or use service role key
  // For local testing without a user, we can't easily call the RPC.
  console.log("Checking properties...");
  const { data: props, error: propsErr } = await supabase.from("properties").select("*");
  console.log("Props:", props ? props.length : propsErr);
}
test();
