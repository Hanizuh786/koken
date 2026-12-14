// Preliminary capacity estimate. Pure arithmetic from administrator-set factory data.
// This function makes no promise: every result is labelled preliminary until operations review it.

export type CapacityConfig = {
  lines: number;
  unitsPerLinePerDay: number;
  efficiencyPct: number;
  workingDaysPerWeek: number;
  maintenanceDays: number;
  inspectionDays: number;
};

export type CapacityResult = {
  productionDays: number;
  calendarDays: number;
  dailyCapacity: number;
  utilizationPct: number;
  earliestStart: Date | null;
  earliestEnd: Date | null;
  assumptions: string[];
};

export class CapacityError extends Error {}

const DAY = 24 * 60 * 60 * 1000;

function nextWorkingDay(from: Date, workingDaysPerWeek: number): Date {
  const day = new Date(from.getTime());
  // 0 = Sunday. A 6-day week rests on Sunday; a 5-day week rests on Saturday and Sunday.
  for (let i = 0; i < 7; i += 1) {
    const weekday = day.getUTCDay();
    const isRest = workingDaysPerWeek >= 7 ? false : workingDaysPerWeek === 6 ? weekday === 0 : weekday === 0 || weekday === 6;
    if (!isRest) return day;
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return day;
}

export function estimateCapacity(config: CapacityConfig, volume: number, startDate?: Date | null): CapacityResult {
  const { lines, unitsPerLinePerDay, efficiencyPct, workingDaysPerWeek, maintenanceDays, inspectionDays } = config;

  if (!Number.isFinite(volume) || volume < 1) throw new CapacityError("Volume must be a whole number of at least 1.");
  if (!Number.isInteger(lines) || lines < 1) throw new CapacityError("At least one production line is needed.");
  if (!Number.isInteger(unitsPerLinePerDay) || unitsPerLinePerDay < 1) throw new CapacityError("Units per line per day must be at least 1.");
  if (efficiencyPct < 1 || efficiencyPct > 100) throw new CapacityError("Efficiency must be between 1 and 100 percent.");
  if (workingDaysPerWeek < 1 || workingDaysPerWeek > 7 || !Number.isInteger(workingDaysPerWeek)) throw new CapacityError("Working days per week must be 1 to 7.");
  if (maintenanceDays < 0 || inspectionDays < 0) throw new CapacityError("Maintenance and inspection days cannot be negative.");

  const dailyCapacity = lines * unitsPerLinePerDay * (efficiencyPct / 100);
  const productionDays = Math.ceil(volume / dailyCapacity);
  const calendarDays = productionDays + maintenanceDays + inspectionDays;
  const utilizationPct = Math.round((volume / (dailyCapacity * productionDays)) * 1000) / 10;
  const start = startDate ? nextWorkingDay(startDate, workingDaysPerWeek) : null;
  const end = start ? new Date(start.getTime() + (calendarDays - 1) * DAY) : null;

  return {
    productionDays,
    calendarDays,
    dailyCapacity: Math.round(dailyCapacity),
    utilizationPct,
    earliestStart: start,
    earliestEnd: end,
    assumptions: [
      "Preliminary estimate only. Operations must confirm it before any date is offered.",
      `Assumes ${lines} line(s) at ${unitsPerLinePerDay} units per line per day and ${efficiencyPct}% efficiency.`,
      `Adds ${maintenanceDays} planned maintenance day(s) and ${inspectionDays} quality inspection day(s).`,
      "Excludes raw material lead time, artwork approval, labelling checks and shipping.",
      "A single product runs on the lines for the whole period; changeovers are not included.",
    ],
  };
}
