/**
 * Date utility helpers for Stock Movement & Ledger Auditing
 * Ensures robust handling of backdated DD-MM-YYYY date strings and local timezone operations.
 */

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseTransactionDate(input: string | Date | null | undefined): Date | null {
  if (!input) return null;
  if (input instanceof Date) {
    if (isNaN(input.getTime())) return null;
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate(), 0, 0, 0, 0));
  }

  const str = String(input).trim();
  if (!str) return null;

  let yyyy: number, mm: number, dd: number;

  if (/^\d{2}-\d{2}-\d{4}$/.test(str)) {
    const parts = str.split("-");
    dd = parseInt(parts[0], 10);
    mm = parseInt(parts[1], 10) - 1;
    yyyy = parseInt(parts[2], 10);
  } else if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const parts = str.substring(0, 10).split("-");
    yyyy = parseInt(parts[0], 10);
    mm = parseInt(parts[1], 10) - 1;
    dd = parseInt(parts[2], 10);
  } else {
    const parsed = new Date(str);
    if (isNaN(parsed.getTime())) {
      throw new Error(`Invalid transaction date format: ${str}`);
    }
    return new Date(Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 0, 0, 0, 0));
  }

  const dateObj = new Date(Date.UTC(yyyy, mm, dd, 0, 0, 0, 0));
  if (isNaN(dateObj.getTime())) {
    throw new Error(`Invalid transaction date: ${str}`);
  }
  return dateObj;
}

export function formatDDMMYYYY(date: Date | string | null | undefined, separator: string = "/"): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";

  // Extract UTC components so date doesn't drift due to timezone offset
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();

  return `${day}${separator}${month}${separator}${year}`;
}

export function isFutureDate(dateInput: string | Date): boolean {
  let dateStr = "";
  if (typeof dateInput === "string") {
    if (/^\d{2}-\d{2}-\d{4}$/.test(dateInput)) {
      const parts = dateInput.split("-");
      dateStr = `${parts[2]}-${parts[1]}-${parts[0]}`;
    } else {
      dateStr = dateInput.substring(0, 10);
    }
  } else if (dateInput instanceof Date) {
    const year = dateInput.getFullYear();
    const month = String(dateInput.getMonth() + 1).padStart(2, "0");
    const day = String(dateInput.getDate()).padStart(2, "0");
    dateStr = `${year}-${month}-${day}`;
  }

  const todayStr = getTodayDateString();
  return dateStr > todayStr;
}
