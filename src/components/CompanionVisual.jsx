import React from 'react';

export const CompanionVisual = ({ state = 'idle', isFocusActive = false }) => {
  return (
    <div style={{
      position: 'relative',
      width: '100%',
      maxWidth: 320,
      borderRadius: 'var(--radius-lg)',
      overflow: 'hidden',
      border: '1px solid var(--border-sharp)',
      backgroundColor: 'var(--bg-surface)',
      boxShadow: '0 12px 30px rgba(0, 0, 0, 0.4)',
      transition: 'all var(--transition-spatial)'
    }}>
      {/* 3D Character Artwork Image */}
      <img
        src="/assets/companion_artwork.jpg"
        alt="StudyGrid Student & Study Companion"
        style={{
          width: '100%',
          height: 220,
          objectFit: 'cover',
          display: 'block',
          filter: isFocusActive ? 'contrast(1.1) brightness(0.9)' : 'none',
          transition: 'filter var(--transition-spatial)'
        }}
        onError={(e) => {
          // Subtle SVG architectural vector fallback if image asset is loading
          e.target.style.display = 'none';
        }}
      />

      <div style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--accent-amber)', textTransform: 'uppercase' }}>
            STUDY COMPANION
          </div>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>
            {isFocusActive ? 'Deep Focus Mode' : 'Calm Academic Preparation'}
          </div>
        </div>

        <div style={{
          width: 10,
          height: 10,
          borderRadius: '50%',
          backgroundColor: isFocusActive ? 'var(--accent-amber)' : 'var(--accent-teal)',
          boxShadow: `0 0 10px ${isFocusActive ? 'var(--accent-amber)' : 'var(--accent-teal)'}`
        }} />
      </div>
    </div>
  );
};
