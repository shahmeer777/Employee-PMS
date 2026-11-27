import type { AttendanceRecord } from "../attendance";
import { employeeIdentity } from "./employee-identity";
import type { Data } from "./model";

const dayMs = 86_400_000;
const start = Date.UTC(2026, 5, 1); // Monday
const end = Date.UTC(2026, 10, 27);

function statusFor(employee: number, workday: number, last: boolean, profile: string): AttendanceRecord["status"] {
  // The last class exercise includes a department head's half day and a team lead's absence.
  if (last && profile === "On Leave") return employee % 2 ? "Sick leave" : "Casual leave";
  if (last && employee === 21) return "Half day";
  if (last && employee === 22) return "Absent";
  if (last && (employee === 1 || employee === 2)) return "Present";
  if ((workday + employee * 17) % 53 === 0) return "Sick leave";
  if ((workday + employee * 11) % 47 === 0) return "Casual leave";
  if ((workday + employee * 7) % 67 === 0) return "Absent";
  if ((workday + employee * 13) % 43 === 0) return "Half day";
  return "Present";
}

function arrival(employee: number, workday: number, last: boolean): string {
  const variation = employee * 31 + workday * 19 + (employee % 7) * (workday % 11);
  const late = last && employee === 2 || !(last && employee === 1) && variation % 8 === 0;
  const minutes = late ? 551 + variation % 37 : 518 + variation % 33;
  return String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
}

export function attendanceExamples(data: Data): AttendanceRecord[] {
  const staff = new Map((data.employees || []).map(employee => [employee.id, employee]));
  const marker = staff.get("NX-001");
  const identity = employeeIdentity(1);
  if (!data.settings?.some(s => s.id === "organization" && s.name === "Engro Holdings") ||
      marker?.name !== identity.name || marker?.email !== identity.email) return [];

  const result: AttendanceRecord[] = [];
  for (let number = 1; number <= 100; number++) {
    const id = "NX-" + String(number).padStart(3, "0");
    const employee = staff.get(id);
    const expected = employeeIdentity(number);
    if (!employee || employee.name !== expected.name || employee.email !== expected.email || !employee.joiningDate) continue;
    for (let time = start; time <= end; time += dayMs) {
      const offset = (time - start) / dayMs;
      const weekday = offset % 7;
      if (weekday >= 5) continue;
      const workday = Math.floor(offset / 7) * 5 + weekday;
      const date = new Date(time).toISOString().slice(0, 10);
      // Inactive classroom profiles have partial histories; no exit date is inferred.
      if (date < String(employee.joiningDate) || employee.status === "Inactive" && workday >= 84 + number % 25) continue;
      const status = statusFor(number, workday, time === end, String(employee.status));
      const checkIn = status === "Present" || status === "Half day" ? arrival(number, workday, time === end) : null;
      result.push({ employeeId: id, date, status, checkIn });
    }
  }
  return result;
}
