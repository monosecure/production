import React, { useEffect } from 'react';
import Lenis from 'lenis';
import { initPerformanceMonitor } from './lib/deviceCapability';
import { ThemeProvider } from './context/ThemeContext';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Marquee from './components/Marquee';
import Services from './components/Services';
import Contact from './components/Contact';
import Footer from './components/Footer';
import CustomCursor from './components/CustomCursor';
import './App.css';

const App: React.FC = () => {
  useEffect(() => {
    const lenis = new Lenis();

    function raf(time: number) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }

    requestAnimationFrame(raf);

    return () => {
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    /* ── Performance Monitor (FPS check) ──────────────── */
    initPerformanceMonitor();

    /* ── IntersectionObserver: pause wave animation when off-screen ── */
    // Only relevant for capable devices — low-power already has animation: none
    const waveSections = document.querySelectorAll<HTMLElement>('.hero, .services, .contact');

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.remove('wave-offscreen');
          } else {
            entry.target.classList.add('wave-offscreen');
          }
        }
      },
      { threshold: 0 } // fire as soon as any pixel enters/exits
    );

    waveSections.forEach((section) => observer.observe(section));

    return () => {
      observer.disconnect();
    };
  }, []);


  return (
    <ThemeProvider>
      <CustomCursor />
      <Navbar />
      <main>
        <Hero />
        <Marquee />
        <Services />
        <Marquee variant="square-dots" />
        <Contact />
      </main>
      <Footer />
    </ThemeProvider>
  );
};

export default App;
