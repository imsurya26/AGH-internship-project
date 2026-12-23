// Validation middleware runs before controllers so handlers only receive trusted data.
// Server-side validation is mandatory because clients can bypass frontend checks.

const FIELD_LIMITS = {
  name: 100,
  email: 150,
  department: 100,
  phone: 40,
  username: 50,
  city: 100,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const POSITIVE_INTEGER_PATTERN = /^[1-9]\d*$/;

// Accepts only plain JSON objects, rejecting null, arrays, and special built-in instances.
function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

// Express middleware for routes with an :id parameter (GET, PUT, DELETE /students/:id).
// Strictly parses req.params.id as a positive safe integer and attaches req.studentId.
function validateStudentId(req, res, next) {
  const rawId = req.params.id;
  if (typeof rawId !== 'string' || !POSITIVE_INTEGER_PATTERN.test(rawId)) {
    return res.status(400).json({
      message: 'Invalid student ID. ID must be a positive integer.',
    });
  }

  const parsed = Number(rawId);
  if (!Number.isSafeInteger(parsed)) {
    return res.status(400).json({
      message: 'Invalid student ID. ID must be a positive integer.',
    });
  }

  req.studentId = parsed;
  return next();
}

// Express middleware for POST /students and PUT /students/:id.
// Whitelists only allowed student fields from req.body (ignoring id, timestamps, and extras).
// Email uniqueness is enforced by the database unique index (23505 -> 409) to avoid race conditions.
function validateStudentBody(req, res, next) {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({
      message: 'Request body must be a JSON object',
      errors: {},
    });
  }

  const errors = {};
  const cleaned = {};

  // Required: name
  if (typeof req.body.name !== 'string') {
    errors.name = 'Name must be a non-empty string.';
  } else {
    const trimmedName = req.body.name.trim();
    if (!trimmedName) {
      errors.name = 'Name is required.';
    } else if (trimmedName.length > FIELD_LIMITS.name) {
      errors.name = `Name must be at most ${FIELD_LIMITS.name} characters.`;
    } else {
      cleaned.name = trimmedName;
    }
  }

  // Required: email (format check only; uniqueness is guaranteed by PostgreSQL)
  if (typeof req.body.email !== 'string') {
    errors.email = 'Email must be a valid email string.';
  } else {
    const trimmedEmail = req.body.email.trim();
    if (!trimmedEmail) {
      errors.email = 'Email is required.';
    } else if (trimmedEmail.length > FIELD_LIMITS.email) {
      errors.email = `Email must be at most ${FIELD_LIMITS.email} characters.`;
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = 'Email format is invalid.';
    } else {
      cleaned.email = trimmedEmail;
    }
  }

  // Required: department
  if (typeof req.body.department !== 'string') {
    errors.department = 'Department must be a non-empty string.';
  } else {
    const trimmedDepartment = req.body.department.trim();
    if (!trimmedDepartment) {
      errors.department = 'Department is required.';
    } else if (trimmedDepartment.length > FIELD_LIMITS.department) {
      errors.department = `Department must be at most ${FIELD_LIMITS.department} characters.`;
    } else {
      cleaned.department = trimmedDepartment;
    }
  }

  // Optional: phone, username, city (default to '' when omitted or null)
  const optionalFields = [
    { key: 'phone', label: 'Phone', maxLength: FIELD_LIMITS.phone },
    { key: 'username', label: 'Username', maxLength: FIELD_LIMITS.username },
    { key: 'city', label: 'City', maxLength: FIELD_LIMITS.city },
  ];

  for (const field of optionalFields) {
    const value = req.body[field.key];
    if (value === undefined || value === null) {
      cleaned[field.key] = '';
    } else if (typeof value !== 'string') {
      errors[field.key] = `${field.label} must be a string.`;
    } else {
      const trimmedValue = value.trim();
      if (trimmedValue.length > field.maxLength) {
        errors[field.key] = `${field.label} must be at most ${field.maxLength} characters.`;
      } else {
        cleaned[field.key] = trimmedValue;
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      message: 'Validation failed',
      errors,
    });
  }

  req.validatedStudent = cleaned;
  return next();
}

module.exports = {
  FIELD_LIMITS,
  validateStudentId,
  validateStudentBody,
};
