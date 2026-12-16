import type { Cell, Row } from "write-excel-file/browser";
import { saveBlob } from "./download";
import { toIsoDate } from "./format";

/** One column of a sheet: its header, width in characters and the value per item. */
export interface Column<T> {
  header: string;
  width: number;
  value: (item: T) => Cell;
}

export interface ExcelSheet {
  name: string;
  widths: number[];
  rows: Row[];
}

/** Text stays text: a value like "=1+1" is never run as a formula. Empty = empty cell. */
export const text = (value: string | null | undefined): Cell => (value ? { value, type: String } : null);

export const euros = (value: number | null | undefined): Cell =>
  value == null ? null : { value, type: Number, format: "€ #,##0.00" };

/** A YYYY-MM-DD day. Excel dates have no time zone; the library reads them as UTC, like `new Date` does here. */
export const day = (iso: string | null): Cell =>
  iso ? { value: new Date(iso.slice(0, 10)), type: Date, format: "dd/mm/yyyy" } : null;

/** An ISO time as its local day. */
export const localDay = (iso: string | null): Cell => (iso ? day(toIsoDate(new Date(iso))) : null);

export function sheet<T>(name: string, columns: Column<T>[], items: T[]): ExcelSheet {
  return {
    name,
    widths: columns.map((c) => c.width),
    rows: [
      columns.map((c): Cell => ({ value: c.header, type: String, fontWeight: "bold" })),
      ...items.map((item) => columns.map((c) => c.value(item))),
    ],
  };
}

/** The .xlsx file. The library is only loaded when someone exports. */
export async function toExcel(sheets: ExcelSheet[]): Promise<Blob> {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  return writeXlsxFile(
    sheets.map(({ name, widths, rows }) => ({
      sheet: name,
      data: rows,
      columns: widths.map((width) => ({ width })),
      stickyRowsCount: 1,
    })),
    { worker: false }, // small files; no need for a web worker
  ).toBlob();
}

export async function saveExcel(sheets: ExcelSheet[], filename: string): Promise<void> {
  saveBlob(await toExcel(sheets), filename);
}
