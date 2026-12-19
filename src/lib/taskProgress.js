import { addDays, differenceInCalendarDays, parseISO } from "date-fns";

// Stored timestamps are UTC but may come without a zone marker.
const asUTC = (s) => new Date(/Z|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`);

// How much of a task's time has passed, from its created date to the end of its due day.
// Green for the first half, amber after that, red in the last two days; overdue is full and red.
// Done tasks and tasks without a due date get no fill (null).
export function taskProgress(task, now = new Date()) {
  if (task.status === "Done" || !task.due_date || !task.created_date) return null;
  const due = parseISO(task.due_date);
  const daysLeft = differenceInCalendarDays(due, now);
  if (daysLeft < 0) return { pct: 100, tone: "red", overdueDays: -daysLeft };
  const start = asUTC(task.created_date).getTime();
  const end = addDays(due, 1).getTime();
  const pct = Math.min(100, Math.max(0, ((now.getTime() - start) / Math.max(end - start, 1)) * 100));
  const tone = daysLeft <= 1 ? "red" : pct >= 50 ? "amber" : "green";
  return { pct, tone, overdueDays: 0 };
}