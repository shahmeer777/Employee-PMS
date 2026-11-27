import { attendanceToday, isAttendanceWorkday, punctuality, type AttendanceRecord } from "./attendance";

type EmployeeInput = { id: string; joiningDate?: unknown };
export type ReviewInput = {
  id: string;
  employeeId?: unknown;
  date?: unknown;
  kpiScore?: unknown;
  okrScore?: unknown;
  behaviorScore?: unknown;
  kpiWeight?: unknown;
  okrWeight?: unknown;
  behaviorWeight?: unknown;
  breakdown?: unknown;
};

export const jobKpiWeight = 90;
export const attendanceKpiWeight = 10;
const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

function percentage(value: unknown) {
  if (typeof value !== "number" && !(typeof value === "string" && value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 100 ? number : null;
}

function rawJobScore(review: ReviewInput | undefined) {
  const saved = review?.breakdown;
  if (saved && typeof saved === "object" && "jobScore" in saved) return percentage(saved.jobScore);
  return percentage(review?.kpiScore);
}

/** Attendance policy uses daily attendance points, separate from the on-time arrival percentage. */
export function monthlyPerformance(
  employee: EmployeeInput, reviews: readonly ReviewInput[], records: readonly AttendanceRecord[],
  month: string, asOf = attendanceToday(),
) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new RangeError("Choose a valid month.");
  const prefix = month + "-";
  const review = reviews.filter(r => r.employeeId === employee.id && typeof r.date === "string" &&
    r.date.startsWith(prefix) && r.date.slice(0, 10) <= asOf)
    .sort((a,b) => String(b.date).localeCompare(String(a.date)))[0];

  const byDate = new Map(records.filter(r => r.employeeId === employee.id && r.date.startsWith(prefix)).map(r => [r.date, r]));
  let expectedDays = 0, recordedDays = 0, leaveDays = 0, missingCheckIns = 0, scoredDays = 0, attendancePoints = 0;
  for (let day = 1; day <= 31; day++) {
    const date = prefix + String(day).padStart(2, "0");
    if (date > asOf) break;
    if (typeof employee.joiningDate === "string" && date < employee.joiningDate || !isAttendanceWorkday(date)) continue;
    expectedDays++;
    const record = byDate.get(date);
    if (!record) continue;
    recordedDays++;
    if (record.status === "Sick leave" || record.status === "Casual leave") { leaveDays++; continue; }
    if (record.status === "Absent") { scoredDays++; continue; }
    const arrival = punctuality(record.checkIn);
    if (arrival === "Missing") { missingCheckIns++; continue; }
    scoredDays++;
    const dayCredit = record.status === "Half day" ? 0.5 : 1;
    attendancePoints += arrival === "Late" ? dayCredit * 0.9 : dayCredit;
  }
  const attendanceScore = scoredDays ? round(attendancePoints / scoredDays * 100) : null;
  const jobScore = rawJobScore(review), goalScore = percentage(review?.okrScore), behaviorScore = percentage(review?.behaviorScore);
  const combinedKpiScore = jobScore !== null && attendanceScore !== null
    ? round((jobScore * jobKpiWeight + attendanceScore * attendanceKpiWeight) / 100) : null;
  const kpiWeight = percentage(review?.kpiWeight), okrWeight = percentage(review?.okrWeight), behaviorWeight = percentage(review?.behaviorWeight);
  const components = [[combinedKpiScore, kpiWeight], [goalScore, okrWeight], [behaviorScore, behaviorWeight]];
  const weightsValid = kpiWeight !== null && okrWeight !== null && behaviorWeight !== null && round(kpiWeight + okrWeight + behaviorWeight) === 100;
  const estimatedOverallScore = weightsValid && components.every(([score,weight]) => weight === 0 || score !== null)
    ? round(components.reduce((sum,[score,weight]) => sum + (score ?? 0) * (weight ?? 0), 0) / 100) : null;
  return {
    reviewId: review?.id ?? null, jobScore, attendanceScore, combinedKpiScore, goalScore, behaviorScore,
    kpiWeight, okrWeight, behaviorWeight, estimatedOverallScore, expectedDays, recordedDays,
    unrecordedDays: expectedDays - recordedDays, leaveDays, missingCheckIns, scoredDays, attendancePoints: round(attendancePoints),
    coveragePercent: expectedDays ? round(recordedDays / expectedDays * 100) : null,
  };
}
