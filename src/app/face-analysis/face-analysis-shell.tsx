"use client";

import { useState, type ReactNode } from "react";
import { GlobalNav } from "@/components/global-nav";

export function FaceAnalysisShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={`profile-layout${menuOpen ? " menu-open" : ""}`}>
      {menuOpen && (
        <button
          className="profile-sidebar-backdrop"
          type="button"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside className="profile-sidebar" aria-label="Trimmer">
        <div className="profile-brand">
          <p className="brand-name">Trimmer</p>
          <p className="profile-brand-kicker">Personal grooming</p>
        </div>
        <div id="profile-sidebar-nav">
          <GlobalNav variant="rail" />
        </div>
      </aside>

      <div className="profile-main">
        <header className="profile-mobile-bar">
          <div className="profile-brand">
            <p className="brand-name">Trimmer</p>
            <p className="profile-brand-kicker">Personal grooming</p>
          </div>
          <button
            className="secondary-button"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="profile-sidebar-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
