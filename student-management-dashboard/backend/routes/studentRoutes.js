const express = require('express');
const {
  listStudents,
  getStudent,
  addStudent,
  editStudent,
  removeStudent,
} = require('../controllers/studentController');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  validateStudentId,
  validateStudentBody,
} = require('../middleware/validateStudent');

// express.Router() groups related /students endpoints into a modular router
// that server.js mounts with app.use('/students', studentRoutes).
// Middleware runs left-to-right: authentication -> role check -> input validation -> controller.
const router = express.Router();

// GET /students -> 200 OK (admins see all records; students see only their own)
router.get('/', requireAuth, listStudents);

// GET /students/:id -> validates req.params.id and enforces ownership for students
router.get('/:id', requireAuth, validateStudentId, getStudent);

// POST /students -> admin only; validates and whitelists req.body before inserting a student
router.post('/', requireAuth, requireRole('admin'), validateStudentBody, addStudent);

// PUT /students/:id -> admin only; validates both :id and req.body before updating a student
router.put(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validateStudentId,
  validateStudentBody,
  editStudent
);

// DELETE /students/:id -> admin only; validates req.params.id before deleting a student
router.delete('/:id', requireAuth, requireRole('admin'), validateStudentId, removeStudent);

module.exports = router;
