import React, { useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';

export const BackgroundCanvas = ({ isFocusActive, streakDays = 0 }) => {
  const canvasRef = useRef(null);
  const { theme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    // Particle nodes for atmospheric depth
    const particleCount = isFocusActive ? 25 : 45;
    const particles = Array.from({ length: particleCount }).map(() => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      size: Math.random() * 2 + 1,
      alpha: Math.random() * 0.4 + 0.1,
    }));

    let timeStep = 0;

    const render = () => {
      timeStep += 0.005;
      ctx.clearRect(0, 0, width, height);

      const isDark = theme === 'dark';

      // 1. Draw Subtle Time Horizon Grid Lines (Architectural Aesthetic)
      ctx.lineWidth = 1;
      const lineGap = 120;
      const numLines = Math.ceil(width / lineGap);

      for (let i = 0; i < numLines; i++) {
        const x = i * lineGap;
        ctx.strokeStyle = isDark 
          ? `rgba(30, 41, 59, ${0.15 + Math.sin(timeStep + i) * 0.05})` 
          : `rgba(203, 213, 225, ${0.25 + Math.sin(timeStep + i) * 0.05})`;

        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      // 2. Draw Moving Horizon Beam of Current Time
      const beamX = ((timeStep * 40) % (width + 300)) - 150;
      const beamGradient = ctx.createLinearGradient(beamX - 150, 0, beamX + 150, 0);

      if (isFocusActive) {
        // Warm Focus Amber Aura
        beamGradient.addColorStop(0, 'rgba(245, 158, 11, 0)');
        beamGradient.addColorStop(0.5, isDark ? 'rgba(245, 158, 11, 0.08)' : 'rgba(217, 119, 6, 0.06)');
        beamGradient.addColorStop(1, 'rgba(245, 158, 11, 0)');
      } else {
        // Deep Teal / Amber Horizon Beam
        beamGradient.addColorStop(0, 'rgba(20, 184, 166, 0)');
        beamGradient.addColorStop(0.5, isDark ? 'rgba(20, 184, 166, 0.06)' : 'rgba(13, 148, 136, 0.05)');
        beamGradient.addColorStop(1, 'rgba(20, 184, 166, 0)');
      }

      ctx.fillStyle = beamGradient;
      ctx.fillRect(beamX - 150, 0, 300, height);

      // 3. Draw Atmospheric Floating Momentum Nodes
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        ctx.fillStyle = isDark
          ? `rgba(245, 158, 11, ${p.alpha * (isFocusActive ? 0.8 : 0.4)})`
          : `rgba(217, 119, 6, ${p.alpha * (isFocusActive ? 0.6 : 0.3)})`;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, [theme, isFocusActive, streakDays]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 0,
        opacity: 0.9,
        transition: 'opacity 1s ease',
      }}
    />
  );
};
