const { getSupabaseClient, isSupabaseConfigured } = require('../config/supabase');

// Explicit column list avoids SELECT * and documents the API's exact response shape.
// `user_id` is included so ownership checks can match a student row to its signed-in account.
const STUDENT_COLUMNS =
  'id, name, email, department, phone, username, city, user_id, created_at, updated_at';

const UNAVAILABLE_CODES = new Set([
  'PGRST002',
  '57P03',
  'ECONNREFUSED',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'ECONNRESET',
]);

// Creates an Error annotated with an HTTP status code so errorHandler returns safe JSON.
function createHttpError(status, message, errors) {
  const err = new Error(message);
  err.status = status;
  if (errors) {
    err.errors = errors;
  }
  return err;
}

// Detects network or temporary upstream outages without exposing raw error details.
function isUnavailableError(error) {
  const messageLower = typeof error?.message === 'string' ? error.message.toLowerCase() : '';
  return (
    UNAVAILABLE_CODES.has(error?.code) ||
    UNAVAILABLE_CODES.has(error?.cause?.code) ||
    messageLower.includes('fetch failed') ||
    messageLower.includes('econnrefused') ||
    messageLower.includes('enotfound') ||
    messageLower.includes('etimedout')
  );
}

// Translates PostgreSQL / Supabase errors into safe client-facing HTTP errors.
// Raw database errors and stack traces are never exposed to API callers.
function mapSupabaseError(error, fallbackMessage) {
  if (error?.code === '23505') {
    const duplicateMessage = 'A student with this email already exists.';
    return createHttpError(409, duplicateMessage, { email: duplicateMessage });
  }

  if (error?.code === '23514' || error?.code === '22P02') {
    return createHttpError(400, 'Invalid student data.');
  }

  if (isUnavailableError(error)) {
    return createHttpError(503, 'Database is temporarily unavailable. Please try again.');
  }

  return createHttpError(500, fallbackMessage);
}

// Guards every database operation when backend/.env is missing Supabase credentials.
function ensureConfigured() {
  if (!isSupabaseConfigured()) {
    throw createHttpError(
      503,
      'Database is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY in backend/.env.'
    );
  }

  const client = getSupabaseClient();
  if (!client) {
    throw createHttpError(503, 'Database is temporarily unavailable. Please try again.');
  }

  return client;
}

// Whitelists writable columns again at the service boundary as defense-in-depth.
// Sensitive ownership/role fields (like user_id or role) are never accepted from client payloads.
function toStudentPayload(data) {
  return {
    name: data.name,
    email: data.email,
    department: data.department,
    phone: data.phone,
    username: data.username,
    city: data.city,
  };
}

// Escapes SQL LIKE wildcards so an exact email lookup treats %, _, and \ as literal characters.
function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

// Determines whether a student record belongs to the authenticated user by user_id or email.
function isStudentOwnedByUser(student, user) {
  if (!student || !user) {
    return false;
  }

  if (student.user_id && user.id && student.user_id === user.id) {
    return true;
  }

  const studentEmail = typeof student.email === 'string' ? student.email.trim().toLowerCase() : '';
  const userEmail = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
  return Boolean(studentEmail && userEmail && studentEmail === userEmail);
}

async function getAllStudents() {
  const supabase = ensureConfigured();
  const { data, error } = await supabase
    .from('students')
    .select(STUDENT_COLUMNS)
    .order('id', { ascending: true });

  if (error) {
    throw mapSupabaseError(error, 'Failed to fetch students.');
  }

  return data || [];
}

// Returns all students for admins, or only matching owned records for student accounts.
// Uses two separate parameterized queries instead of string-interpolated .or(...) filters
// to prevent PostgREST filter injection, then deduplicates and re-verifies ownership in JS.
async function getStudentsForUser(user) {
  if (user?.role === 'admin') {
    return getAllStudents();
  }

  const supabase = ensureConfigured();
  const queries = [];

  if (user?.id) {
    queries.push(
      supabase
        .from('students')
        .select(STUDENT_COLUMNS)
        .eq('user_id', user.id)
        .order('id', { ascending: true })
    );
  }

  const normalizedEmail = typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '';
  if (normalizedEmail) {
    queries.push(
      supabase
        .from('students')
        .select(STUDENT_COLUMNS)
        .ilike('email', escapeLikePattern(normalizedEmail))
        .order('id', { ascending: true })
    );
  }

  if (queries.length === 0) {
    return [];
  }

  const results = await Promise.all(queries);
  const byId = new Map();

  for (const { data, error } of results) {
    if (error) {
      throw mapSupabaseError(error, 'Failed to fetch students.');
    }

    for (const row of data || []) {
      if (isStudentOwnedByUser(row, user)) {
        byId.set(row.id, row);
      }
    }
  }

  return Array.from(byId.values()).sort((a, b) => a.id - b.id);
}

async function getStudentById(id) {
  const supabase = ensureConfigured();
  const { data, error } = await supabase
    .from('students')
    .select(STUDENT_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw mapSupabaseError(error, 'Failed to fetch student.');
  }

  return data || null;
}

async function createStudent(data) {
  const supabase = ensureConfigured();
  const { data: created, error } = await supabase
    .from('students')
    .insert(toStudentPayload(data))
    .select(STUDENT_COLUMNS)
    .single();

  if (error) {
    throw mapSupabaseError(error, 'Failed to create student.');
  }

  return created;
}

async function updateStudent(id, data) {
  const supabase = ensureConfigured();
  // Only writable fields are updated; id and created_at stay intact and the DB trigger refreshes updated_at.
  const { data: updated, error } = await supabase
    .from('students')
    .update(toStudentPayload(data))
    .eq('id', id)
    .select(STUDENT_COLUMNS)
    .maybeSingle();

  if (error) {
    throw mapSupabaseError(error, 'Failed to update student.');
  }

  return updated || null;
}

async function deleteStudent(id) {
  const supabase = ensureConfigured();
  const { data: deleted, error } = await supabase
    .from('students')
    .delete()
    .eq('id', id)
    .select(STUDENT_COLUMNS)
    .maybeSingle();

  if (error) {
    throw mapSupabaseError(error, 'Failed to delete student.');
  }

  return deleted || null;
}

module.exports = {
  getAllStudents,
  getStudentsForUser,
  getStudentById,
  isStudentOwnedByUser,
  createStudent,
  updateStudent,
  deleteStudent,
  mapSupabaseError,
  isUnavailableError,
};
