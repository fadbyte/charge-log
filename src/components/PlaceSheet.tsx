import { useEffect, useState } from "react";
import { canSharePlaces, copyText, isNativePlatform, openExternal, sharePlace } from "../native";
import { mapsDirectionUrl } from "../places";

export interface PlaceSheetModel {
  shortName: string;
  brand: string;
  address: string;
}

export function PlaceSheet({
  place,
  onClose,
  onRename,
}: {
  place: PlaceSheetModel;
  onClose: () => void;
  onRename?: (shortName: string, updateAll: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(place.shortName);
  const [updateAll, setUpdateAll] = useState(true);
  const destination = place.address.trim() || place.shortName;
  const mapsUrl = mapsDirectionUrl(destination);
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

  async function shareLocation() {
    if (canSharePlaces()) {
      await sharePlace(place.shortName, destination, mapsUrl);
      return;
    }
    const wrote = await copyText([place.shortName, destination, mapsUrl].filter(Boolean).join("\n"));
    if (wrote) setCopied(true);
  }

  async function copyAddress() {
    const wrote = await copyText(destination);
    if (wrote) setCopied(true);
  }

  function saveRename() {
    const next = draftName.trim();
    if (!next || !onRename) return;
    onRename(next, updateAll);
    setRenaming(false);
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
        {place.address.trim() && place.address.trim() !== place.shortName ? (
          <p className="place-address">{place.address}</p>
        ) : null}
        {onRename && (
          <div className="place-rename">
            {renaming ? (
              <>
                <label className="place-rename-label" htmlFor="place-short-name">
                  Short name
                </label>
                <input
                  id="place-short-name"
                  className="place-rename-input"
                  value={draftName}
                  maxLength={80}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="words"
                  spellCheck={false}
                  onChange={(event) => setDraftName(event.target.value)}
                />
                <label className="place-rename-all">
                  <input
                    type="checkbox"
                    checked={updateAll}
                    onChange={(event) => setUpdateAll(event.target.checked)}
                  />
                  Update all past logs at this place
                </label>
                <button type="button" className="btn btn-secondary" onClick={saveRename}>
                  Save short name
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={() => setRenaming(true)}>
                Rename place
              </button>
            )}
          </div>
        )}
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
          <button type="button" className="btn btn-secondary" onClick={() => void shareLocation()}>
            Share location
          </button>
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
