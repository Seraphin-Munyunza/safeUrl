import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { removeTokens } from "../auth";
import { LOGOUT_URL } from "../config";
import "../navbar.css";

function Navbar() {
  // On a phone the links are hidden until the user presses the menu button
  const [menuOpen, setMenuOpen] = useState(false);

  const navigate = useNavigate();

  function closeMenu() {
    setMenuOpen(false);
  }

  async function handleLogout() {
    closeMenu();

    // Tell the backend to cancel the refresh token. The browser sends the cookie by itself.
    try {
      await fetch(LOGOUT_URL, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // If the server cannot be reached we still log out here
    }

    removeTokens();
    navigate("/login");
  }

  return (
    <nav className="topbar">
      <span className="topbar-brand">SafeURL</span>

      <button
        type="button"
        className="menu-btn"
        aria-label={menuOpen ? "Close the menu" : "Open the menu"}
        aria-expanded={menuOpen}
        aria-controls="topbar-links"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        {menuOpen ? (
          // A cross
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12" />
            <path d="M18 6L6 18" />
          </svg>
        ) : (
          // Three lines
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16" />
            <path d="M4 12h16" />
            <path d="M4 18h16" />
          </svg>
        )}
      </button>

      <div id="topbar-links" className={"topbar-links" + (menuOpen ? " open" : "")}>
        <Link to="/check" className="topbar-btn text-decoration-none" onClick={closeMenu}>
          Check links
        </Link>
        <Link to="/history" className="topbar-btn text-decoration-none" onClick={closeMenu}>
          History
        </Link>
        <Link to="/profile" className="topbar-btn text-decoration-none" onClick={closeMenu}>
          Profile
        </Link>
        <button className="topbar-btn" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </nav>
  );
}

export default Navbar;