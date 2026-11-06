/**
 * Shared CSV and Excel export utilities for CBCMP EIMS.
 * Guarantees strict formatting of "Material Register Serial Number",
 * preserving leading zeros (e.g., 001, 025), special characters, and preventing formula injection.
 */

/**
 * Format a serial number for Excel-compatible CSV output.
 * If purely numeric (e.g. "001", "025", "125") or starting with '0',
 * format as `="001"` so Microsoft Excel parses it strictly as text.
 */
export function formatSerialForExcel(serial: string | null | undefined): string {
  if (!serial || !serial.trim()) return '""';
  const clean = serial.trim();
  if (/^\d+$/.test(clean) || /^0/.test(clean)) {
    return `"=""${clean}"""`;
  }
  return escapeCsvCell(clean);
}

/**
 * Standard CSV row escaper.
 */
export function escapeCsvCell(value: any, isSerial = false): string {
  if (value === null || value === undefined) return '""';
  let str = String(value).trim();

  if (isSerial) {
    if (/^\d+$/.test(str) || /^0/.test(str)) {
      return `"=""${str}"""`;
    }
  } else {
    if (/^[=+\-@]/.test(str)) {
      str = "'" + str;
    }
  }

  str = str.replace(/"/g, '""');
  return `"${str}"`;
}
