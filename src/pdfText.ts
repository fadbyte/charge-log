const LATIN1 = "latin1";

/** Pull visible text from a PDF. Empty when the file is not a PDF or has no text layer. */
export async function extractPdfText(data: Uint8Array): Promise<string> {
  if (data.length < 5 || decode(data.subarray(0, 5)) !== "%PDF-") return "";
  const raw = decode(data);
  const chunks: string[] = [];
  const marker = /stream\r?\n/g;
  let match: RegExpExecArray | null;
  while ((match = marker.exec(raw))) {
    const start = match.index + match[0].length;
    const end = raw.indexOf("endstream", start);
    if (end < 0) break;
    let bytes = data.subarray(start, end);
    if (bytes.length > 0 && bytes[bytes.length - 1] === 0x0a) bytes = bytes.subarray(0, bytes.length - 1);
    if (bytes.length > 0 && bytes[bytes.length - 1] === 0x0d) bytes = bytes.subarray(0, bytes.length - 1);
    const dict = raw.slice(Math.max(0, match.index - 400), match.index);
    let text = "";
    if (dict.includes("/FlateDecode")) text = await inflate(bytes);
    else if (dict.includes("/Filter")) continue;
    else text = decode(bytes);
    const pulled = stringsFromContent(text);
    if (pulled) chunks.push(pulled);
  }
  return chunks.join("\n").replace(/[ \t]{2,}/g, " ").trim();
}

function decode(bytes: Uint8Array): string {
  return new TextDecoder(LATIN1).decode(bytes);
}

async function inflate(bytes: Uint8Array): Promise<string> {
  if (typeof DecompressionStream === "undefined") return "";
  const copy = new Uint8Array(bytes);
  for (const format of ["deflate", "deflate-raw"] as const) {
    try {
      const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream(format));
      const inflated = new Uint8Array(await new Response(stream).arrayBuffer());
      return decode(inflated);
    } catch {
      // Try the other deflate framing. PDF FlateDecode is zlib; some files are raw.
    }
  }
  return "";
}

function stringsFromContent(content: string): string {
  const parts: string[] = [];
  const pattern = /\((?:\\.|[^\\)])*\)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(content))) {
    const text = maybeUtf16(unescapePdf(match[0].slice(1, -1))).replace(/\s+/g, " ").trim();
    if (text) parts.push(text);
  }
  return parts.join(" ");
}

function unescapePdf(value: string): string {
  let out = "";
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char !== "\\") {
      out += char;
      continue;
    }
    const next = value[(index += 1)];
    if (next == null) break;
    if (next === "n") out += "\n";
    else if (next === "r") out += "\r";
    else if (next === "t") out += "\t";
    else if (next === "b") out += "\b";
    else if (next === "f") out += "\f";
    else if (next >= "0" && next <= "7") {
      let octal = next;
      for (let extra = 0; extra < 2; extra += 1) {
        const digit = value[index + 1];
        if (digit == null || digit < "0" || digit > "7") break;
        octal += digit;
        index += 1;
      }
      out += String.fromCharCode(Number.parseInt(octal, 8));
    } else out += next;
  }
  return out;
}

function maybeUtf16(text: string): string {
  if (text.length < 2 || text.charCodeAt(0) !== 0xfe || text.charCodeAt(1) !== 0xff) return text;
  let out = "";
  for (let index = 2; index + 1 < text.length; index += 2) {
    out += String.fromCharCode((text.charCodeAt(index) << 8) | text.charCodeAt(index + 1));
  }
  return out;
}
