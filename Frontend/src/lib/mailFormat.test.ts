import { describe, expect, it } from "vitest";
import { bodyToHtml } from "./mailFormat";

describe("bodyToHtml", () => {
  it("makes one block per line with headings and inline styles", () => {
    expect(bodyToHtml("## Dag {klant}\n\nUw **buggy** is *klaar* \\* <x>")).toBe(
      "<h2>Dag {klant}</h2><div><br></div><div>Uw <b>buggy</b> is <i>klaar</i> * &lt;x&gt;</div>",
    );
  });

  it("reads *** after italic as italic end, bold start", () => {
    expect(bodyToHtml("*a***b**")).toBe("<div><i>a</i><b>b</b></div>");
  });
});
