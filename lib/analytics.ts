import type { Data, Row, User } from "./types";

export type AnalyticsProps = { data: Data; user: User; navigate: (module: string) => void };
export type Filters = { department: string; employee: string; from: string; to: string };
export const initialFilters: Filters = { department: "", employee: "", from: "", to: "" };
export const bands = ["Outstanding", "Exceeds Expectations", "Meets Expectations", "Needs Improvement", "Unsatisfactory"];
export const bandColors = ["#183e74", "#447bd1", "#8db4e6", "#b4c8db", "#dfe5ed"];
export function numeric(value: unknown): number | null {
  if (value === "" || value == null) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
export function mean(values: unknown[]) {
  const numbers = values.map(numeric).filter((value): value is number => value !== null);
  return numbers.length ? numbers.reduce((a,b) => a+b, 0) / numbers.length : null;
}
export function percent(value: unknown) {
  const number = numeric(value);
  return number == null ? "—" : number.toLocaleString("en-US", { maximumFractionDigits: 1 }) + "%";
}
export function rating(score: number) {
  return bands[score >= 90 ? 0 : score >= 80 ? 1 : score >= 70 ? 2 : score >= 60 ? 3 : 4];
}
export function analytics(data: Data, filter: Filters) {
  const { department, employee, from, to } = filter;
  const employees = (data.employees || []).filter(r => (!department || r.departmentId === department) && (!employee || r.id === employee) && (!to || !r.joiningDate || r.joiningDate <= to));
  const byEmployee = new Map(employees.map(r => [r.id, r]));
  const departments = (data.departments || []).filter(r => (!department || department === r.id) && (!employee || byEmployee.get(employee)?.departmentId === r.id));
  const inScope = (r: Row) => (!department || (r.departmentId || byEmployee.get(r.employeeId)?.departmentId) === department) && (!employee || employee === r.employeeId);
  const inPeriod = (start?: string, end?: string) => (!from || !!end && end >= from) && (!to || !!start && start <= to);
  const reviews = (data.reviews || []).filter(r => inScope(r) && inPeriod(r.date,r.date)).sort((a,b) => String(b.date).localeCompare(String(a.date)));
  const finalized = reviews.filter(r => r.status === "Finalized");
  const latest = new Map<string,Row>();
  for (const review of finalized) if (!latest.has(review.employeeId) && numeric(review.score) !== null) latest.set(review.employeeId,review);
  const scores = employees.map(r => latest.get(r.id)?.score);
  const distribution = bands.map((name,i) => ({ name, color:bandColors[i], count:scores.filter(s => numeric(s) !== null && rating(Number(s)) === name).length }));
  const kpis = (data.kpis || []).filter(r => inScope(r) && inPeriod(r.startDate,r.endDate));
  const okrs = (data.okrs || []).filter(r => inScope(r) && inPeriod(r.startDate,r.dueDate));
  const departmentStats = departments.map(d => ({
    id:d.id,name:String(d.name),headcount:employees.filter(r => r.departmentId === d.id).length,
    performance:mean(employees.filter(r => r.departmentId === d.id).map(r => latest.get(r.id)?.score)),
    kpi:mean(kpis.filter(r => r.departmentId === d.id).map(r => r.achievement)),
    okr:mean(okrs.filter(r => r.departmentId === d.id).map(r => r.completion)),
  }));
  const months = [...new Set(finalized.map(r => String(r.date).slice(0,7)))].sort().map(month => {
    const group = finalized.filter(r => String(r.date).startsWith(month));
    return { month, label:new Date(month+"-15T12:00:00").toLocaleDateString("en-US",{month:"short"}), performance:mean(group.map(r => r.score)), kpi:mean(group.map(r => r.kpiScore)), okr:mean(group.map(r => r.okrScore)) };
  });
  return {employees,departments,byEmployee,reviews,finalized,latest,distribution,kpis,okrs,departmentStats,months,performance:mean(scores),inScope,inPeriod};
}
