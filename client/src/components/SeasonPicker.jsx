import { useEffect, useRef, useState } from "react";
import { allSeasons } from "../utils/seasons.js";

export default function SeasonPicker({ disabled, onPick, triggerLabel = "Jump to season…" }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function pick(season) {
    setIsOpen(false);
    onPick(season);
  }

  return (
    <div className="season-picker" ref={containerRef}>
      <button
        type="button"
        className="btn btn-ghost season-picker-trigger"
        disabled={disabled}
        onClick={() => setIsOpen((v) => !v)}
      >
        {disabled ? "Jumping…" : triggerLabel}
      </button>
      {isOpen && (
        <div className="season-picker-panel">
          {allSeasons().map((season) => (
            <button
              key={season}
              type="button"
              className="season-picker-option"
              onClick={() => pick(season)}
            >
              {season} season
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
