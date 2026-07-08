import React, { useState, useEffect, useRef } from 'react';
import { Zap, Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import './Navbar.css';

const Navbar: React.FC = () => {
  const [activeSection, setActiveSection] = useState('home');
  const [isScrolled, setIsScrolled] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Cache section elements once — no need to re-query on every scroll
    const sectionIds = ['home', 'services', 'contact'] as const;
    const sectionElements: (HTMLElement | null)[] = sectionIds.map((id) =>
      document.getElementById(id)
    );

    let ticking = false;

    const handleScroll = () => {
      if (ticking) return; // Skip — already scheduled for this frame
      ticking = true;

      requestAnimationFrame(() => {
        setIsScrolled(window.scrollY > 10);

        for (let i = 0; i < sectionIds.length; i++) {
          const el = sectionElements[i];
          if (el) {
            const rect = el.getBoundingClientRect();
            if (rect.top <= 100 && rect.bottom >= 100) {
              setActiveSection(sectionIds[i]);
              break;
            }
          }
        }

        ticking = false;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleToggle = (_e: React.MouseEvent<HTMLButtonElement>) => {
    const btn = toggleRef.current;
    if (!btn) return;

    // Get button center relative to the viewport
    const rect = btn.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;

    // Overlay uses the DESTINATION theme color
    const goingDark = theme === 'light';
    const overlayColor = goingDark ? '#1a1a1a' : '#f5a623';

    // Create full-page wave overlay
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed;
      inset: 0;
      z-index: 9997;
      pointer-events: none;
      background: ${overlayColor};
      clip-path: circle(0px at ${x}px ${y}px);
      opacity: 1;
      transition: clip-path 0.45s cubic-bezier(0.4, 0, 0.2, 1);
    `;
    document.body.appendChild(overlay);

    // Force reflow, then expand the wave
    overlay.getBoundingClientRect();
    overlay.style.clipPath = `circle(150vmax at ${x}px ${y}px)`;

    // Switch theme midway through the wave
    setTimeout(() => {
      toggleTheme();
    }, 275);

    // Once wave fully covers screen, fade the overlay out to reveal new theme
    overlay.addEventListener('transitionend', (ev) => {
      if ((ev as TransitionEvent).propertyName !== 'clip-path') return;
      overlay.style.transition = 'opacity 0.35s ease';
      overlay.style.opacity = '0';
      overlay.addEventListener('transitionend', () => overlay.remove(), { once: true });
    }, { once: true });
  };

  return (
    <nav className={`navbar ${isScrolled ? 'navbar--scrolled' : ''}`}>
      <div className="navbar__inner">
        <div className="navbar__logo" onClick={() => scrollTo('home')}>
          <span className="navbar__logo-mono">Mono</span>
          <span className="navbar__logo-secure">Secure.</span>
        </div>

        <div className="navbar__links">
          {['home', 'services', 'contact'].map((section) => (
            <button
              key={section}
              className={`navbar__link ${activeSection === section ? 'navbar__link--active' : ''}`}
              onClick={() => scrollTo(section)}
            >
              {section.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="navbar__actions">
          <button className="navbar__cta" onClick={() => scrollTo('contact')}>
            <Zap size={13} strokeWidth={2.5} style={{ marginRight: 6, verticalAlign: 'middle' }} />
            START A PROJECT
          </button>

          <button
            ref={toggleRef}
            className="navbar__theme-toggle"
            onClick={handleToggle}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          >
            {theme === 'light' ? (
              <Moon size={16} strokeWidth={2.5} />
            ) : (
              <Sun size={16} strokeWidth={2.5} />
            )}
          </button>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;

