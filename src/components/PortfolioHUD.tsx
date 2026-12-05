import React from 'react';
import { LayoutGrid, SlidersHorizontal, Instagram, Linkedin, Globe, Figma, Github } from 'lucide-react';
import { PortfolioData, SocialLink } from '../types/portfolio';
import { ScenePhase } from './ThreeGalleryScene';

interface PortfolioHUDProps {
  data: PortfolioData;
  phase: ScenePhase;
  isAdmin: boolean;
  onReplayIntro: () => void;
  onEnterArena: () => void;
  onOpenAbout: () => void;
  onOpenContact: () => void;
  onOpenAllWorks: () => void;
  onOpenDashboard: () => void;
}

function renderSocialIcon(icon: SocialLink['icon']) {
  switch (icon) {
    case 'instagram':
      return <Instagram size={14} strokeWidth={2} />;
    case 'linkedin':
      return <Linkedin size={14} strokeWidth={2} />;
    case 'figma':
      return <Figma size={14} strokeWidth={2} />;
    case 'github':
      return <Github size={14} strokeWidth={2} />;
    default:
      return <Globe size={14} strokeWidth={2} />;
  }
}

export const PortfolioHUD: React.FC<PortfolioHUDProps> = ({
  data,
  phase,
  isAdmin,
  onReplayIntro,
  onEnterArena,
  onOpenAbout,
  onOpenContact,
  onOpenAllWorks,
  onOpenDashboard
}) => {
  const { profile, socials } = data;
  const topSocials = socials.filter((s) => s.showInTopBar !== false).slice(0, 2);
  const firstSocial = topSocials[0];
  const secondSocial = topSocials[1];

  return (
    <>
      {/* Stage 1 Warm Radial Glow + Concentric Center Typography & Micro-Captions */}
      <div className={`intro-overlay ${phase === 'intro' ? 'is-visible' : 'is-hidden'}`}>
        <div className="intro-radial-glow" />

        <div className="intro-side-caption intro-side-left">
          <span className="intro-side-rule" />
          <p>{profile.leftCaption}</p>
        </div>

        <button
          type="button"
          className="intro-center-copy"
          onClick={onEnterArena}
          aria-label="Enter 3D portfolio gallery"
        >
          <h1>
            <span>{profile.introLine1Prefix} </span>
            <em className="serif-italic">{profile.introLine1Italic}</em>
            <br />
            <span>{profile.introLine2Prefix} </span>
            <em className="serif-italic">{profile.introLine2Italic}</em>
            {profile.introLine2Suffix ? <span> {profile.introLine2Suffix}</span> : null}
          </h1>
        </button>

        <span className="intro-enter-hint">Scroll or click to enter</span>

        <div className="intro-side-caption intro-side-right">
          <span className="intro-side-rule" />
          <p>{profile.rightCaption}</p>
        </div>
      </div>

      {/* Persistent Floating Top & Bottom Chrome matching the video */}
      <header className="hud-top">
        <button
          type="button"
          className="hud-brand"
          onClick={onReplayIntro}
          title="Replay orbital intro"
        >
          {profile.brandMark}
        </button>

        <nav className="hud-actions" aria-label="Portfolio controls">
          {firstSocial && (
            <a
              className="hud-pill hud-pill-outline"
              href={firstSocial.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {renderSocialIcon(firstSocial.icon)}
              <span>{firstSocial.label}</span>
            </a>
          )}

          {secondSocial && (
            <a
              className="hud-pill hud-pill-outline hud-pill-icon"
              href={secondSocial.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={secondSocial.label}
              title={secondSocial.label}
            >
              {renderSocialIcon(secondSocial.icon)}
            </a>
          )}

          <button
            type="button"
            className="hud-pill hud-pill-orange"
            onClick={onOpenContact}
          >
            Let&apos;s talk
          </button>

          <button
            type="button"
            className="hud-pill hud-pill-white"
            onClick={onOpenAbout}
          >
            About
          </button>
        </nav>
      </header>

      {isAdmin && (
        <div className="hud-bottom-left">
          <button
            type="button"
            className="hud-pill hud-pill-glass"
            onClick={onOpenDashboard}
            title="Open Protected Studio Dashboard"
          >
            <SlidersHorizontal size={13} strokeWidth={2} />
            <span>Dashboard</span>
          </button>
        </div>
      )}

      <div className="hud-bottom-right">
        <button
          type="button"
          className="hud-pill hud-pill-glass"
          onClick={onOpenAllWorks}
        >
          <LayoutGrid size={13} strokeWidth={2} />
          <span>All works</span>
        </button>
      </div>
    </>
  );
};
