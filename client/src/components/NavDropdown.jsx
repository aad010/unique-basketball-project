import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";

export default function NavDropdown({ label, to, end, items }) {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();

  const isActive =
    (to !== undefined && location.pathname === to) ||
    items.some((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    );

  return (
    <div
      className={`nav-dropdown${isOpen ? " open" : ""}`}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
    >
      <NavLink
        to={to}
        end={end}
        className={() => `nav-dropdown-trigger${isActive ? " active" : ""}`}
        onClick={() => setIsOpen(false)}
      >
        {label}
      </NavLink>
      {isOpen && (
        <div className="nav-dropdown-panel">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-dropdown-option${isActive ? " active" : ""}`}
              onClick={() => setIsOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}
