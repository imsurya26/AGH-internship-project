import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  SearchX,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createStudent,
  deleteStudent,
  fetchStudentById,
  fetchStudents,
  updateStudent,
} from '../services/studentApi';
import SearchBar from './SearchBar';
import ViewToggle from './ViewToggle';
import StudentCard from './StudentCard';
import StudentList from './StudentList';
import StudentForm from './StudentForm';

function formatTimestamp(value) {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

function studentMatchesQuery(student, normalizedQuery) {
  const searchableFields = [
    student.name,
    student.email,
    student.department,
    student.username,
    student.city,
    student.phone,
    String(student.id),
  ];

  return searchableFields.some((field) =>
    String(field || '').toLowerCase().includes(normalizedQuery)
  );
}

export default function Dashboard() {
  const { profile, isAdmin, accessToken, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sessionExpired, setSessionExpired] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [studentToEdit, setStudentToEdit] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsStudentId, setDetailsStudentId] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  const confirmDeleteBtnRef = useRef(null);
  const detailsCloseBtnRef = useRef(null);
  const accessTokenRef = useRef(accessToken);
  const locationRef = useRef(location);
  const handlingUnauthorizedRef = useRef(false);

  const userId = profile?.id ?? null;
  const hasAccessToken = Boolean(accessToken);

  // Keep the latest access token and location in refs so silent refreshes do not flash the skeleton.
  useEffect(() => {
    accessTokenRef.current = accessToken;
  }, [accessToken]);

  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  const handleUnauthorizedResponse = useCallback(async () => {
    if (handlingUnauthorizedRef.current) {
      return;
    }
    handlingUnauthorizedRef.current = true;
    setSessionExpired(true);
    setError('Your session has expired. Please sign in again.');
    setIsFormOpen(false);
    setStudentToEdit(null);
    setStudentToDelete(null);
    setDetailsOpen(false);
    setDetailsStudentId(null);
    setSelectedStudent(null);

    try {
      await signOut();
    } catch {
      // Proceed to login even if remote sign-out fails for an expired token.
    }

    navigate('/login', {
      replace: true,
      state: {
        from: locationRef.current,
        message: 'Your session has expired. Please sign in again.',
      },
    });
  }, [navigate, signOut]);

  // Fetch students on initial mount, user change, token availability, or Retry/Reload.
  useEffect(() => {
    const controller = new AbortController();

    async function loadStudents() {
      setLoading(true);
      setError('');
      setSessionExpired(false);

      try {
        const loadedStudents = await fetchStudents({
          signal: controller.signal,
          accessToken: accessTokenRef.current,
        });
        if (controller.signal.aborted) {
          return;
        }
        setStudents(loadedStudents);
        setLoading(false);
      } catch (err) {
        if (controller.signal.aborted || (err && err.name === 'AbortError')) {
          return;
        }
        if (err?.status === 401) {
          setLoading(false);
          await handleUnauthorizedResponse();
          return;
        }
        setError(
          err?.message || 'Unable to load students. Check your connection and try again.'
        );
        setLoading(false);
      }
    }

    loadStudents();

    return () => {
      controller.abort();
    };
  }, [reloadToken, userId, hasAccessToken, handleUnauthorizedResponse]);

  // Fetch single student details when the View details modal opens.
  useEffect(() => {
    if (!detailsOpen || detailsStudentId === null) {
      return;
    }

    const controller = new AbortController();

    async function loadStudentDetails() {
      setDetailsLoading(true);
      setDetailsError('');

      try {
        const student = await fetchStudentById(detailsStudentId, {
          signal: controller.signal,
          accessToken: accessTokenRef.current,
        });
        if (controller.signal.aborted) {
          return;
        }
        setSelectedStudent(student);
        setDetailsLoading(false);
      } catch (err) {
        if (controller.signal.aborted || (err && err.name === 'AbortError')) {
          return;
        }
        if (err?.status === 401) {
          setDetailsLoading(false);
          await handleUnauthorizedResponse();
          return;
        }
        setSelectedStudent(null);
        setDetailsError(err?.message || 'Unable to load student details.');
        setDetailsLoading(false);
      }
    }

    loadStudentDetails();

    return () => {
      controller.abort();
    };
  }, [detailsOpen, detailsStudentId, handleUnauthorizedResponse]);

  // Auto-dismiss transient status banners after 4.5 seconds.
  useEffect(() => {
    if (!feedback) {
      return;
    }

    const timerId = setTimeout(() => {
      setFeedback(null);
    }, 4500);

    return () => {
      clearTimeout(timerId);
    };
  }, [feedback]);

  const deleteTargetId = studentToDelete?.id ?? null;

  // Focus the delete confirmation action only when the target student changes.
  useEffect(() => {
    if (deleteTargetId !== null) {
      confirmDeleteBtnRef.current?.focus();
    }
  }, [deleteTargetId]);

  // Allow Escape to close the delete dialog when a deletion is not pending.
  useEffect(() => {
    if (deleteTargetId === null) {
      return;
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !isDeleting) {
        setDeleteError('');
        setStudentToDelete(null);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [deleteTargetId, isDeleting]);

  // Focus the close button and allow Escape to close the View details modal.
  useEffect(() => {
    if (!detailsOpen) {
      return;
    }

    detailsCloseBtnRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setDetailsOpen(false);
        setDetailsStudentId(null);
        setSelectedStudent(null);
        setDetailsError('');
        setDetailsLoading(false);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [detailsOpen]);

  // Derived values computed directly from state on each render.
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredStudents = !normalizedQuery
    ? students
    : students.filter((student) => studentMatchesQuery(student, normalizedQuery));

  const cityCount = new Set(
    students.map((student) => (student.city || '').trim().toLowerCase()).filter(Boolean)
  ).size;

  const totalLabel = `${students.length} ${students.length === 1 ? 'student' : 'students'}`;
  const countText = normalizedQuery
    ? `Showing ${filteredStudents.length} of ${totalLabel}`
    : totalLabel;

  function handleRetry() {
    setError('');
    setReloadToken((prev) => prev + 1);
  }

  function handleOpenCreateForm() {
    if (!isAdmin) {
      return;
    }
    setStudentToEdit(null);
    setIsFormOpen(true);
  }

  function handleEditRequest(student) {
    if (!isAdmin) {
      return;
    }
    setStudentToEdit(student);
    setIsFormOpen(true);
  }

  function handleCloseForm() {
    if (isSubmitting) {
      return;
    }
    setIsFormOpen(false);
    setStudentToEdit(null);
  }

  async function handleSubmitStudent(payload) {
    if (!isAdmin) {
      return { ok: false, message: 'Administrator access is required.' };
    }

    setIsSubmitting(true);

    if (studentToEdit) {
      const targetStudent = studentToEdit;

      try {
        const updated = await updateStudent(targetStudent.id, payload, {
          accessToken: accessTokenRef.current,
        });

        setStudents((prev) =>
          prev.map((student) => (student.id === updated.id ? updated : student))
        );
        setIsFormOpen(false);
        setStudentToEdit(null);

        if (normalizedQuery && !studentMatchesQuery(updated, normalizedQuery)) {
          setSearchQuery('');
        }

        setFeedback({
          type: 'success',
          message: `Updated ${updated.name} (ID ${updated.id}).`,
        });

        return { ok: true };
      } catch (err) {
        if (err?.status === 401) {
          await handleUnauthorizedResponse();
          return { ok: false, message: 'Your session has expired. Please sign in again.' };
        }

        if (err?.status === 404) {
          setIsFormOpen(false);
          setStudentToEdit(null);
          setStudents((prev) => prev.filter((student) => student.id !== targetStudent.id));
          setReloadToken((prev) => prev + 1);
          setFeedback({
            type: 'error',
            message:
              err?.message ||
              `${targetStudent.name} (ID ${targetStudent.id}) was not found on the server.`,
          });
          return { ok: true };
        }

        if (err?.status === 409) {
          const conflictErrors =
            err?.errors && Object.keys(err.errors).length > 0
              ? err.errors
              : { email: err?.message || 'A student with this email already exists.' };
          return {
            ok: false,
            message: err?.message || 'A student with this email already exists.',
            errors: conflictErrors,
          };
        }

        return {
          ok: false,
          message: err?.message || 'Unable to update student. Please try again.',
          errors: err?.errors || {},
        };
      } finally {
        setIsSubmitting(false);
      }
    }

    try {
      const createdStudent = await createStudent(payload, {
        accessToken: accessTokenRef.current,
      });

      // Immutable prepend so the new student appears immediately at the top with server ID.
      setStudents((prev) => [createdStudent, ...prev]);
      setIsFormOpen(false);
      setStudentToEdit(null);

      if (normalizedQuery && !studentMatchesQuery(createdStudent, normalizedQuery)) {
        setSearchQuery('');
      }

      setFeedback({
        type: 'success',
        message: `Added ${createdStudent.name} (ID ${createdStudent.id}).`,
      });

      return { ok: true };
    } catch (err) {
      if (err?.status === 401) {
        await handleUnauthorizedResponse();
        return { ok: false, message: 'Your session has expired. Please sign in again.' };
      }

      const errors =
        err?.status === 409 && (!err?.errors || Object.keys(err.errors).length === 0)
          ? { email: err?.message || 'A student with this email already exists.' }
          : err?.errors || {};

      return {
        ok: false,
        message: err?.message || 'Unable to add student. Please try again.',
        errors,
      };
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleViewDetails(student) {
    setDetailsOpen(true);
    setDetailsStudentId(student.id);
    setSelectedStudent(null);
    setDetailsError('');
    setDetailsLoading(true);
  }

  function handleCloseDetails() {
    setDetailsOpen(false);
    setDetailsStudentId(null);
    setSelectedStudent(null);
    setDetailsError('');
    setDetailsLoading(false);
  }

  function handleRefreshDirectoryFromDetails() {
    handleCloseDetails();
    handleRetry();
  }

  function handleDeleteRequest(student) {
    if (!isAdmin) {
      return;
    }
    setDeleteError('');
    setStudentToDelete(student);
  }

  async function handleConfirmDelete() {
    if (!isAdmin || !studentToDelete || isDeleting) {
      return;
    }

    const targetStudent = studentToDelete;
    setIsDeleting(true);
    setDeleteError('');

    try {
      await deleteStudent(targetStudent.id, {
        accessToken: accessTokenRef.current,
      });
      setStudents((prev) => prev.filter((student) => student.id !== targetStudent.id));
      setStudentToDelete(null);
      setFeedback({
        type: 'success',
        message: `Removed ${targetStudent.name} from the directory.`,
      });
    } catch (err) {
      if (err?.status === 401) {
        await handleUnauthorizedResponse();
        return;
      }

      if (err?.status === 404) {
        setStudents((prev) => prev.filter((student) => student.id !== targetStudent.id));
        setStudentToDelete(null);
        setFeedback({
          type: 'error',
          message:
            err?.message ||
            `${targetStudent.name} (ID ${targetStudent.id}) was not found on the server.`,
        });
      } else {
        setDeleteError(err?.message || 'Unable to delete student. Please try again.');
      }
    } finally {
      setIsDeleting(false);
    }
  }

  function handleCancelDelete() {
    if (isDeleting) {
      return;
    }
    setDeleteError('');
    setStudentToDelete(null);
  }

  function renderDirectoryContent() {
    if (loading) {
      return (
        <div
          className="smd-skeleton-grid"
          role="status"
          aria-busy="true"
          aria-label="Loading students"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="smd-skeleton-card" aria-hidden="true">
              <div className="smd-card__header">
                <div className="smd-skeleton-avatar" />
                <div className="smd-card__identity">
                  <div className="smd-skeleton-line smd-skeleton-line--title" />
                  <div className="smd-skeleton-line smd-skeleton-line--short" />
                </div>
              </div>
              <div className="smd-skeleton-line" />
              <div className="smd-skeleton-line" />
              <div className="smd-skeleton-line smd-skeleton-line--short" />
            </div>
          ))}
          <span className="sr-only">Loading students…</span>
        </div>
      );
    }

    if (error) {
      return (
        <div className="smd-state" role="alert">
          <AlertCircle className="smd-state__icon" size={32} aria-hidden="true" />
          <h2 className="smd-state__title">
            {sessionExpired ? 'Session expired' : 'Could not load students'}
          </h2>
          <p className="smd-state__text">{error}</p>
          <div className="smd-state__actions">
            {sessionExpired ? (
              <button
                type="button"
                className="smd-btn smd-btn--primary"
                onClick={() => navigate('/login', { replace: true })}
              >
                Sign in
              </button>
            ) : (
              <button type="button" className="smd-btn smd-btn--primary" onClick={handleRetry}>
                <RefreshCw size={16} aria-hidden="true" />
                Retry
              </button>
            )}
          </div>
        </div>
      );
    }

    if (students.length === 0) {
      if (!isAdmin) {
        const linkedEmail = profile?.email?.trim() || 'your account';
        return (
          <div className="smd-state">
            <Users className="smd-state__icon" size={32} aria-hidden="true" />
            <h2 className="smd-state__title">No linked student record</h2>
            <p className="smd-state__text">
              {`No student record is linked to ${linkedEmail} yet. Ask an administrator to add or link your student email.`}
            </p>
            <div className="smd-state__actions">
              <button type="button" className="smd-btn smd-btn--secondary" onClick={handleRetry}>
                <RefreshCw size={16} aria-hidden="true" />
                Reload
              </button>
            </div>
          </div>
        );
      }

      return (
        <div className="smd-state">
          <Users className="smd-state__icon" size={32} aria-hidden="true" />
          <h2 className="smd-state__title">No students in directory</h2>
          <p className="smd-state__text">
            Add a student record or reload the directory from the database.
          </p>
          <div className="smd-state__actions">
            <button
              type="button"
              className="smd-btn smd-btn--primary"
              onClick={handleOpenCreateForm}
            >
              <UserPlus size={16} aria-hidden="true" />
              Add student
            </button>
            <button type="button" className="smd-btn smd-btn--secondary" onClick={handleRetry}>
              <RefreshCw size={16} aria-hidden="true" />
              Reload students
            </button>
          </div>
        </div>
      );
    }

    if (filteredStudents.length === 0) {
      return (
        <div className="smd-state">
          <SearchX className="smd-state__icon" size={32} aria-hidden="true" />
          <h2 className="smd-state__title">No matching students</h2>
          <p className="smd-state__text">
            No student records match &ldquo;{searchQuery.trim()}&rdquo;.
          </p>
          <div className="smd-state__actions">
            <button
              type="button"
              className="smd-btn smd-btn--secondary"
              onClick={() => setSearchQuery('')}
            >
              Clear search
            </button>
          </div>
        </div>
      );
    }

    if (viewMode === 'grid') {
      return (
        <div className="smd-grid">
          {/* Each StudentCard needs a stable unique key for reliable React reconciliation. */}
          {filteredStudents.map((student) => (
            <StudentCard
              key={student.id}
              student={student}
              canManage={isAdmin}
              onViewDetails={handleViewDetails}
              onEditRequest={isAdmin ? handleEditRequest : undefined}
              onDeleteRequest={isAdmin ? handleDeleteRequest : undefined}
            />
          ))}
        </div>
      );
    }

    return (
      <StudentList
        students={filteredStudents}
        canManage={isAdmin}
        onViewDetails={handleViewDetails}
        onEditRequest={isAdmin ? handleEditRequest : undefined}
        onDeleteRequest={isAdmin ? handleDeleteRequest : undefined}
      />
    );
  }

  return (
    <section id="dashboard" className="smd-dashboard">
      <div className="smd-header">
        <div className="smd-header__copy">
          <h1 className="smd-title">Student Management</h1>
          <p className="smd-subtitle">
            {isAdmin
              ? 'Browse, search, and manage student records persisted in Supabase PostgreSQL.'
              : 'Viewing your authorized student record.'}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            className="smd-btn smd-btn--primary"
            onClick={handleOpenCreateForm}
          >
            <UserPlus size={16} aria-hidden="true" />
            Add student
          </button>
        )}
      </div>

      <div className="smd-stats" aria-label="Directory summary">
        <div className="smd-stat">
          <span className="smd-stat__value">{students.length}</span>
          <span className="smd-stat__label">Total students</span>
        </div>
        <div className="smd-stat">
          <span className="smd-stat__value">{filteredStudents.length}</span>
          <span className="smd-stat__label">Matching search</span>
        </div>
        <div className="smd-stat">
          <span className="smd-stat__value">{cityCount}</span>
          <span className="smd-stat__label">Unique cities</span>
        </div>
      </div>

      {feedback && (
        <div
          className={`smd-banner smd-banner--${feedback.type}`}
          role="status"
          aria-live="polite"
        >
          <div className="smd-banner__content">
            {feedback.type === 'success' ? (
              <CheckCircle2 size={18} aria-hidden="true" />
            ) : (
              <AlertCircle size={18} aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            className="smd-banner__close"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="smd-toolbar">
        <div className="smd-toolbar__left">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            onClear={() => setSearchQuery('')}
          />
        </div>
        <div className="smd-toolbar__right">
          <span className="smd-toolbar__count" aria-live="polite">
            {countText}
          </span>
          <ViewToggle viewMode={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {renderDirectoryContent()}

      {isAdmin && (
        <StudentForm
          isOpen={isFormOpen}
          mode={studentToEdit ? 'edit' : 'create'}
          initialStudent={studentToEdit}
          existingStudents={students}
          onSubmitStudent={handleSubmitStudent}
          onCancel={handleCloseForm}
          isSubmitting={isSubmitting}
        />
      )}

      {detailsOpen && (
        <div
          className="smd-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseDetails();
            }
          }}
        >
          <div
            className="smd-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-details-title"
          >
            <div className="smd-modal__header">
              <h2 id="student-details-title" className="smd-modal__title">
                Student details
              </h2>
              <button
                ref={detailsCloseBtnRef}
                type="button"
                className="smd-modal__close"
                onClick={handleCloseDetails}
                aria-label="Close student details"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="smd-modal__body">
              {detailsLoading && (
                <p className="smd-modal__description" role="status">
                  Loading student details…
                </p>
              )}

              {!detailsLoading && detailsError && (
                <div className="smd-banner smd-banner--error" role="alert">
                  <div className="smd-banner__content">
                    <AlertCircle size={18} aria-hidden="true" />
                    <span>{detailsError}</span>
                  </div>
                </div>
              )}

              {!detailsLoading && !detailsError && selectedStudent && (
                <dl className="smd-detail-list">
                  <div className="smd-detail-row">
                    <dt className="smd-detail-term">ID</dt>
                    <dd className="smd-detail-value">{selectedStudent.id}</dd>
                  </div>
                  <div className="smd-detail-row">
                    <dt className="smd-detail-term">Full name</dt>
                    <dd className="smd-detail-value">{selectedStudent.name}</dd>
                  </div>
                  <div className="smd-detail-row">
                    <dt className="smd-detail-term">Email</dt>
                    <dd className="smd-detail-value">
                      {selectedStudent.email || (
                        <span className="smd-text-muted">Not provided</span>
                      )}
                    </dd>
                  </div>
                  <div className="smd-detail-row">
                    <dt className="smd-detail-term">Department</dt>
                    <dd className="smd-detail-value">
                      {selectedStudent.department || (
                        <span className="smd-text-muted">Not specified</span>
                      )}
                    </dd>
                  </div>
                  <div className="smd-detail-row">
                    <dt className="smd-detail-term">Phone</dt>
                    <dd className="smd-detail-value">
                      {selectedStudent.phone || (
                        <span className="smd-text-muted">Not provided</span>
                      )}
                    </dd>
                  </div>
                  <div className="smd-detail-row">
                    <dt className="smd-detail-term">Username</dt>
                    <dd className="smd-detail-value">
                      {selectedStudent.username ? (
                        `@${selectedStudent.username}`
                      ) : (
                        <span className="smd-text-muted">Not provided</span>
                      )}
                    </dd>
                  </div>
                  <div className="smd-detail-row">
                    <dt className="smd-detail-term">City</dt>
                    <dd className="smd-detail-value">
                      {selectedStudent.city || (
                        <span className="smd-text-muted">Not provided</span>
                      )}
                    </dd>
                  </div>
                  {selectedStudent.created_at && (
                    <div className="smd-detail-row">
                      <dt className="smd-detail-term">Created</dt>
                      <dd className="smd-detail-value">
                        {formatTimestamp(selectedStudent.created_at)}
                      </dd>
                    </div>
                  )}
                  {selectedStudent.updated_at && (
                    <div className="smd-detail-row">
                      <dt className="smd-detail-term">Updated</dt>
                      <dd className="smd-detail-value">
                        {formatTimestamp(selectedStudent.updated_at)}
                      </dd>
                    </div>
                  )}
                </dl>
              )}
            </div>

            <div className="smd-modal__footer">
              {!detailsLoading && detailsError && (
                <button
                  type="button"
                  className="smd-btn smd-btn--secondary"
                  onClick={handleRefreshDirectoryFromDetails}
                >
                  <RefreshCw size={16} aria-hidden="true" />
                  Refresh directory
                </button>
              )}
              <button
                type="button"
                className="smd-btn smd-btn--primary"
                onClick={handleCloseDetails}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {isAdmin && studentToDelete && (
        <div
          className="smd-modal-backdrop"
          onClick={(event) => {
            if (!isDeleting && event.target === event.currentTarget) {
              handleCancelDelete();
            }
          }}
        >
          <div
            className="smd-modal smd-modal--sm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-student-title"
          >
            <div className="smd-modal__header">
              <h2 id="delete-student-title" className="smd-modal__title">
                Delete student
              </h2>
              <button
                type="button"
                className="smd-modal__close"
                onClick={handleCancelDelete}
                disabled={isDeleting}
                aria-label="Close confirmation"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="smd-modal__body">
              {deleteError && (
                <div className="smd-banner smd-banner--error" role="alert">
                  <div className="smd-banner__content">
                    <AlertCircle size={18} aria-hidden="true" />
                    <span>{deleteError}</span>
                  </div>
                </div>
              )}
              <p className="smd-modal__description">
                Permanently delete {studentToDelete.name} (ID {studentToDelete.id}) from Supabase
                PostgreSQL? This cannot be undone.
              </p>
            </div>
            <div className="smd-modal__footer">
              <button
                type="button"
                className="smd-btn smd-btn--secondary"
                onClick={handleCancelDelete}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                ref={confirmDeleteBtnRef}
                type="button"
                className="smd-btn smd-btn--danger"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? 'Deleting…' : 'Delete student'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
