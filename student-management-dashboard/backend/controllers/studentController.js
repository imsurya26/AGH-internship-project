const studentService = require('../services/studentService');

// Controllers stay thin: they read validated inputs, call the service layer,
// send the HTTP status code/JSON response, and forward errors to next(err).
// Explicit try/catch keeps async error forwarding clear for learners (Express 5 also catches rejections).

async function listStudents(req, res, next) {
  try {
    // Admins receive all records; students only receive records linked to their account.
    const students = await studentService.getStudentsForUser(req.user);
    return res.status(200).json(students);
  } catch (err) {
    return next(err);
  }
}

async function getStudent(req, res, next) {
  try {
    const student = await studentService.getStudentById(req.studentId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    // Enforce record-level access control (403) when a student requests someone else's ID.
    if (
      req.user.role !== 'admin' &&
      !studentService.isStudentOwnedByUser(student, req.user)
    ) {
      return res.status(403).json({ message: 'You can only view your own student record.' });
    }
    return res.status(200).json(student);
  } catch (err) {
    return next(err);
  }
}

async function addStudent(req, res, next) {
  try {
    const student = await studentService.createStudent(req.validatedStudent);
    return res.status(201).json({
      message: 'Student created successfully',
      student,
    });
  } catch (err) {
    return next(err);
  }
}

async function editStudent(req, res, next) {
  try {
    const student = await studentService.updateStudent(req.studentId, req.validatedStudent);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    return res.status(200).json({
      message: 'Student updated successfully',
      student,
    });
  } catch (err) {
    return next(err);
  }
}

async function removeStudent(req, res, next) {
  try {
    const student = await studentService.deleteStudent(req.studentId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    return res.status(200).json({
      message: 'Student deleted successfully',
      student,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listStudents,
  getStudent,
  addStudent,
  editStudent,
  removeStudent,
};
