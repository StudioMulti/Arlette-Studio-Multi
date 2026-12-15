import { afterEach, expect, it, vi } from "vitest";
import { saveJson } from "./download";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("saveJson saves the data under the given name and frees the url afterwards", async () => {
  vi.useFakeTimers();
  const link = { href: "", download: "", click: vi.fn(), remove: vi.fn() };
  vi.stubGlobal("document", { createElement: () => link, body: { append: vi.fn() } });
  const create = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
  const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

  saveJson({ id: 5, contactName: "Zoë" }, "gegevens-bestelling-5.json");

  expect(link).toMatchObject({ href: "blob:x", download: "gegevens-bestelling-5.json" });
  expect(link.click).toHaveBeenCalledOnce();
  expect(link.remove).toHaveBeenCalledOnce();
  expect(JSON.parse(await (create.mock.calls[0][0] as Blob).text())).toEqual({ id: 5, contactName: "Zoë" });
  expect(revoke).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(revoke).toHaveBeenCalledWith("blob:x");
});
