const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Load environment variables from backend/.env once when this config module is first imported.
// `quiet: true` suppresses dotenv's informational banner while still reporting errors.
require('dotenv').config({
  path: path.join(__dirname, '..', '.env'),
  quiet: true,
});

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
// Prefer the modern SUPABASE_SECRET_KEY name; accept legacy SUPABASE_SERVICE_ROLE_KEY as fallback.
const SUPABASE_KEY = (
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  ''
).trim();

let supabaseClient = null;

// Ensures a configured URL uses http:// or https:// without logging the value itself.
function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// Reports only missing or invalid variable names so secrets are never printed to logs.
function getMissingEnvVars() {
  const missing = [];

  if (!SUPABASE_URL) {
    missing.push('SUPABASE_URL');
  } else if (!isValidHttpUrl(SUPABASE_URL)) {
    missing.push('SUPABASE_URL (must start with http:// or https://)');
  }

  if (!SUPABASE_KEY) {
    missing.push('SUPABASE_SECRET_KEY');
  }

  return missing;
}

function isSupabaseConfigured() {
  return getMissingEnvVars().length === 0;
}

// Lazily creates and reuses a single Supabase client instance for the Express server.
// Session persistence and token refresh are disabled because this backend uses a server key.
function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!supabaseClient) {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  return supabaseClient;
}

module.exports = {
  getSupabaseClient,
  isSupabaseConfigured,
  getMissingEnvVars,
};
