import React, { useState, useEffect } from 'react';
import { QUOTES } from '../data/quotes';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';

export const QuoteCarousel = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isFading, setIsFading] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;

    const timer = setInterval(() => {
      triggerNextQuote();
    }, 9000);

    return () => clearInterval(timer);
  }, [isPlaying, currentIndex]);

  const triggerNextQuote = () => {
    setIsFading(true);
    setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % QUOTES.length);
      setIsFading(false);
    }, 200);
  };

  const triggerPrevQuote = () => {
    setIsFading(true);
    setTimeout(() => {
      setCurrentIndex((prev) => (prev - 1 + QUOTES.length) % QUOTES.length);
      setIsFading(false);
    }, 200);
  };

  const currentQuote = QUOTES[currentIndex];

  return (
    <div style={{
      width: '100%',
      backgroundColor: 'var(--bg-surface)',
      borderBottom: '1px solid var(--border-subtle)',
      padding: '12px 36px',
      position: 'relative'
    }}>
      <div style={{
        maxWidth: 1400,
        margin: '0 auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16
      }}>
        {/* Quote Content Area (Multi-line wrapping enabled, ZERO text clipping) */}
        <div style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          opacity: isFading ? 0 : 1,
          transform: isFading ? 'translateY(2px)' : 'translateY(0)',
          transition: 'opacity 200ms ease, transform 200ms ease',
          flexWrap: 'wrap'
        }}>
          {/* Category Pill Tag */}
          <span style={{
            fontSize: 10,
            fontWeight: 800,
            color: 'var(--accent-amber)',
            backgroundColor: 'var(--accent-amber-subtle)',
            padding: '2px 8px',
            borderRadius: 'var(--radius-sm)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap'
          }}>
            {currentQuote.category}
          </span>

          <span style={{
            fontSize: 18,
            fontWeight: 700,
            color: 'var(--accent-amber)',
            lineHeight: 1,
            userSelect: 'none'
          }}>
            “
          </span>

          <p style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(14px, 1.4vw, 19px)',
            fontWeight: 600,
            color: 'var(--text-primary)',
            lineHeight: 1.4,
            margin: 0
          }}>
            {currentQuote.text}
          </p>

          <span style={{
            fontSize: 12,
            fontWeight: 700,
            fontFamily: 'var(--font-body)',
            color: 'var(--text-muted)',
            whiteSpace: 'nowrap',
            marginLeft: 4
          }}>
            — {currentQuote.author}
          </span>
        </div>

        {/* Small Unobtrusive Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          <button
            onClick={triggerPrevQuote}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: 4,
              display: 'flex',
              alignItems: 'center'
            }}
            title="Previous Quote"
          >
            <ChevronLeft size={16} />
          </button>

          <button
            onClick={() => setIsPlaying(!isPlaying)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--accent-amber)',
              cursor: 'pointer',
              padding: 4,
              display: 'flex',
              alignItems: 'center'
            }}
            title={isPlaying ? 'Pause Rotation' : 'Play Rotation'}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
          </button>

          <button
            onClick={triggerNextQuote}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: 4,
              display: 'flex',
              alignItems: 'center'
            }}
            title="Next Quote"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
