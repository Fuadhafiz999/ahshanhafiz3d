import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink, FileText, Eye, Sparkles } from 'lucide-react';
import { PortfolioWork } from '../types/portfolio';

interface CaseStudyModalProps {
  works: PortfolioWork[];
  activeIndex: number;
  isAdmin: boolean;
  onClose: () => void;
  onNavigate: (index: number) => void;
  onEditInDashboard: (workId: string) => void;
}

export const CaseStudyModal: React.FC<CaseStudyModalProps> = ({
  works,
  activeIndex,
  isAdmin,
  onClose,
  onNavigate,
  onEditInDashboard
}) => {
  const work = works[activeIndex];
  const [showRawView, setShowRawView] = useState(false);

  useEffect(() => {
    setShowRawView(false);
  }, [work?.id]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onNavigate((activeIndex - 1 + works.length) % works.length);
      if (e.key === 'ArrowRight') onNavigate((activeIndex + 1) % works.length);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeIndex, works.length, onClose, onNavigate]);

  if (!work) return null;

  const paddedIndex = String(activeIndex + 1).padStart(2, '0');
  const paddedTotal = String(works.length).padStart(2, '0');
  const hasDistinctRaw = Boolean(work.rawImage && work.rawImage !== work.image);
  const displayedSrc = showRawView && work.rawImage ? work.rawImage : work.image;

  return (
    <div className="case-modal" role="dialog" aria-modal="true" aria-label={work.title}>
      <div
        className="case-modal-ambient"
        style={{
          background: `radial-gradient(circle at 50% 35%, ${work.accentColor}2e 0%, rgba(15, 17, 21, 0.96) 66%)`
        }}
      />

      <div className="case-modal-topbar">
        <div className="case-counter">
          {paddedIndex} / {paddedTotal}
        </div>

        <div className="case-top-actions">
          <button
            type="button"
            className="hud-pill hud-pill-outline hud-pill-icon"
            onClick={() => onNavigate((activeIndex - 1 + works.length) % works.length)}
            aria-label="Previous work"
            title="Previous (←)"
          >
            <ArrowLeft size={14} />
          </button>
          <button
            type="button"
            className="hud-pill hud-pill-outline hud-pill-icon"
            onClick={() => onNavigate((activeIndex + 1) % works.length)}
            aria-label="Next work"
            title="Next (→)"
          >
            <ArrowRight size={14} />
          </button>
          <button
            type="button"
            className="hud-pill hud-pill-white"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>

      <div className="case-modal-body" key={work.id}>
        <div className="case-hero-frame">
          <img
            src={displayedSrc}
            alt={work.title}
            className={work.kind === 'certificate' || showRawView ? 'is-contain' : 'is-cover'}
          />
          {hasDistinctRaw && (
            <button
              type="button"
              className="case-view-toggle"
              onClick={() => setShowRawView((v) => !v)}
            >
              {showRawView ? <Sparkles size={13} /> : <Eye size={13} />}
              <span>{showRawView ? 'Showcase Art' : 'Real Screenshot'}</span>
            </button>
          )}
        </div>

        <div className="case-editorial-grid">
          <div className="case-meta-col">
            <h2 className="case-title">{work.title}</h2>
            <p className="case-subtitle">{work.subtitle}</p>

            {work.issuer && (
              <p className="case-issuer">
                {work.issuer}
                {work.credentialLevel ? ` · ${work.credentialLevel}` : ''}
                {work.credentialId ? ` · ID: ${work.credentialId}` : ''}
              </p>
            )}

            <div className="case-tags">
              {work.tags.map((tag) => (
                <span key={tag} className="case-tag-chip">
                  {tag}
                </span>
              ))}
            </div>

            <div className="case-links-row">
              {work.liveUrl && (
                <a
                  href={work.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hud-pill hud-pill-orange"
                >
                  <span>Live Demo</span>
                  <ExternalLink size={13} />
                </a>
              )}
              {work.pdfUrl && (
                <a
                  href={work.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hud-pill hud-pill-outline"
                >
                  <FileText size={13} />
                  <span>Open PDF</span>
                </a>
              )}
              {isAdmin && (
                <button
                  type="button"
                  className="hud-pill hud-pill-glass"
                  onClick={() => onEditInDashboard(work.id)}
                >
                  Edit Entry
                </button>
              )}
            </div>
          </div>

          <div className="case-story-col">
            {work.description.map((paragraph, idx) => (
              <p
                key={idx}
                className="case-story-paragraph"
                style={{ animationDelay: `${0.16 + idx * 0.14}s` }}
              >
                {paragraph}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
