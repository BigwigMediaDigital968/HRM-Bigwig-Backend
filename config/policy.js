// Company rules for leave and salary. Change values here, not in services.
module.exports = {
  // 0 = Sunday ... 6 = Saturday
  WEEK_OFF_DAYS: [0],

  // Leaves added to the balance every month (including the joining month)
  MONTHLY_LEAVE_ACCRUAL: 1,

  // How far back an employee may apply for leave (calendar days)
  MAX_LEAVE_BACKDATE_DAYS: 30,

  // Longest single leave request (calendar days)
  MAX_LEAVE_SPAN_DAYS: 60,

  EMPLOYMENT_TYPES: ["FULL_TIME", "PROBATION", "INTERN", "CONTRACT"],

  // Attendance timings used until an admin saves their own from the panel.
  // Late after 10:45 and an 8h 30m day match the rules used so far.
  DEFAULT_ATTENDANCE_TIMINGS: {
    startTime: "10:30", // office start, IST
    endTime: "19:00", // office end, IST
    graceMinutes: 15, // buffer: check-in after start + buffer is late
    minWorkMinutes: 510, // checking out before this needs a reason
  },
};
