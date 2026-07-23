const WEEKDAY_TO_NUMBER: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** Día (0=Dom...6=Sáb, igual que Postgres extract(dow)) y minutos desde medianoche, en la zona horaria dada. */
export function getLocalDayAndMinutes(timezone: string, at: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(at);

  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Sun";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");

  return { day: WEEKDAY_TO_NUMBER[weekday] ?? 0, minutes: (hour % 24) * 60 + minute };
}

export function getLocalDateString(timezone: string, at: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(at); // YYYY-MM-DD
}

export function timeToMinutes(value: string) {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}
