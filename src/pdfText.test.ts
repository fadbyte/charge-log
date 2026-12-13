import { describe, expect, it } from "vitest";
import { parseReceipt } from "./parseReceipt";
import { extractPdfText } from "./pdfText";

function pdf(bytes: Uint8Array, filter = ""): Uint8Array {
  const dict = `<< /Length ${bytes.length}${filter} >>`;
  const head = new TextEncoder().encode(`%PDF-1.4\n1 0 obj\n${dict}\nstream\n`);
  const tail = new TextEncoder().encode("\nendstream\nendobj\n%%EOF\n");
  const out = new Uint8Array(head.length + bytes.length + tail.length);
  out.set(head, 0);
  out.set(bytes, head.length);
  out.set(tail, head.length + bytes.length);
  return out;
}

describe("pdf text", () => {
  it("reads an uncompressed invoice and ignores a file that is not a pdf", async () => {
    const text = await extractPdfText(pdf(new TextEncoder().encode("BT (Tesla Supercharger 16.50 kWh S$11.22) Tj ET")));
    expect(text).toContain("16.50 kWh");
    expect(text).toContain("S$11.22");
    const parsed = parseReceipt(text);
    expect(parsed.provider).toBe("tesla");
    expect(parsed.kwh).toBeCloseTo(16.5, 2);
    expect(parsed.cost).toBeCloseTo(11.22, 2);
    expect(await extractPdfText(new TextEncoder().encode("not a pdf"))).toBe("");
  });

  it("inflates a FlateDecode stream when the runtime can", async () => {
    const deflated = new Uint8Array([
      120, 156, 115, 10, 81, 208, 240, 200, 207, 77, 85, 48, 52, 80, 200, 14, 207, 80, 8, 86, 49, 214, 51, 48, 208, 84, 8,
      201, 82, 112, 13, 1, 0, 112, 68, 7, 75,
    ]);
    const text = await extractPdfText(pdf(deflated, " /Filter /FlateDecode"));
    if (typeof DecompressionStream === "undefined") {
      expect(text).toBe("");
      return;
    }
    expect(text).toContain("10 kWh");
    expect(text).toContain("S$3.00");
  });
});
