import { useEffect, useState } from "react";
import { canSharePlaces, copyText, isNativePlatform, openExternal, sharePlace } from "../native";
import { mapsDirectionUrl } from "../places";

export interface PlaceSheetModel {
  shortName: string;
  brand: string;
  address: string;
}

export function PlaceSheet({ place, onClose }: { place: PlaceSheetModel; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const mapsUrl = mapsDirectionUrl(place.address);
  const canShare = canSharePlaces();
  const native = isNativePlatform();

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
    await sharePlace(place.shortName, place.address, mapsUrl);
  }

  async function copyAddress() {
    const wrote = await copyText(place.address);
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
          {native ? (
            <button type="button" className="btn btn-secondary" onClick={() => void openExternal(mapsUrl)}>
              Open in Google Maps
            </button>
          ) : (
            <a className="btn btn-secondary" href={mapsUrl} target="_blank" rel="noopener noreferrer">
              Open in Google Maps
            </a>
          )}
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
