import { useEffect, useState } from "react";
import { mapsDirectionUrl } from "../places";

export interface PlaceSheetModel {
  shortName: string;
  brand: string;
  address: string;
}

export function PlaceSheet({ place, onClose }: { place: PlaceSheetModel; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const mapsUrl = mapsDirectionUrl(place.address);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function sendToTesla() {
    if (!canShare) return;
    try {
      await navigator.share({ title: place.shortName, text: place.address, url: mapsUrl });
    } catch (error) {
      if (isAbort(error)) return;
    }
  }

  async function copyAddress() {
    const wrote = await writeClipboard(place.address);
    if (wrote) setCopied(true);
  }

  return (
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <div
        className="sheet place-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="place-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="place-head">
          <h2 id="place-title">{place.shortName}</h2>
          <button type="button" className="place-close" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="place-brand">{place.brand}</p>
        <p className="place-address">{place.address}</p>
        <div className="place-actions">
          <a className="btn btn-secondary" href={mapsUrl} target="_blank" rel="noopener noreferrer">
            Open in Google Maps
          </a>
          {canShare && (
            <button type="button" className="btn btn-secondary" onClick={() => void sendToTesla()}>
              Send to Tesla
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={() => void copyAddress()}>
            Copy address
          </button>
        </div>
      </div>
      {copied && (
        <div className="toast place-toast" role="status">
          Copied
        </div>
      )}
    </div>
  );
}

function isAbort(error: unknown): boolean {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the textarea path.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "0";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    const wrote = document.execCommand("copy");
    area.remove();
    return wrote;
  } catch {
    return false;
  }
}
