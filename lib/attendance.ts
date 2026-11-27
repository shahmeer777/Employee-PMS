export const attendanceStatuses = ["Present", "Absent", "Half day", "Sick leave", "Casual leave"] as const;
export type AttendanceStatus = typeof attendanceStatuses[number];
export type AttendanceRecord = {
  employeeId: string;
  date: string;
  status: AttendanceStatus;
  checkIn: string | null;
};

export const attendanceLeaveAllowance = 10;
export const attendanceTimeZone = "Asia/Karachi";
export const attendanceShiftStart = "09:00";
export const attendanceGraceMinutes = 10;

export function attendanceToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: attendanceTimeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

export function isAttendanceWorkday(date: unknown): date is string {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const day = new Date(date + "T00:00:00Z");
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) return false;
  return day.getUTCDay() !== 0 && day.getUTCDay() !== 6;
}

export function isWorkedStatus(status: AttendanceStatus) {
  return status === "Present" || status === "Half day";
}

export function punctuality(checkIn: unknown): "On time" | "Late" | "Missing" {
  if (typeof checkIn !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(checkIn)) return "Missing";
  const [hours, minutes] = checkIn.split(":").map(Number);
  const [shiftHours, shiftMinutes] = attendanceShiftStart.split(":").map(Number);
  return hours * 60 + minutes <= shiftHours * 60 + shiftMinutes + attendanceGraceMinutes ? "On time" : "Late";
}

/** Summarize the daily records for one employee; a half day is one arrival and half a day worked. */
export function attendanceSummary(records: readonly AttendanceRecord[], year: number) {
  const totals = { workedDays: 0, presentDays: 0, halfDays: 0, absentDays: 0, sickUsed: 0, casualUsed: 0,
    onTime: 0, late: 0, missingCheckIns: 0 };
  const prefix = String(year) + "-";
  for (const record of records) {
    if (!record.date.startsWith(prefix)) continue;
    switch (record.status) {
      case "Absent": totals.absentDays++; break;
      case "Sick leave": totals.sickUsed++; break;
      case "Casual leave": totals.casualUsed++; break;
      case "Half day": totals.halfDays++; totals.workedDays += 0.5; break;
      case "Present": totals.presentDays++; totals.workedDays++; break;
    }
    if (isWorkedStatus(record.status)) {
      const arrival = punctuality(record.checkIn);
      if (arrival === "On time") totals.onTime++;
      else if (arrival === "Late") totals.late++;
      else totals.missingCheckIns++;
    }
  }
  const eligibleCheckIns = totals.onTime + totals.late;
  return { ...totals, eligibleCheckIns, punctualityPercent: eligibleCheckIns ? Math.round(totals.onTime / eligibleCheckIns * 10000) / 100 : null,
    sickRemaining: attendanceLeaveAllowance - totals.sickUsed, casualRemaining: attendanceLeaveAllowance - totals.casualUsed };
}
