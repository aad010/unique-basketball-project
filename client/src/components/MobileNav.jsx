import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { NBA_LINKS } from "../nbaLinks.js";

function navClass({ isActive }) {
  return `mobile-nav-link${isActive ? " active" : ""}`;
}

export default function MobileNav() {
  const [isOpen, setIsOpen] = useState(false);
  const [isNbaExpanded, setIsNbaExpanded] = useState(false);
  const location = useLocation();

  const isNbaRoute = NBA_LINKS.some((link) =>
    link.end ? location.pathname === link.to : location.pathname.startsWith(link.to)
  );

  // Close the menu automatically whenever the route changes, so it doesn't
  // stay open covering the new page after a link is tapped.
  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  // Auto-expand the NBA group when landing on one of its pages, so the
  // active sub-item isn't hidden behind a collapsed toggle.
  useEffect(() => {
    if (isNbaRoute) setIsNbaExpanded(true);
  }, [isNbaRoute]);

  return (
    <div className="mobile-nav">
      <button
        type="button"
        className="mobile-nav-toggle"
        aria-label={isOpen ? "Close menu" : "Open menu"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((v) => !v)}
      >
        <span />
        <span />
        <span />
      </button>

      {isOpen && (
        <nav className="mobile-nav-panel">
          <button
            type="button"
            className={`mobile-nav-link mobile-nav-group-toggle${isNbaRoute ? " active" : ""}`}
            aria-expanded={isNbaExpanded}
            onClick={() => setIsNbaExpanded((v) => !v)}
          >
            NBA
            <span className={`mobile-nav-chevron${isNbaExpanded ? " open" : ""}`} aria-hidden="true">
              ▾
            </span>
          </button>

          {isNbaExpanded && (
            <div className="mobile-nav-sublist">
              {NBA_LINKS.map((link) => (
                <NavLink key={link.to} to={link.to} end={link.end} className={navClass}>
                  {link.label}
                </NavLink>
              ))}
            </div>
          )}

          <NavLink
            to="/courts"
            className={({ isActive }) => `mobile-nav-link mobile-nav-link-separate${isActive ? " active" : ""}`}
          >
            Courts Near You
          </NavLink>
        </nav>
      )}
    </div>
  );
}
