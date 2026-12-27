const { createUserScopedClient } = require('../config/supabase');

const MAX_SCAN_ROWS = 10000;
const SCAN_PAGE_SIZE = 1000;
const MAX_STRING_LENGTH = 100;
const DEFAULT_SEARCH_LIMIT = 10;
const MAX_SEARCH_LIMIT = 20;
const MAX_SEARCH_OFFSET = 500;

const ALLOWED_TOOL_NAMES = Object.freeze([
  'get_student_count',
  'get_department_statistics',
  'get_city_statistics',
  'get_dashboard_summary',
  'search_students',
  'get_student_details',
]);

// Concise OpenAI-compatible function schemas to keep prompt token usage low.
// Only verified public.students fields and read-only operations are exposed.
const TOOL_DEFINITIONS = Object.freeze([
  {
    type: 'function',
    function: {
      name: 'get_student_count',
      description: 'Count accessible students (optional exact department/city filter).',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          department: { type: ['string', 'null'], description: 'Exact department or null.' },
          city: { type: ['string', 'null'], description: 'Exact city or null.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_department_statistics',
      description: 'Counts per department (admin only; separates Unassigned).',
      parameters: { type: 'object', additionalProperties: false, properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_city_statistics',
      description: 'Counts per city (admin only; separates missing cities).',
      parameters: { type: 'object', additionalProperties: false, properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_dashboard_summary',
      description: 'Role-scoped summary (admin: totals/breakdowns; student: own record).',
      parameters: { type: 'object', additionalProperties: false, properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_students',
      description: 'Search accessible students by name/department/city (email/phone only if include_contact=true).',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          query: { type: ['string', 'null'], description: 'Name substring or null.' },
          department: { type: ['string', 'null'], description: 'Exact department or null.' },
          city: { type: ['string', 'null'], description: 'Exact city or null.' },
          limit: { type: ['integer', 'null'], minimum: 1, maximum: 20, description: '1-20, default 10.' },
          offset: { type: ['integer', 'null'], minimum: 0, maximum: 500, description: '0-500, default 0.' },
          include_contact: { type: ['boolean', 'null'], description: 'True only if user requested email/phone.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_student_details',
      description: 'Lookup one student by id OR exact name (not both). Returns ambiguous if >1 match.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          id: { type: ['integer', 'null'], minimum: 1, description: 'Positive ID or null.' },
          name: { type: ['string', 'null'], description: 'Exact name or null.' },
          include_contact: { type: ['boolean', 'null'], description: 'True only if user requested email/phone.' },
        },
      },
    },
  },
]);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasOnlyAllowedKeys(obj, allowedKeys) {
  const allowed = new Set(allowedKeys);
  return Object.keys(obj).every((key) => allowed.has(key));
}

// Escapes SQL LIKE wildcards so literal %, _, and \ characters cannot broaden ilike queries.
function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function normalizeOptionalString(value, fieldName, { min = 1, max = MAX_STRING_LENGTH } = {}) {
  if (value === undefined || value === null) {
    return { ok: true, value: undefined };
  }
  if (typeof value !== 'string') {
    return { ok: false, message: `${fieldName} must be a string.` };
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    return {
      ok: false,
      message: `${fieldName} must be between ${min} and ${max} characters.`,
    };
  }
  return { ok: true, value: trimmed };
}

function normalizeOptionalInteger(value, fieldName, { min, max, defaultValue }) {
  if (value === undefined || value === null) {
    return { ok: true, value: defaultValue };
  }
  if (!Number.isInteger(value) || value < min || value > max) {
    return {
      ok: false,
      message: `${fieldName} must be an integer between ${min} and ${max}.`,
    };
  }
  return { ok: true, value };
}

// Explicit server-side argument validation guards every tool call from malformed model output.
function validateToolArgs(toolName, rawArgs) {
  if (!ALLOWED_TOOL_NAMES.includes(toolName)) {
    return { valid: false, message: 'Requested tool is not permitted.' };
  }

  const args = rawArgs === undefined || rawArgs === null ? {} : rawArgs;
  if (!isPlainObject(args)) {
    return { valid: false, message: 'Tool arguments must be a JSON object.' };
  }

  if (
    toolName === 'get_department_statistics' ||
    toolName === 'get_city_statistics' ||
    toolName === 'get_dashboard_summary'
  ) {
    if (!hasOnlyAllowedKeys(args, [])) {
      return { valid: false, message: `${toolName} does not accept arguments.` };
    }
    return { valid: true, args: {} };
  }

  if (toolName === 'get_student_count') {
    if (!hasOnlyAllowedKeys(args, ['department', 'city'])) {
      return { valid: false, message: 'Unexpected argument for get_student_count.' };
    }
    const department = normalizeOptionalString(args.department, 'department');
    if (!department.ok) return { valid: false, message: department.message };
    const city = normalizeOptionalString(args.city, 'city');
    if (!city.ok) return { valid: false, message: city.message };
    return {
      valid: true,
      args: {
        ...(department.value !== undefined ? { department: department.value } : {}),
        ...(city.value !== undefined ? { city: city.value } : {}),
      },
    };
  }

  if (toolName === 'search_students') {
    if (
      !hasOnlyAllowedKeys(args, ['query', 'department', 'city', 'limit', 'offset', 'include_contact'])
    ) {
      return { valid: false, message: 'Unexpected argument for search_students.' };
    }
    const query = normalizeOptionalString(args.query, 'query');
    if (!query.ok) return { valid: false, message: query.message };
    const department = normalizeOptionalString(args.department, 'department');
    if (!department.ok) return { valid: false, message: department.message };
    const city = normalizeOptionalString(args.city, 'city');
    if (!city.ok) return { valid: false, message: city.message };
    const limit = normalizeOptionalInteger(args.limit, 'limit', {
      min: 1,
      max: MAX_SEARCH_LIMIT,
      defaultValue: DEFAULT_SEARCH_LIMIT,
    });
    if (!limit.ok) return { valid: false, message: limit.message };
    const offset = normalizeOptionalInteger(args.offset, 'offset', {
      min: 0,
      max: MAX_SEARCH_OFFSET,
      defaultValue: 0,
    });
    if (!offset.ok) return { valid: false, message: offset.message };

    if (
      args.include_contact !== undefined &&
      args.include_contact !== null &&
      typeof args.include_contact !== 'boolean'
    ) {
      return { valid: false, message: 'include_contact must be a boolean.' };
    }

    return {
      valid: true,
      args: {
        ...(query.value !== undefined ? { query: query.value } : {}),
        ...(department.value !== undefined ? { department: department.value } : {}),
        ...(city.value !== undefined ? { city: city.value } : {}),
        limit: limit.value,
        offset: offset.value,
        include_contact: args.include_contact === true,
      },
    };
  }

  if (toolName === 'get_student_details') {
    if (!hasOnlyAllowedKeys(args, ['id', 'name', 'include_contact'])) {
      return { valid: false, message: 'Unexpected argument for get_student_details.' };
    }
    const hasId = args.id !== undefined && args.id !== null;
    const hasName = args.name !== undefined && args.name !== null;

    if (!hasId && !hasName) {
      return { valid: false, message: 'Provide either a positive integer id or an exact name.' };
    }
    if (hasId && hasName) {
      return { valid: false, message: 'Provide either id or name, not both.' };
    }
    if (
      args.include_contact !== undefined &&
      args.include_contact !== null &&
      typeof args.include_contact !== 'boolean'
    ) {
      return { valid: false, message: 'include_contact must be a boolean.' };
    }

    if (hasId) {
      if (!Number.isSafeInteger(args.id) || args.id <= 0) {
        return { valid: false, message: 'id must be a positive integer.' };
      }
      return {
        valid: true,
        args: { id: args.id, include_contact: args.include_contact === true },
      };
    }

    const name = normalizeOptionalString(args.name, 'name', { min: 2, max: MAX_STRING_LENGTH });
    if (!name.ok) return { valid: false, message: name.message };
    return {
      valid: true,
      args: { name: name.value, include_contact: args.include_contact === true },
    };
  }

  return { valid: false, message: 'Requested tool is not permitted.' };
}

function getScopeForUser(user) {
  return user?.role === 'admin' ? 'all_students' : 'own_record_only';
}

function checkAborted(signal) {
  if (signal?.aborted) {
    const err = new Error('Request aborted');
    err.name = 'AbortError';
    err.code = 'ABORT_ERR';
    throw err;
  }
}

// Fetches bounded pages of minimal columns so deterministic aggregations stay accurate
// beyond Supabase's default 1000-row response cap.
async function fetchStudentColumnsPaged(client, columns, signal) {
  const rows = [];
  let truncated = false;

  for (let from = 0; from < MAX_SCAN_ROWS; from += SCAN_PAGE_SIZE) {
    checkAborted(signal);
    const to = Math.min(from + SCAN_PAGE_SIZE - 1, MAX_SCAN_ROWS - 1);
    const { data, error } = await client
      .from('students')
      .select(columns)
      .order('id', { ascending: true })
      .range(from, to);

    if (error) {
      return { error };
    }

    const batch = Array.isArray(data) ? data : [];
    rows.push(...batch);

    if (batch.length < SCAN_PAGE_SIZE) {
      break;
    }

    if (from + SCAN_PAGE_SIZE >= MAX_SCAN_ROWS) {
      truncated = true;
    }
  }

  return { rows, truncated };
}

function aggregateDepartments(rows) {
  const counts = new Map();
  let unassignedCount = 0;

  for (const row of rows) {
    const raw = typeof row?.department === 'string' ? row.department.trim() : '';
    if (!raw || raw.toLowerCase() === 'unassigned') {
      unassignedCount += 1;
      continue;
    }
    counts.set(raw, (counts.get(raw) || 0) + 1);
  }

  const departments = Array.from(counts.entries())
    .map(([department, count]) => ({ department, count }))
    .sort((a, b) => b.count - a.count || a.department.localeCompare(b.department));

  return {
    department_count: departments.length,
    unassigned_count: unassignedCount,
    departments,
  };
}

function aggregateCities(rows) {
  const counts = new Map();
  let missingCityCount = 0;

  for (const row of rows) {
    const raw = typeof row?.city === 'string' ? row.city.trim() : '';
    if (!raw) {
      missingCityCount += 1;
      continue;
    }
    counts.set(raw, (counts.get(raw) || 0) + 1);
  }

  const cities = Array.from(counts.entries())
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));

  return {
    city_count: cities.length,
    missing_city_count: missingCityCount,
    cities,
  };
}

function mapSafeToolDbError(error) {
  if (error?.status === 503) {
    return { status: 'error', message: error.message };
  }
  return {
    status: 'error',
    message: 'Unable to query student records right now. Please try again.',
  };
}

// Executes an allowlisted read-only tool strictly through the user-scoped RLS Supabase client.
// Never uses the service-role client (getSupabaseClient).
async function executeStudentTool({
  name,
  rawArguments,
  user,
  accessToken,
  signal,
  clientFactory = createUserScopedClient,
}) {
  checkAborted(signal);

  const validation = validateToolArgs(name, rawArguments);
  if (!validation.valid) {
    return { status: 'invalid_arguments', message: validation.message };
  }

  const args = validation.args;
  const isAdmin = user?.role === 'admin';
  const scope = getScopeForUser(user);
  const retrievedAt = new Date().toISOString();

  // School-wide aggregate tools must never fabricate totals from a student's single RLS row.
  if (!isAdmin && name === 'get_department_statistics') {
    return {
      status: 'restricted',
      message: 'School-wide department statistics are restricted to administrators.',
      retrieved_at: retrievedAt,
    };
  }

  if (!isAdmin && name === 'get_city_statistics') {
    return {
      status: 'restricted',
      message: 'School-wide city statistics are restricted to administrators.',
      retrieved_at: retrievedAt,
    };
  }

  let client;
  try {
    client = clientFactory(accessToken);
  } catch (err) {
    return mapSafeToolDbError(err);
  }

  try {
    if (name === 'get_student_count') {
      let query = client.from('students').select('id', { count: 'exact', head: true });
      if (args.department) {
        query = query.ilike('department', escapeLikePattern(args.department));
      }
      if (args.city) {
        query = query.ilike('city', escapeLikePattern(args.city));
      }

      const { count, error } = await query;
      checkAborted(signal);
      if (error) return mapSafeToolDbError(error);

      return {
        status: 'ok',
        scope,
        count: Number(count || 0),
        filters: {
          department: args.department || null,
          city: args.city || null,
        },
        ...(isAdmin
          ? {}
          : {
              note: 'Count reflects only your own RLS-visible student record, not total school-wide students.',
            }),
        retrieved_at: retrievedAt,
      };
    }

    if (name === 'get_department_statistics') {
      const result = await fetchStudentColumnsPaged(client, 'department', signal);
      if (result.error) return mapSafeToolDbError(result.error);

      const stats = aggregateDepartments(result.rows);
      return {
        status: 'ok',
        scope: 'all_students',
        total_students: result.rows.length,
        department_count: stats.department_count,
        unassigned_count: stats.unassigned_count,
        departments: stats.departments,
        truncated: result.truncated,
        retrieved_at: retrievedAt,
      };
    }

    if (name === 'get_city_statistics') {
      const result = await fetchStudentColumnsPaged(client, 'city', signal);
      if (result.error) return mapSafeToolDbError(result.error);

      const stats = aggregateCities(result.rows);
      return {
        status: 'ok',
        scope: 'all_students',
        total_students: result.rows.length,
        city_count: stats.city_count,
        missing_city_count: stats.missing_city_count,
        cities: stats.cities,
        truncated: result.truncated,
        retrieved_at: retrievedAt,
      };
    }

    if (name === 'get_dashboard_summary') {
      if (!isAdmin) {
        const { data, error } = await client
          .from('students')
          .select('id, department, city')
          .order('id', { ascending: true })
          .limit(1)
          .maybeSingle();
        checkAborted(signal);
        if (error) return mapSafeToolDbError(error);

        return {
          status: 'ok',
          scope: 'own_record_only',
          has_linked_record: Boolean(data),
          record_summary: data
            ? {
                id: data.id,
                department: data.department ?? null,
                city: data.city ?? null,
              }
            : null,
          retrieved_at: retrievedAt,
        };
      }

      const result = await fetchStudentColumnsPaged(client, 'department, city', signal);
      if (result.error) return mapSafeToolDbError(result.error);

      const deptStats = aggregateDepartments(result.rows);
      const cityStats = aggregateCities(result.rows);
      return {
        status: 'ok',
        scope: 'all_students',
        total_students: result.rows.length,
        department_count: deptStats.department_count,
        unassigned_department_count: deptStats.unassigned_count,
        city_count: cityStats.city_count,
        missing_city_count: cityStats.missing_city_count,
        top_departments: deptStats.departments.slice(0, 5),
        top_cities: cityStats.cities.slice(0, 5),
        truncated: result.truncated,
        retrieved_at: retrievedAt,
      };
    }

    if (name === 'search_students') {
      // Explicit minimal projection omits user_id and hides email/phone unless requested.
      const columns = args.include_contact
        ? 'id, name, department, city, username, email, phone'
        : 'id, name, department, city, username';

      let query = client.from('students').select(columns, { count: 'exact' });
      // Filter individual columns with escaped ilike (zero .or(...) string interpolation).
      if (args.query) {
        query = query.ilike('name', `%${escapeLikePattern(args.query)}%`);
      }
      if (args.department) {
        query = query.ilike('department', escapeLikePattern(args.department));
      }
      if (args.city) {
        query = query.ilike('city', escapeLikePattern(args.city));
      }

      const { data, count, error } = await query
        .order('id', { ascending: true })
        .range(args.offset, args.offset + args.limit - 1);
      checkAborted(signal);
      if (error) return mapSafeToolDbError(error);

      const students = Array.isArray(data) ? data : [];
      const totalMatching = Number(count ?? students.length);
      return {
        status: 'ok',
        scope,
        count_returned: students.length,
        total_matching: totalMatching,
        offset: args.offset,
        limit: args.limit,
        has_more: args.offset + students.length < totalMatching,
        students,
        retrieved_at: retrievedAt,
      };
    }

    if (name === 'get_student_details') {
      // Students viewing their own RLS-scoped record may see their own email/phone.
      const includeContactFields = args.include_contact || !isAdmin;
      const columns = includeContactFields
        ? 'id, name, department, city, username, email, phone, created_at, updated_at'
        : 'id, name, department, city, username, created_at, updated_at';

      if (args.id !== undefined) {
        const { data, error } = await client
          .from('students')
          .select(columns)
          .eq('id', args.id)
          .maybeSingle();
        checkAborted(signal);
        if (error) return mapSafeToolDbError(error);

        if (!data) {
          return {
            status: 'not_found',
            message: 'No accessible student record matched that ID.',
            retrieved_at: retrievedAt,
          };
        }

        return {
          status: 'ok',
          scope,
          student: data,
          retrieved_at: retrievedAt,
        };
      }

      const { data, count, error } = await client
        .from('students')
        .select(columns, { count: 'exact' })
        .ilike('name', escapeLikePattern(args.name))
        .order('id', { ascending: true })
        .limit(10);
      checkAborted(signal);
      if (error) return mapSafeToolDbError(error);

      const matches = Array.isArray(data) ? data : [];
      const totalCount = Number(count ?? matches.length);

      if (totalCount === 0) {
        return {
          status: 'not_found',
          message: 'No accessible student record matched that exact name.',
          retrieved_at: retrievedAt,
        };
      }

      if (totalCount > 1) {
        // Return minimal identifiers on ambiguity to minimize PII disclosure.
        return {
          status: 'ambiguous',
          count: totalCount,
          matches: matches.map((row) => ({
            id: row.id,
            name: row.name,
            department: row.department,
            city: row.city,
            username: row.username,
          })),
          message: 'Multiple students share that name. Please clarify using the student ID.',
          retrieved_at: retrievedAt,
        };
      }

      return {
        status: 'ok',
        scope,
        student: matches[0],
        retrieved_at: retrievedAt,
      };
    }

    return { status: 'invalid_arguments', message: 'Requested tool is not permitted.' };
  } catch (err) {
    if (err?.name === 'AbortError' || err?.code === 'ABORT_ERR') {
      throw err;
    }
    return mapSafeToolDbError(err);
  }
}

module.exports = {
  TOOL_DEFINITIONS,
  ALLOWED_TOOL_NAMES,
  validateToolArgs,
  escapeLikePattern,
  executeStudentTool,
};
