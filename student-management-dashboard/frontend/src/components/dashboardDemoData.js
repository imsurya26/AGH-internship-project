function demoDate(daysFromToday) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  return date.toISOString();
}

export const dashboardDemoData = {
  kpis: {
    activeStudents: 126,
    departments: 3,
    faculty: 12,
    avgAttendance: 91,
    pendingAssignments: 2,
    upcomingExams: 1,
  },
  charts: {
    departmentDistribution: [
      { name: 'Computer Science', count: 48 },
      { name: 'Data Science', count: 42 },
      { name: 'Electronics', count: 36 },
    ],
    attendanceDistribution: [
      { name: 'Present', value: 114 },
      { name: 'Late', value: 4 },
      { name: 'Excused', value: 3 },
      { name: 'Absent', value: 5 },
    ],
    subjectPerformance: [
      { name: 'Web Development', average: 86 },
      { name: 'Databases', average: 82 },
      { name: 'Digital Systems', average: 77 },
    ],
    attendanceTrend: [
      { label: 'Week 1', percentage: 88 },
      { label: 'Week 2', percentage: 90 },
      { label: 'Week 3', percentage: 92 },
      { label: 'Week 4', percentage: 94 },
    ],
  },
  insights: [
    {
      id: 'sample-attendance',
      severity: 'warning',
      title: 'Digital Systems lab attendance',
      metric: '72%',
      reason: 'Attendance for this sample lab fell below the 75% threshold.',
      action: 'Review the next lab session with the course instructor.',
    },
  ],
  recentAnnouncements: [
    {
      id: 'sample-lab-hours',
      title: 'Extra open lab hours',
      body: 'The campus lab is open Friday afternoon for assignment practice.',
      created_at: demoDate(-1),
    },
  ],
  upcomingDeadlines: [
    { id: 'sample-web', title: 'Responsive web layout', type: 'Assignment', date: demoDate(3) },
    { id: 'sample-sql', title: 'SQL query practice', type: 'Assignment', date: demoDate(6) },
    { id: 'sample-exam', title: 'Digital Systems quiz', type: 'Exam', date: demoDate(9) },
  ],
};
