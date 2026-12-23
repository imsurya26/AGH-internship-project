import { useEffect, useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { validateStudent } from '../utils/validation';

const INITIAL_VALUES = {
  name: '',
  email: '',
  department: '',
  phone: '',
  username: '',
  city: '',
};

export default function StudentForm({
  isOpen,
  mode = 'create',
  initialStudent = null,
  existingStudents,
  onSubmitStudent,
  onCancel,
  isSubmitting = false,
}) {
  const isEditMode = mode === 'edit' && Boolean(initialStudent);
  const initialStudentId = initialStudent?.id ?? null;
  const syncKey = isOpen ? `${mode}:${initialStudentId ?? 'new'}` : 'closed';

  // Controlled form state: React owns every input value and field error.
  const [prevSyncKey, setPrevSyncKey] = useState('closed');
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    if (isOpen) {
      if (mode === 'edit' && initialStudent) {
        setValues({
          name: initialStudent.name ?? '',
          email: initialStudent.email ?? '',
          department: initialStudent.department ?? '',
          phone: initialStudent.phone ?? '',
          username: initialStudent.username ?? '',
          city: initialStudent.city ?? '',
        });
      } else {
        setValues(INITIAL_VALUES);
      }
      setErrors({});
      setSubmitError('');
    }
  }

  const nameInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const departmentInputRef = useRef(null);
  const phoneInputRef = useRef(null);
  const usernameInputRef = useRef(null);
  const cityInputRef = useRef(null);

  // Move focus to the first field only when the modal opens or switches mode/target.
  useEffect(() => {
    if (isOpen) {
      nameInputRef.current?.focus();
    }
  }, [isOpen, mode, initialStudentId]);

  // Close the modal on Escape while it is open and not submitting.
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !isSubmitting) {
        setValues(INITIAL_VALUES);
        setErrors({});
        setSubmitError('');
        onCancel();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isSubmitting, onCancel]);

  if (!isOpen) {
    return null;
  }

  function focusFirstInvalidField(fieldErrors) {
    if (fieldErrors.name) {
      nameInputRef.current?.focus();
    } else if (fieldErrors.email) {
      emailInputRef.current?.focus();
    } else if (fieldErrors.department) {
      departmentInputRef.current?.focus();
    } else if (fieldErrors.phone) {
      phoneInputRef.current?.focus();
    } else if (fieldErrors.username) {
      usernameInputRef.current?.focus();
    } else if (fieldErrors.city) {
      cityInputRef.current?.focus();
    }
  }

  function handleClose() {
    if (isSubmitting) {
      return;
    }
    setValues(INITIAL_VALUES);
    setErrors({});
    setSubmitError('');
    onCancel();
  }

  function handleBackdropClick(event) {
    if (!isSubmitting && event.target === event.currentTarget) {
      handleClose();
    }
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));

    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }

    if (submitError) {
      setSubmitError('');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setSubmitError('');

    const excludeId = isEditMode ? initialStudent.id : null;
    const { isValid, errors: validationErrors } = validateStudent(
      values,
      existingStudents,
      excludeId
    );
    if (!isValid) {
      setErrors(validationErrors);
      focusFirstInvalidField(validationErrors);
      return;
    }

    const result = await onSubmitStudent({
      name: values.name.trim(),
      email: values.email.trim(),
      department: values.department.trim(),
      phone: values.phone.trim(),
      username: values.username.trim(),
      city: values.city.trim(),
    });

    if (result?.ok) {
      setValues(INITIAL_VALUES);
      setErrors({});
      setSubmitError('');
      return;
    }

    const serverErrors =
      result?.errors && typeof result.errors === 'object' ? result.errors : {};
    if (Object.keys(serverErrors).length > 0) {
      setErrors(serverErrors);
      focusFirstInvalidField(serverErrors);
    }

    if (result?.message) {
      setSubmitError(result.message);
    }
  }

  const modalTitle = isEditMode ? 'Edit student' : 'Add student';
  const modalSubtitle = isEditMode
    ? 'Update student details saved in Supabase PostgreSQL.'
    : 'Create a new student record in Supabase PostgreSQL.';
  const submitLabel = isEditMode
    ? isSubmitting
      ? 'Saving…'
      : 'Save changes'
    : isSubmitting
      ? 'Adding…'
      : 'Add student';

  return (
    <div className="smd-modal-backdrop" onClick={handleBackdropClick}>
      <div
        className="smd-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-form-title"
      >
        <div className="smd-modal__header">
          <div>
            <h2 id="student-form-title" className="smd-modal__title">
              {modalTitle}
            </h2>
            <p className="smd-modal__subtitle">{modalSubtitle}</p>
          </div>
          <button
            type="button"
            className="smd-modal__close"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Close form"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form className="smd-form" onSubmit={handleSubmit} noValidate>
          <div className="smd-modal__body">
            {submitError && (
              <div className="smd-banner smd-banner--error smd-form__alert" role="alert">
                <div className="smd-banner__content">
                  <AlertCircle size={18} aria-hidden="true" />
                  <span>{submitError}</span>
                </div>
              </div>
            )}

            <div className="smd-field">
              <label htmlFor="student-name" className="smd-field__label">
                Full name <span className="smd-field__required">(required)</span>
              </label>
              <input
                ref={nameInputRef}
                id="student-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="e.g. Ada Lovelace"
                value={values.name}
                onChange={handleChange}
                disabled={isSubmitting}
                className={errors.name ? 'smd-input smd-input--error' : 'smd-input'}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'student-name-error' : undefined}
              />
              {errors.name && (
                <p id="student-name-error" className="smd-field__error" role="alert">
                  {errors.name}
                </p>
              )}
            </div>

            <div className="smd-field">
              <label htmlFor="student-email" className="smd-field__label">
                Email address <span className="smd-field__required">(required)</span>
              </label>
              <input
                ref={emailInputRef}
                id="student-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="e.g. ada@university.edu"
                value={values.email}
                onChange={handleChange}
                disabled={isSubmitting}
                className={errors.email ? 'smd-input smd-input--error' : 'smd-input'}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'student-email-error' : undefined}
              />
              {errors.email && (
                <p id="student-email-error" className="smd-field__error" role="alert">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="smd-field">
              <label htmlFor="student-department" className="smd-field__label">
                Department <span className="smd-field__required">(required)</span>
              </label>
              <input
                ref={departmentInputRef}
                id="student-department"
                name="department"
                type="text"
                placeholder="e.g., CSE-AI"
                value={values.department}
                onChange={handleChange}
                disabled={isSubmitting}
                className={errors.department ? 'smd-input smd-input--error' : 'smd-input'}
                aria-invalid={Boolean(errors.department)}
                aria-describedby={errors.department ? 'student-department-error' : undefined}
              />
              {errors.department && (
                <p id="student-department-error" className="smd-field__error" role="alert">
                  {errors.department}
                </p>
              )}
            </div>

            <div className="smd-form__grid">
              <div className="smd-field">
                <label htmlFor="student-phone" className="smd-field__label">
                  Phone number <span className="smd-field__optional">(optional)</span>
                </label>
                <input
                  ref={phoneInputRef}
                  id="student-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="e.g. 555-0142"
                  value={values.phone}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  className={errors.phone ? 'smd-input smd-input--error' : 'smd-input'}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? 'student-phone-error' : undefined}
                />
                {errors.phone && (
                  <p id="student-phone-error" className="smd-field__error" role="alert">
                    {errors.phone}
                  </p>
                )}
              </div>

              <div className="smd-field">
                <label htmlFor="student-username" className="smd-field__label">
                  Username <span className="smd-field__optional">(optional)</span>
                </label>
                <input
                  ref={usernameInputRef}
                  id="student-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder="e.g. alovelace"
                  value={values.username}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  className={errors.username ? 'smd-input smd-input--error' : 'smd-input'}
                  aria-invalid={Boolean(errors.username)}
                  aria-describedby={errors.username ? 'student-username-error' : undefined}
                />
                {errors.username && (
                  <p id="student-username-error" className="smd-field__error" role="alert">
                    {errors.username}
                  </p>
                )}
              </div>
            </div>

            <div className="smd-field">
              <label htmlFor="student-city" className="smd-field__label">
                City <span className="smd-field__optional">(optional)</span>
              </label>
              <input
                ref={cityInputRef}
                id="student-city"
                name="city"
                type="text"
                autoComplete="address-level2"
                placeholder="e.g. Krakow"
                value={values.city}
                onChange={handleChange}
                disabled={isSubmitting}
                className={errors.city ? 'smd-input smd-input--error' : 'smd-input'}
                aria-invalid={Boolean(errors.city)}
                aria-describedby={errors.city ? 'student-city-error' : undefined}
              />
              {errors.city && (
                <p id="student-city-error" className="smd-field__error" role="alert">
                  {errors.city}
                </p>
              )}
            </div>
          </div>

          <div className="smd-modal__footer">
            <button
              type="button"
              className="smd-btn smd-btn--secondary"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="smd-btn smd-btn--primary"
              disabled={isSubmitting}
            >
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
