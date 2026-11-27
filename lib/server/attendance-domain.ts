import { attendanceLeaveAllowance, attendanceStatuses, attendanceToday, isAttendanceWorkday, isWorkedStatus, punctuality,
  type AttendanceRecord, type AttendanceStatus } from "../attendance";
import { team } from "./domain";
import { Failure, roles, type Data, type User } from "./model";

export function visibleAttendanceIds(user: User, data: Data): Set<string> {
  if (user.role === roles[0] || user.role === roles[1]) return new Set(data.employees.map(e => e.id));
  if (!roles.some(role => role === user.role) || !data.employees.some(e => e.id === user.employeeId)) return new Set();
  return team(data, user);
}

export function validateAttendanceEdit(input: unknown, user: User, data: Data, today = attendanceToday()): AttendanceRecord {
  if (user.role !== roles[0] && user.role !== roles[1]) throw new Failure("Only HR and super administrators can edit attendance.", 403);
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Failure("Send a daily attendance record.");
  const { employeeId, date, status, checkIn } = input as Record<string, unknown>;
  const employee = data.employees.find(e => e.id === employeeId);
  if (!employee) throw new Failure("Choose an employee.");
  if (!["Active", "On Leave"].includes(String(employee.status))) throw new Failure("Attendance can only be recorded for a current employee.");
  if (!isAttendanceWorkday(date)) throw new Failure("Choose a valid date from Monday to Friday.");
  if (date > today) throw new Failure("Choose today or an earlier date.");
  if (employee.joiningDate && date < String(employee.joiningDate)) throw new Failure("The date is before this employee joined.");
  if (!attendanceStatuses.some(s => s === status)) throw new Failure("Choose a valid attendance status.");
  const accepted = status as AttendanceStatus;
  if (isWorkedStatus(accepted)) {
    if (punctuality(checkIn) === "Missing") throw new Failure("Enter a check-in time in 24-hour HH:mm format.");
    return { employeeId: employee.id, date, status: accepted, checkIn: checkIn as string };
  }
  if (checkIn !== undefined && checkIn !== null && checkIn !== "") throw new Failure("Clear the check-in time for a day away from work.");
  return { employeeId: employee.id, date, status: accepted, checkIn: null };
}

/** Call inside the upsert transaction, with the employee's existing calendar-year records. */
export function checkLeaveLimit(next: AttendanceRecord, existing: readonly AttendanceRecord[]) {
  if (next.status !== "Casual leave" && next.status !== "Sick leave") return;
  const year = next.date.slice(0, 4);
  const otherDays = existing.filter(r => r.employeeId === next.employeeId && r.date !== next.date &&
    r.date.startsWith(year + "-") && r.status === next.status);
  if (otherDays.length >= attendanceLeaveAllowance)
    throw new Failure(`This employee has used all ${attendanceLeaveAllowance} days of ${next.status.toLowerCase()} for ${year}.`, 409);
}
