import React, { useState } from 'react';
import {
  X,
  Download,
  ExternalLink,
  Mail,
  Phone,
  MapPin,
  Copy,
  Check,
  Award,
  Briefcase,
  GraduationCap,
  SlidersHorizontal,
  Send,
  Camera,
  Palette
} from 'lucide-react';
import { PortfolioData, PortfolioWork, WorkKind } from '../types/portfolio';

interface AboutModalProps {
  data: PortfolioData;
  isAdmin: boolean;
  onClose: () => void;
  onOpenWork: (work: PortfolioWork) => void;
  onOpenDashboard: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ data, isAdmin, onClose, onOpenWork, onOpenDashboard }) => {
  const { profile, stats, experience, education, skillGroups, programmingLanguages, speakingLanguages, hobbies, works } =
    data;
  const certificates = works.filter((w) => w.kind === 'certificate');

  return (
    <div className="drawer-backdrop" role="dialog" aria-modal="true" aria-label="About Md. Ahshan Hafiz Fuad">
      <div className="drawer-card drawer-wide">
        <div className="drawer-header">
          <div className="drawer-header-left">
            <span className="drawer-kicker">{profile.availabilityBadge}</span>
            <h2>{profile.fullName}</h2>
            <p className="drawer-role">{profile.roleTitle}</p>
          </div>
          <div className="drawer-header-actions">
            {isAdmin && (
              <button type="button" className="hud-pill hud-pill-glass" onClick={onOpenDashboard}>
                <SlidersHorizontal size={13} />
                <span>Dashboard</span>
              </button>
            )}
            <button type="button" className="hud-pill hud-pill-white" onClick={onClose}>
              <X size={14} />
              <span>Close</span>
            </button>
          </div>
        </div>

        <div className="drawer-scroll">
          <div className="about-hero-row">
            <img src={profile.avatarUrl} alt={profile.fullName} className="about-avatar" />
            <div className="about-hero-copy">
              <p className="about-lead">{profile.aboutBio}</p>
              <p className="about-sub">{profile.summaryBio}</p>
              <div className="about-cta-row">
                <a
                  href={profile.cvUrl}
                  download={profile.cvFilename}
                  className="hud-pill hud-pill-orange"
                >
                  <Download size={14} />
                  <span>Download CV</span>
                </a>
                <a
                  href={profile.cvUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hud-pill hud-pill-outline"
                >
                  <ExternalLink size={14} />
                  <span>View CV PDF</span>
                </a>
              </div>
            </div>
          </div>

          <div className="about-stats-grid">
            {stats.map((st) => (
              <div key={st.id} className="about-stat-box">
                <span className="about-stat-val">{st.value}</span>
                <span className="about-stat-lbl">{st.label}</span>
              </div>
            ))}
          </div>

          <div className="about-two-col">
            <section className="about-block">
              <h3>
                <Briefcase size={15} />
                <span>Experience</span>
              </h3>
              <div className="timeline-stack">
                {experience.map((exp) => (
                  <div key={exp.id} className="timeline-entry">
                    <span className="timeline-period">{exp.period}</span>
                    <h4>{exp.role}</h4>
                    <p className="timeline-org">
                      {exp.company} · {exp.location}
                    </p>
                    <ul>
                      {exp.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            <section className="about-block">
              <h3>
                <GraduationCap size={15} />
                <span>Education</span>
              </h3>
              <div className="timeline-stack">
                {education.map((edu) => (
                  <div key={edu.id} className="timeline-entry">
                    <span className="timeline-period">{edu.period}</span>
                    <h4>{edu.degree}</h4>
                    <p className="timeline-org">{edu.institution}</p>
                    <ul>
                      {edu.notes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="about-block">
            <h3>Technical Skills</h3>
            <div className="skill-groups-grid">
              {skillGroups.map((grp) => (
                <div key={grp.id} className="skill-group-box">
                  <h4>{grp.title}</h4>
                  <div className="case-tags">
                    {grp.skills.map((sk) => (
                      <span key={sk} className="case-tag-chip">
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="about-two-col">
            <section className="about-block">
              <h3>Languages I Learnt</h3>
              <div className="lang-bars">
                {programmingLanguages.map((lang) => (
                  <div key={lang.id} className="lang-bar-row">
                    <div className="lang-bar-head">
                      <span>{lang.name}</span>
                      <span>{lang.percent}%</span>
                    </div>
                    <div className="lang-bar-track">
                      <div className="lang-bar-fill" style={{ width: `${lang.percent}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="about-block">
              <h3>Speaking &amp; Hobbies</h3>
              <div className="speaking-chips">
                {speakingLanguages.map((sp) => (
                  <div key={sp.id} className="speaking-row">
                    <span>{sp.name}</span>
                    <span className="level-badge">{sp.level}</span>
                  </div>
                ))}
              </div>

              <div className="hobbies-list">
                {hobbies.map((hob) => (
                  <a
                    key={hob.id}
                    href={hob.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hobby-tile"
                  >
                    {hob.icon === 'camera' ? <Camera size={16} /> : <Palette size={16} />}
                    <div>
                      <strong>{hob.title}</strong>
                      <p>{hob.description}</p>
                    </div>
                  </a>
                ))}
              </div>
            </section>
          </div>

          <section className="about-block">
            <h3>
              <Award size={15} />
              <span>Certifications ({certificates.length})</span>
            </h3>
            <div className="cert-mini-grid">
              {certificates.map((cert) => (
                <button
                  key={cert.id}
                  type="button"
                  className="cert-mini-card"
                  onClick={() => onOpenWork(cert)}
                >
                  <img src={cert.rawImage || cert.image} alt={cert.title} />
                  <div>
                    <strong>{cert.title}</strong>
                    <span>{cert.issuer}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

interface ContactModalProps {
  data: PortfolioData;
  onClose: () => void;
}

export const ContactModal: React.FC<ContactModalProps> = ({ data, onClose }) => {
  const { profile, socials } = data;
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(profile.email);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSending(true);
    setError('');
    const form = e.currentTarget;
    try {
      const res = await fetch(profile.formspreeEndpoint || 'https://formspree.io/f/xljrjjjb', {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' }
      });
      if (res.ok) {
        setSent(true);
        form.reset();
      } else {
        setError('Unable to send right now. Please email directly.');
      }
    } catch {
      setError('Network error. Please email directly.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="drawer-backdrop" role="dialog" aria-modal="true" aria-label="Contact Fuad">
      <div className="drawer-card drawer-medium">
        <div className="drawer-header">
          <div className="drawer-header-left">
            <span className="drawer-kicker">Get in touch</span>
            <h2>Let&apos;s talk</h2>
            <p className="drawer-role">Have a project, frontend build, or IT support inquiry?</p>
          </div>
          <button type="button" className="hud-pill hud-pill-white" onClick={onClose}>
            <X size={14} />
            <span>Close</span>
          </button>
        </div>

        <div className="drawer-scroll">
          <div className="contact-split">
            <div className="contact-details-col">
              <div className="contact-item-card">
                <Mail size={16} />
                <div className="contact-item-text">
                  <span>Email</span>
                  <a href={`mailto:${profile.email}`}>{profile.email}</a>
                </div>
                <button type="button" className="copy-mini-btn" onClick={handleCopyEmail} title="Copy email">
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>

              <div className="contact-item-card">
                <Phone size={16} />
                <div className="contact-item-text">
                  <span>Phone</span>
                  <a href={`tel:${profile.phone.replace(/\s+/g, '')}`}>{profile.phone}</a>
                </div>
              </div>

              <div className="contact-item-card">
                <MapPin size={16} />
                <div className="contact-item-text">
                  <span>Location</span>
                  <strong>{profile.location}</strong>
                </div>
              </div>

              <div className="contact-social-pills">
                {socials.map((soc) => (
                  <a
                    key={soc.id}
                    href={soc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hud-pill hud-pill-outline"
                  >
                    <span>{soc.label}</span>
                    <ExternalLink size={12} />
                  </a>
                ))}
              </div>

              <div className="contact-cv-row">
                <a href={profile.cvUrl} download={profile.cvFilename} className="hud-pill hud-pill-glass">
                  <Download size={13} />
                  <span>Download CV</span>
                </a>
                <a href={profile.cvUrl} target="_blank" rel="noopener noreferrer" className="hud-pill hud-pill-glass">
                  <ExternalLink size={13} />
                  <span>View CV</span>
                </a>
              </div>
            </div>

            <div className="contact-form-col">
              {sent ? (
                <div className="contact-sent-box">
                  <div className="sent-check">
                    <Check size={22} />
                  </div>
                  <h3>Message Sent</h3>
                  <p>Thank you for reaching out. Fuad will reply shortly.</p>
                  <button type="button" className="hud-pill hud-pill-outline" onClick={() => setSent(false)}>
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="contact-dark-form">
                  <label>
                    <span>Your Name</span>
                    <input type="text" name="name" placeholder="John Doe" required />
                  </label>
                  <label>
                    <span>Your Email</span>
                    <input type="email" name="_replyto" placeholder="john@example.com" required />
                  </label>
                  <label>
                    <span>Subject</span>
                    <input type="text" name="_subject" placeholder="Frontend or IT inquiry" />
                  </label>
                  <label>
                    <span>Message</span>
                    <textarea name="message" rows={4} placeholder="Tell me about your project..." required />
                  </label>
                  <input type="text" name="_gotcha" style={{ display: 'none' }} tabIndex={-1} autoComplete="off" />
                  {error && <p className="form-err-msg">{error}</p>}
                  <button type="submit" disabled={sending} className="hud-pill hud-pill-orange submit-full">
                    <Send size={14} />
                    <span>{sending ? 'Sending...' : 'Send Message'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface AllWorksModalProps {
  works: PortfolioWork[];
  isAdmin: boolean;
  onClose: () => void;
  onSelectWork: (work: PortfolioWork) => void;
  onOpenDashboard: () => void;
}

export const AllWorksModal: React.FC<AllWorksModalProps> = ({ works, isAdmin, onClose, onSelectWork, onOpenDashboard }) => {
  const [filter, setFilter] = useState<'all' | WorkKind>('all');
  const filtered = filter === 'all' ? works : works.filter((w) => w.kind === filter);

  return (
    <div className="drawer-backdrop" role="dialog" aria-modal="true" aria-label="All works index">
      <div className="drawer-card drawer-wide">
        <div className="drawer-header">
          <div className="drawer-header-left">
            <span className="drawer-kicker">Complete Archive</span>
            <h2>All works ({filtered.length})</h2>
          </div>
          <div className="drawer-header-actions">
            {isAdmin && (
              <button type="button" className="hud-pill hud-pill-glass" onClick={onOpenDashboard}>
                <SlidersHorizontal size={13} />
                <span>Manage in Dashboard</span>
              </button>
            )}
            <button type="button" className="hud-pill hud-pill-white" onClick={onClose}>
              <X size={14} />
              <span>Close</span>
            </button>
          </div>
        </div>

        <div className="works-filter-bar">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'project', label: 'Projects' },
              { id: 'certificate', label: 'Certificates' },
              { id: 'highlight', label: 'Experience & Highlights' }
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`filter-chip ${filter === tab.id ? 'is-active' : ''}`}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="drawer-scroll">
          <div className="works-bento-grid">
            {filtered.map((w) => (
              <button
                key={w.id}
                type="button"
                className="work-grid-card"
                onClick={() => onSelectWork(w)}
              >
                <div className="work-grid-thumb">
                  <img src={w.rawImage || w.image} alt={w.title} />
                  <span className="work-grid-badge">{w.category}</span>
                </div>
                <div className="work-grid-info">
                  <strong>{w.title}</strong>
                  <span>{w.subtitle}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
