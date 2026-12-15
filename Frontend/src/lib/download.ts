/** Lets the browser save `data` as a formatted JSON file. */
export function saveJson(data: unknown, filename: string): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Not right away: some browsers only start reading the file after the click has been handled
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
