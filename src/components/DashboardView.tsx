import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Upload,
  RotateCcw,
  Download,
  FolderKanban,
  Award,
  User,
  Briefcase,
  Wrench,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Shield,
  LogOut
} from 'lucide-react';
import {
  PortfolioData,
  PortfolioWork,
  RingRow,
  WorkKind,
  ExperienceItem,
  EducationItem,
  SkillGroup,
  LanguageProficiency,
  SocialLink
} from '../types/portfolio';
import {
  changeDashboardPassword,
  resetPortfolioData,
  savePortfolioData,
  uploadAssetFile
} from '../utils/portfolioStore';

type DashTab = 'projects' | 'certificates' | 'profile' | 'career' | 'skills' | 'security';

interface DashboardViewProps {
  data: PortfolioData;
  authMode: 'file' | 'env' | 'unconfigured';
  initialEditWorkId?: string | null;
  onDataChange: (updated: PortfolioData) => void;
  onBackToPortfolio: () => void;
  onLogout: () => void;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  authMode,
  initialEditWorkId,
  onDataChange,
  onBackToPortfolio,
  onLogout
}) => {
  const [draft, setDraft] = useState<PortfolioData>(() => structuredClone(data));
  const [tab, setTab] = useState<DashTab>('projects');
  const [selectedWorkId, setSelectedWorkId] = useState<string | null>(initialEditWorkId || null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [toast, setToast] = useState<string>('');
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdUpdating, setPwdUpdating] = useState(false);

  useEffect(() => {
    if (initialEditWorkId) {
      const target = draft.works.find((w) => w.id === initialEditWorkId);
      if (target) {
        setTab(target.kind === 'certificate' ? 'certificates' : 'projects');
        setSelectedWorkId(target.id);
      }
    }
  }, [initialEditWorkId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const mutate = (updater: (next: PortfolioData) => void) => {
    setDraft((prev) => {
      const copy = structuredClone(prev);
      updater(copy);
      return copy;
    });
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await savePortfolioData(draft);
      onDataChange(structuredClone(draft));
      setDirty(false);
      showToast(res.persistedToDisk ? 'Published — your live site is updated' : 'Saved locally in browser');
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_REQUIRED') {
        onLogout();
        return;
      }
      showToast(err instanceof Error ? err.message : 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Restore all portfolio content back to original defaults?')) return;
    try {
      const fresh = await resetPortfolioData();
      setDraft(structuredClone(fresh));
      onDataChange(structuredClone(fresh));
      setDirty(false);
      showToast('Restored default portfolio data');
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_REQUIRED') {
        onLogout();
        return;
      }
      showToast('Could not reset defaults');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 6) {
      showToast('New password must be at least 6 characters');
      return;
    }
    if (newPwd !== confirmPwd) {
      showToast('New passwords do not match');
      return;
    }
    setPwdUpdating(true);
    try {
      await changeDashboardPassword(curPwd, newPwd);
      setCurPwd('');
      setNewPwd('');
      setConfirmPwd('');
      showToast('SHA-256 password hash updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update password');
    } finally {
      setPwdUpdating(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'portfolio.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (
    file: File | undefined,
    key: string,
    onDone: (url: string, filename: string) => void
  ) => {
    if (!file) return;
    setUploadingKey(key);
    try {
      const res = await uploadAssetFile(file);
      onDone(res.url, res.filename);
      showToast(`Uploaded ${res.filename}`);
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_REQUIRED') {
        onLogout();
        return;
      }
      showToast('Upload failed');
    } finally {
      setUploadingKey(null);
    }
  };

  const projectItems = draft.works.filter((w) => w.kind !== 'certificate');
  const certItems = draft.works.filter((w) => w.kind === 'certificate');
  const activeList = tab === 'certificates' ? certItems : projectItems;
  const activeWork = draft.works.find((w) => w.id === selectedWorkId) || activeList[0] || null;

  const addNewWork = (kind: WorkKind) => {
    const newItem: PortfolioWork =
      kind === 'certificate'
        ? {
            id: uid('cert'),
            kind: 'certificate',
            title: 'New Certificate',
            subtitle: 'Certification · 2026',
            category: 'Certification',
            year: '2026',
            ringRow: 3,
            accentColor: '#f59e0b',
            theme: 'dark',
            image: '/uploads/cert-it-support.png',
            rawImage: '/uploads/cert-it-support.png',
            cardHeadline: '',
            cardSubline: '',
            cardBadge: 'Certified',
            cardMetric: '2026',
            tags: ['Verified', 'Skill'],
            description: ['Describe the skills and credentials covered by this certificate.'],
            issuer: 'Issuing Organization',
            credentialLevel: 'Level 3',
            credentialId: '',
            pdfUrl: '',
            featured: true
          }
        : {
            id: uid('proj'),
            kind: 'project',
            title: 'New Project',
            subtitle: 'Frontend Web Experience',
            category: 'Web Application',
            year: '2026',
            ringRow: 2,
            accentColor: '#e85d1c',
            theme: 'dark',
            image: '/assets/showcase-cobalt.jpg',
            rawImage: '/assets/showcase-cobalt.jpg',
            cardHeadline: 'New Project',
            cardSubline: 'Short headline shown on 3D screen',
            cardBadge: 'Frontend · UI',
            cardMetric: '2026',
            tags: ['HTML', 'CSS', 'JavaScript'],
            description: ['Describe what you built, the design goals, and technical stack.'],
            liveUrl: '',
            featured: true
          };

    mutate((d) => {
      d.works.unshift(newItem);
    });
    setSelectedWorkId(newItem.id);
  };

  const updateWork = (id: string, patch: Partial<PortfolioWork>) => {
    mutate((d) => {
      const idx = d.works.findIndex((w) => w.id === id);
      if (idx >= 0) d.works[idx] = { ...d.works[idx], ...patch };
    });
  };

  const deleteWork = (id: string) => {
    if (!window.confirm('Delete this item from your portfolio?')) return;
    mutate((d) => {
      d.works = d.works.filter((w) => w.id !== id);
    });
    if (selectedWorkId === id) setSelectedWorkId(null);
  };

  const moveWork = (id: string, dir: -1 | 1) => {
    mutate((d) => {
      const idx = d.works.findIndex((w) => w.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= d.works.length) return;
      const [item] = d.works.splice(idx, 1);
      d.works.splice(target, 0, item);
    });
  };

  return (
    <div className="dash-root">
      <header className="dash-topbar">
        <div className="dash-topbar-left">
          <button type="button" className="hud-pill hud-pill-outline" onClick={onBackToPortfolio}>
            <ArrowLeft size={14} />
            <span>Back to 3D Portfolio</span>
          </button>
          <div className="dash-title-wrap">
            <h1>Portfolio Studio CMS</h1>
            <span className={`dash-status-pill ${dirty ? 'is-dirty' : 'is-clean'}`}>
              {dirty ? 'Unsaved changes' : 'Synced'}
            </span>
          </div>
        </div>

        <div className="dash-topbar-right">
          <button type="button" className="hud-pill hud-pill-glass" onClick={handleExportJson} title="Download portfolio.json">
            <Download size={13} />
            <span>Export JSON</span>
          </button>
          <button type="button" className="hud-pill hud-pill-glass" onClick={handleReset} title="Restore default seed">
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
          <button type="button" className="hud-pill hud-pill-outline" onClick={onLogout} title="Lock Dashboard">
            <LogOut size={13} />
            <span>Lock</span>
          </button>
          <button
            type="button"
            className="hud-pill hud-pill-orange"
            onClick={handleSave}
            disabled={saving}
          >
            <Save size={14} />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </header>

      {toast && (
        <div className="dash-toast">
          <CheckCircle2 size={15} />
          <span>{toast}</span>
        </div>
      )}

      <div className="dash-layout">
        <aside className="dash-sidebar">
          <button
            type="button"
            className={`dash-nav-btn ${tab === 'projects' ? 'is-active' : ''}`}
            onClick={() => {
              setTab('projects');
              setSelectedWorkId(projectItems[0]?.id || null);
            }}
          >
            <FolderKanban size={16} />
            <span>Projects &amp; Highlights</span>
            <em>{projectItems.length}</em>
          </button>

          <button
            type="button"
            className={`dash-nav-btn ${tab === 'certificates' ? 'is-active' : ''}`}
            onClick={() => {
              setTab('certificates');
              setSelectedWorkId(certItems[0]?.id || null);
            }}
          >
            <Award size={16} />
            <span>Certificates</span>
            <em>{certItems.length}</em>
          </button>

          <button
            type="button"
            className={`dash-nav-btn ${tab === 'profile' ? 'is-active' : ''}`}
            onClick={() => setTab('profile')}
          >
            <User size={16} />
            <span>Profile, Hero &amp; CV</span>
          </button>

          <button
            type="button"
            className={`dash-nav-btn ${tab === 'career' ? 'is-active' : ''}`}
            onClick={() => setTab('career')}
          >
            <Briefcase size={16} />
            <span>Experience &amp; Education</span>
          </button>

          <button
            type="button"
            className={`dash-nav-btn ${tab === 'skills' ? 'is-active' : ''}`}
            onClick={() => setTab('skills')}
          >
            <Wrench size={16} />
            <span>Skills, Contact &amp; Links</span>
          </button>

          <button
            type="button"
            className={`dash-nav-btn ${tab === 'security' ? 'is-active' : ''}`}
            onClick={() => setTab('security')}
          >
            <Shield size={16} />
            <span>Security &amp; Password</span>
          </button>
        </aside>

        <main className="dash-main">
          {(tab === 'projects' || tab === 'certificates') && (
            <div className="dash-split-editor">
              <div className="dash-list-col">
                <div className="dash-col-head">
                  <h2>{tab === 'certificates' ? 'Certificates' : 'Projects & Showcases'}</h2>
                  <button
                    type="button"
                    className="hud-pill hud-pill-orange"
                    onClick={() => addNewWork(tab === 'certificates' ? 'certificate' : 'project')}
                  >
                    <Plus size={14} />
                    <span>Add {tab === 'certificates' ? 'Certificate' : 'Project'}</span>
                  </button>
                </div>

                <div className="dash-items-list">
                  {activeList.map((item) => (
                    <div
                      key={item.id}
                      className={`dash-item-row ${activeWork?.id === item.id ? 'is-selected' : ''}`}
                      onClick={() => setSelectedWorkId(item.id)}
                    >
                      <img src={item.rawImage || item.image} alt={item.title} />
                      <div className="dash-item-meta">
                        <strong>{item.title}</strong>
                        <span>
                          Row {item.ringRow} · {item.category}
                        </span>
                      </div>
                      <div className="dash-item-btns" onClick={(e) => e.stopPropagation()}>
                        <button type="button" onClick={() => moveWork(item.id, -1)} title="Move up">
                          <ArrowUp size={13} />
                        </button>
                        <button type="button" onClick={() => moveWork(item.id, 1)} title="Move down">
                          <ArrowDown size={13} />
                        </button>
                        <button type="button" onClick={() => deleteWork(item.id)} title="Delete" className="is-danger">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="dash-form-col">
                {activeWork ? (
                  <div className="dash-form-card">
                    <div className="dash-form-head">
                      <div>
                        <span className="drawer-kicker">Editing {activeWork.kind}</span>
                        <h3>{activeWork.title}</h3>
                      </div>
                      <span className="dash-ring-badge">3D Ring Row {activeWork.ringRow}</span>
                    </div>

                    <div className="dash-grid-2">
                      <label className="dash-field">
                        <span>Title</span>
                        <input
                          type="text"
                          value={activeWork.title}
                          onChange={(e) => updateWork(activeWork.id, { title: e.target.value })}
                        />
                      </label>
                      <label className="dash-field">
                        <span>Subtitle</span>
                        <input
                          type="text"
                          value={activeWork.subtitle}
                          onChange={(e) => updateWork(activeWork.id, { subtitle: e.target.value })}
                        />
                      </label>
                    </div>

                    <div className="dash-grid-3">
                      <label className="dash-field">
                        <span>Type</span>
                        <select
                          value={activeWork.kind}
                          onChange={(e) => updateWork(activeWork.id, { kind: e.target.value as WorkKind })}
                        >
                          <option value="project">Project</option>
                          <option value="certificate">Certificate</option>
                          <option value="highlight">Highlight / Experience</option>
                        </select>
                      </label>

                      <label className="dash-field">
                        <span>Category</span>
                        <input
                          type="text"
                          value={activeWork.category}
                          onChange={(e) => updateWork(activeWork.id, { category: e.target.value })}
                        />
                      </label>

                      <label className="dash-field">
                        <span>Year</span>
                        <input
                          type="text"
                          value={activeWork.year}
                          onChange={(e) => updateWork(activeWork.id, { year: e.target.value })}
                        />
                      </label>
                    </div>

                    <div className="dash-grid-3">
                      <label className="dash-field">
                        <span>3D Cylinder Row</span>
                        <select
                          value={activeWork.ringRow}
                          onChange={(e) => updateWork(activeWork.id, { ringRow: Number(e.target.value) as RingRow })}
                        >
                          <option value={1}>Row 1 (Top Ring)</option>
                          <option value={2}>Row 2 (Middle Ring)</option>
                          <option value={3}>Row 3 (Bottom Ring)</option>
                        </select>
                      </label>

                      <label className="dash-field">
                        <span>Card Theme</span>
                        <select
                          value={activeWork.theme}
                          onChange={(e) =>
                            updateWork(activeWork.id, { theme: e.target.value as PortfolioWork['theme'] })
                          }
                        >
                          <option value="dark">Obsidian Dark</option>
                          <option value="cobalt">Cobalt Blue</option>
                          <option value="ember">Ember Orange</option>
                          <option value="emerald">Emerald Green</option>
                          <option value="ocean">Ocean Cyan</option>
                          <option value="light">Studio Light</option>
                        </select>
                      </label>

                      <label className="dash-field">
                        <span>Accent Color</span>
                        <div className="color-input-row">
                          <input
                            type="color"
                            value={activeWork.accentColor}
                            onChange={(e) => updateWork(activeWork.id, { accentColor: e.target.value })}
                          />
                          <input
                            type="text"
                            value={activeWork.accentColor}
                            onChange={(e) => updateWork(activeWork.id, { accentColor: e.target.value })}
                          />
                        </div>
                      </label>
                    </div>

                    <div className="dash-grid-2">
                      <label className="dash-field">
                        <span>3D Screen Headline (optional for pure image)</span>
                        <input
                          type="text"
                          value={activeWork.cardHeadline || ''}
                          placeholder="Leave blank to show full uploaded image"
                          onChange={(e) => updateWork(activeWork.id, { cardHeadline: e.target.value })}
                        />
                      </label>
                      <label className="dash-field">
                        <span>3D Screen Subline</span>
                        <input
                          type="text"
                          value={activeWork.cardSubline || ''}
                          onChange={(e) => updateWork(activeWork.id, { cardSubline: e.target.value })}
                        />
                      </label>
                    </div>

                    <div className="dash-grid-2">
                      <div className="dash-field">
                        <span>3D Cover Image URL / Upload</span>
                        <div className="upload-row">
                          <input
                            type="text"
                            value={activeWork.image}
                            onChange={(e) => updateWork(activeWork.id, { image: e.target.value })}
                          />
                          <label className="upload-btn">
                            <Upload size={13} />
                            <span>{uploadingKey === 'img' ? '...' : 'Upload'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              hidden
                              onChange={(e) =>
                                handleFileUpload(e.target.files?.[0], 'img', (url) =>
                                  updateWork(activeWork.id, { image: url, rawImage: activeWork.rawImage || url })
                                )
                              }
                            />
                          </label>
                        </div>
                      </div>

                      <div className="dash-field">
                        <span>Full Modal Screenshot / Certificate Image</span>
                        <div className="upload-row">
                          <input
                            type="text"
                            value={activeWork.rawImage || ''}
                            onChange={(e) => updateWork(activeWork.id, { rawImage: e.target.value })}
                          />
                          <label className="upload-btn">
                            <Upload size={13} />
                            <span>{uploadingKey === 'raw' ? '...' : 'Upload'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              hidden
                              onChange={(e) =>
                                handleFileUpload(e.target.files?.[0], 'raw', (url) =>
                                  updateWork(activeWork.id, { rawImage: url })
                                )
                              }
                            />
                          </label>
                        </div>
                      </div>
                    </div>

                    <div className="dash-grid-2">
                      <label className="dash-field">
                        <span>Live Demo / External Link URL</span>
                        <input
                          type="url"
                          value={activeWork.liveUrl || ''}
                          placeholder="https://..."
                          onChange={(e) => updateWork(activeWork.id, { liveUrl: e.target.value })}
                        />
                      </label>

                      <div className="dash-field">
                        <span>Certificate PDF URL / Upload</span>
                        <div className="upload-row">
                          <input
                            type="text"
                            value={activeWork.pdfUrl || ''}
                            placeholder="/uploads/certificate.pdf"
                            onChange={(e) => updateWork(activeWork.id, { pdfUrl: e.target.value })}
                          />
                          <label className="upload-btn">
                            <Upload size={13} />
                            <span>{uploadingKey === 'pdf' ? '...' : 'PDF'}</span>
                            <input
                              type="file"
                              accept=".pdf"
                              hidden
                              onChange={(e) =>
                                handleFileUpload(e.target.files?.[0], 'pdf', (url) =>
                                  updateWork(activeWork.id, { pdfUrl: url })
                                )
                              }
                            />
                          </label>
                        </div>
                      </div>
                    </div>

                    {activeWork.kind === 'certificate' && (
                      <div className="dash-grid-3">
                        <label className="dash-field">
                          <span>Issuing Body</span>
                          <input
                            type="text"
                            value={activeWork.issuer || ''}
                            onChange={(e) => updateWork(activeWork.id, { issuer: e.target.value })}
                          />
                        </label>
                        <label className="dash-field">
                          <span>Level / Grade</span>
                          <input
                            type="text"
                            value={activeWork.credentialLevel || ''}
                            onChange={(e) => updateWork(activeWork.id, { credentialLevel: e.target.value })}
                          />
                        </label>
                        <label className="dash-field">
                          <span>Credential / Serial ID</span>
                          <input
                            type="text"
                            value={activeWork.credentialId || ''}
                            onChange={(e) => updateWork(activeWork.id, { credentialId: e.target.value })}
                          />
                        </label>
                      </div>
                    )}

                    <label className="dash-field">
                      <span>Tags (comma separated)</span>
                      <input
                        type="text"
                        value={activeWork.tags.join(', ')}
                        onChange={(e) =>
                          updateWork(activeWork.id, {
                            tags: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean)
                          })
                        }
                      />
                    </label>

                    <label className="dash-field">
                      <span>Case Study Description (one paragraph per blank line)</span>
                      <textarea
                        rows={5}
                        value={activeWork.description.join('\n\n')}
                        onChange={(e) =>
                          updateWork(activeWork.id, {
                            description: e.target.value
                              .split(/\n{2,}/)
                              .map((p) => p.trim())
                              .filter(Boolean)
                          })
                        }
                      />
                    </label>

                    <div className="dash-preview-strip">
                      <img src={activeWork.rawImage || activeWork.image} alt={activeWork.title} />
                      <div>
                        <strong>Live Card Preview</strong>
                        <p>Click Save Changes to push updates immediately to the 3D cylindrical wall.</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="dash-empty">Select an item to edit or create a new entry.</p>
                )}
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <div className="dash-single-col">
              <div className="dash-form-card">
                <h3>Intro Orbital Ring &amp; Identity</h3>
                <div className="dash-grid-3">
                  <label className="dash-field">
                    <span>Top-Left Brand Mark</span>
                    <input
                      type="text"
                      value={draft.profile.brandMark}
                      onChange={(e) => mutate((d) => { d.profile.brandMark = e.target.value; })}
                    />
                  </label>
                  <label className="dash-field">
                    <span>Full Name</span>
                    <input
                      type="text"
                      value={draft.profile.fullName}
                      onChange={(e) => mutate((d) => { d.profile.fullName = e.target.value; })}
                    />
                  </label>
                  <label className="dash-field">
                    <span>Role Title</span>
                    <input
                      type="text"
                      value={draft.profile.roleTitle}
                      onChange={(e) => mutate((d) => { d.profile.roleTitle = e.target.value; })}
                    />
                  </label>
                </div>

                <div className="dash-grid-3">
                  <label className="dash-field">
                    <span>Intro Line 1 Prefix</span>
                    <input
                      type="text"
                      value={draft.profile.introLine1Prefix}
                      onChange={(e) => mutate((d) => { d.profile.introLine1Prefix = e.target.value; })}
                    />
                  </label>
                  <label className="dash-field">
                    <span>Intro Line 1 Italic Name</span>
                    <input
                      type="text"
                      value={draft.profile.introLine1Italic}
                      onChange={(e) => mutate((d) => { d.profile.introLine1Italic = e.target.value; })}
                    />
                  </label>
                  <label className="dash-field">
                    <span>Availability Badge</span>
                    <input
                      type="text"
                      value={draft.profile.availabilityBadge}
                      onChange={(e) => mutate((d) => { d.profile.availabilityBadge = e.target.value; })}
                    />
                  </label>
                </div>

                <div className="dash-grid-3">
                  <label className="dash-field">
                    <span>Intro Line 2 Prefix</span>
                    <input
                      type="text"
                      value={draft.profile.introLine2Prefix}
                      onChange={(e) => mutate((d) => { d.profile.introLine2Prefix = e.target.value; })}
                    />
                  </label>
                  <label className="dash-field">
                    <span>Intro Line 2 Italic</span>
                    <input
                      type="text"
                      value={draft.profile.introLine2Italic}
                      onChange={(e) => mutate((d) => { d.profile.introLine2Italic = e.target.value; })}
                    />
                  </label>
                  <label className="dash-field">
                    <span>Intro Line 2 Suffix</span>
                    <input
                      type="text"
                      value={draft.profile.introLine2Suffix}
                      onChange={(e) => mutate((d) => { d.profile.introLine2Suffix = e.target.value; })}
                    />
                  </label>
                </div>

                <div className="dash-grid-2">
                  <label className="dash-field">
                    <span>Left Orbital Micro-Caption</span>
                    <textarea
                      rows={3}
                      value={draft.profile.leftCaption}
                      onChange={(e) => mutate((d) => { d.profile.leftCaption = e.target.value; })}
                    />
                  </label>
                  <label className="dash-field">
                    <span>Right Orbital Micro-Caption</span>
                    <textarea
                      rows={3}
                      value={draft.profile.rightCaption}
                      onChange={(e) => mutate((d) => { d.profile.rightCaption = e.target.value; })}
                    />
                  </label>
                </div>

                <div className="dash-grid-2">
                  <div className="dash-field">
                    <span>Portrait Photo</span>
                    <div className="upload-row">
                      <input
                        type="text"
                        value={draft.profile.avatarUrl}
                        onChange={(e) => mutate((d) => { d.profile.avatarUrl = e.target.value; })}
                      />
                      <label className="upload-btn">
                        <Upload size={13} />
                        <span>Upload Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={(e) =>
                            handleFileUpload(e.target.files?.[0], 'avatar', (url) =>
                              mutate((d) => { d.profile.avatarUrl = url; })
                            )
                          }
                        />
                      </label>
                    </div>
                  </div>

                  <div className="dash-field">
                    <span>Resume / CV PDF</span>
                    <div className="upload-row">
                      <input
                        type="text"
                        value={draft.profile.cvUrl}
                        onChange={(e) => mutate((d) => { d.profile.cvUrl = e.target.value; })}
                      />
                      <label className="upload-btn">
                        <Upload size={13} />
                        <span>Upload CV PDF</span>
                        <input
                          type="file"
                          accept=".pdf"
                          hidden
                          onChange={(e) =>
                            handleFileUpload(e.target.files?.[0], 'cv', (url, filename) =>
                              mutate((d) => {
                                d.profile.cvUrl = url;
                                d.profile.cvFilename = filename;
                              })
                            )
                          }
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <label className="dash-field">
                  <span>About Me Bio</span>
                  <textarea
                    rows={4}
                    value={draft.profile.aboutBio}
                    onChange={(e) => mutate((d) => { d.profile.aboutBio = e.target.value; })}
                  />
                </label>

                <label className="dash-field">
                  <span>Professional Summary</span>
                  <textarea
                    rows={3}
                    value={draft.profile.summaryBio}
                    onChange={(e) => mutate((d) => { d.profile.summaryBio = e.target.value; })}
                  />
                </label>

                <h3>Highlight Stats</h3>
                <div className="dash-grid-3">
                  {draft.stats.map((st, idx) => (
                    <div key={st.id} className="dash-subbox">
                      <label className="dash-field">
                        <span>Value</span>
                        <input
                          type="text"
                          value={st.value}
                          onChange={(e) =>
                            mutate((d) => { d.stats[idx].value = e.target.value; })
                          }
                        />
                      </label>
                      <label className="dash-field">
                        <span>Label</span>
                        <input
                          type="text"
                          value={st.label}
                          onChange={(e) =>
                            mutate((d) => { d.stats[idx].label = e.target.value; })
                          }
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'career' && (
            <div className="dash-single-col">
              <div className="dash-form-card">
                <div className="dash-col-head">
                  <h3>Professional Experience</h3>
                  <button
                    type="button"
                    className="hud-pill hud-pill-orange"
                    onClick={() =>
                      mutate((d) => {
                        const item: ExperienceItem = {
                          id: uid('exp'),
                          role: 'New Role',
                          company: 'Company Name',
                          location: 'Dhaka, Bangladesh',
                          period: '2026',
                          bullets: ['Key responsibility or achievement.']
                        };
                        d.experience.unshift(item);
                      })
                    }
                  >
                    <Plus size={14} />
                    <span>Add Role</span>
                  </button>
                </div>

                {draft.experience.map((exp, idx) => (
                  <div key={exp.id} className="dash-repeat-box">
                    <div className="dash-grid-2">
                      <label className="dash-field">
                        <span>Role Title</span>
                        <input
                          type="text"
                          value={exp.role}
                          onChange={(e) => mutate((d) => { d.experience[idx].role = e.target.value; })}
                        />
                      </label>
                      <label className="dash-field">
                        <span>Company</span>
                        <input
                          type="text"
                          value={exp.company}
                          onChange={(e) => mutate((d) => { d.experience[idx].company = e.target.value; })}
                        />
                      </label>
                      <label className="dash-field">
                        <span>Location</span>
                        <input
                          type="text"
                          value={exp.location}
                          onChange={(e) => mutate((d) => { d.experience[idx].location = e.target.value; })}
                        />
                      </label>
                      <label className="dash-field">
                        <span>Date Range</span>
                        <input
                          type="text"
                          value={exp.period}
                          onChange={(e) => mutate((d) => { d.experience[idx].period = e.target.value; })}
                        />
                      </label>
                    </div>
                    <label className="dash-field">
                      <span>Bullet Points (one per line)</span>
                      <textarea
                        rows={3}
                        value={exp.bullets.join('\n')}
                        onChange={(e) =>
                          mutate((d) => {
                            d.experience[idx].bullets = e.target.value.split('\n').filter(Boolean);
                          })
                        }
                      />
                    </label>
                    <button
                      type="button"
                      className="dash-del-btn"
                      onClick={() => mutate((d) => { d.experience.splice(idx, 1); })}
                    >
                      <Trash2 size={13} />
                      <span>Remove Role</span>
                    </button>
                  </div>
                ))}
              </div>

              <div className="dash-form-card">
                <div className="dash-col-head">
                  <h3>Education</h3>
                  <button
                    type="button"
                    className="hud-pill hud-pill-orange"
                    onClick={() =>
                      mutate((d) => {
                        const edu: EducationItem = {
                          id: uid('edu'),
                          degree: 'Degree / Program',
                          institution: 'Institution Name',
                          period: '2026',
                          notes: ['Details or GPA.']
                        };
                        d.education.unshift(edu);
                      })
                    }
                  >
                    <Plus size={14} />
                    <span>Add Education</span>
                  </button>
                </div>

                {draft.education.map((edu, idx) => (
                  <div key={edu.id} className="dash-repeat-box">
                    <div className="dash-grid-3">
                      <label className="dash-field">
                        <span>Degree / Program</span>
                        <input
                          type="text"
                          value={edu.degree}
                          onChange={(e) => mutate((d) => { d.education[idx].degree = e.target.value; })}
                        />
                      </label>
                      <label className="dash-field">
                        <span>Institution</span>
                        <input
                          type="text"
                          value={edu.institution}
                          onChange={(e) => mutate((d) => { d.education[idx].institution = e.target.value; })}
                        />
                      </label>
                      <label className="dash-field">
                        <span>Period / Year</span>
                        <input
                          type="text"
                          value={edu.period}
                          onChange={(e) => mutate((d) => { d.education[idx].period = e.target.value; })}
                        />
                      </label>
                    </div>
                    <label className="dash-field">
                      <span>Notes (one per line)</span>
                      <textarea
                        rows={2}
                        value={edu.notes.join('\n')}
                        onChange={(e) =>
                          mutate((d) => {
                            d.education[idx].notes = e.target.value.split('\n').filter(Boolean);
                          })
                        }
                      />
                    </label>
                    <button
                      type="button"
                      className="dash-del-btn"
                      onClick={() => mutate((d) => { d.education.splice(idx, 1); })}
                    >
                      <Trash2 size={13} />
                      <span>Remove Education</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'skills' && (
            <div className="dash-single-col">
              <div className="dash-form-card">
                <div className="dash-col-head">
                  <h3>Technical Skill Groups</h3>
                  <button
                    type="button"
                    className="hud-pill hud-pill-orange"
                    onClick={() =>
                      mutate((d) => {
                        const grp: SkillGroup = { id: uid('sg'), title: 'New Category', skills: ['Skill 1'] };
                        d.skillGroups.push(grp);
                      })
                    }
                  >
                    <Plus size={14} />
                    <span>Add Skill Group</span>
                  </button>
                </div>
                <div className="dash-grid-2">
                  {draft.skillGroups.map((grp, idx) => (
                    <div key={grp.id} className="dash-repeat-box">
                      <label className="dash-field">
                        <span>Group Title</span>
                        <input
                          type="text"
                          value={grp.title}
                          onChange={(e) => mutate((d) => { d.skillGroups[idx].title = e.target.value; })}
                        />
                      </label>
                      <label className="dash-field">
                        <span>Skills (comma separated)</span>
                        <textarea
                          rows={2}
                          value={grp.skills.join(', ')}
                          onChange={(e) =>
                            mutate((d) => {
                              d.skillGroups[idx].skills = e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean);
                            })
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className="dash-del-btn"
                        onClick={() => mutate((d) => { d.skillGroups.splice(idx, 1); })}
                      >
                        <Trash2 size={13} />
                        <span>Delete Group</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="dash-form-card">
                <div className="dash-col-head">
                  <h3>Languages I Learnt (%)</h3>
                  <button
                    type="button"
                    className="hud-pill hud-pill-orange"
                    onClick={() =>
                      mutate((d) => {
                        const l: LanguageProficiency = { id: uid('pl'), name: 'TypeScript', percent: 40 };
                        d.programmingLanguages.push(l);
                      })
                    }
                  >
                    <Plus size={14} />
                    <span>Add Language</span>
                  </button>
                </div>
                {draft.programmingLanguages.map((lang, idx) => (
                  <div key={lang.id} className="dash-slider-row">
                    <input
                      type="text"
                      value={lang.name}
                      onChange={(e) => mutate((d) => { d.programmingLanguages[idx].name = e.target.value; })}
                    />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={lang.percent}
                      onChange={(e) =>
                        mutate((d) => { d.programmingLanguages[idx].percent = Number(e.target.value); })
                      }
                    />
                    <span>{lang.percent}%</span>
                    <button
                      type="button"
                      className="dash-del-icon"
                      onClick={() => mutate((d) => { d.programmingLanguages.splice(idx, 1); })}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="dash-form-card">
                <h3>Contact &amp; Social Links</h3>
                <div className="dash-grid-2">
                  <label className="dash-field">
                    <span>Email</span>
                    <input
                      type="email"
                      value={draft.profile.email}
                      onChange={(e) => mutate((d) => { d.profile.email = e.target.value; })}
                    />
                  </label>
                  <label className="dash-field">
                    <span>Phone</span>
                    <input
                      type="text"
                      value={draft.profile.phone}
                      onChange={(e) => mutate((d) => { d.profile.phone = e.target.value; })}
                    />
                  </label>
                  <label className="dash-field">
                    <span>Location</span>
                    <input
                      type="text"
                      value={draft.profile.location}
                      onChange={(e) => mutate((d) => { d.profile.location = e.target.value; })}
                    />
                  </label>
                  <label className="dash-field">
                    <span>Formspree Action URL</span>
                    <input
                      type="url"
                      value={draft.profile.formspreeEndpoint}
                      onChange={(e) => mutate((d) => { d.profile.formspreeEndpoint = e.target.value; })}
                    />
                  </label>
                </div>

                <div className="dash-col-head" style={{ marginTop: 14 }}>
                  <h4>Social Links</h4>
                  <button
                    type="button"
                    className="hud-pill hud-pill-glass"
                    onClick={() =>
                      mutate((d) => {
                        const s: SocialLink = {
                          id: uid('soc'),
                          label: 'GitHub',
                          url: 'https://github.com/',
                          icon: 'github',
                          showInTopBar: false
                        };
                        d.socials.push(s);
                      })
                    }
                  >
                    <Plus size={13} />
                    <span>Add Link</span>
                  </button>
                </div>

                {draft.socials.map((soc, idx) => (
                  <div key={soc.id} className="dash-social-row">
                    <input
                      type="text"
                      value={soc.label}
                      onChange={(e) => mutate((d) => { d.socials[idx].label = e.target.value; })}
                    />
                    <select
                      value={soc.icon}
                      onChange={(e) =>
                        mutate((d) => { d.socials[idx].icon = e.target.value as SocialLink['icon']; })
                      }
                    >
                      <option value="instagram">Instagram</option>
                      <option value="linkedin">LinkedIn</option>
                      <option value="figma">Figma</option>
                      <option value="github">GitHub</option>
                      <option value="globe">Website</option>
                    </select>
                    <input
                      type="url"
                      value={soc.url}
                      onChange={(e) => mutate((d) => { d.socials[idx].url = e.target.value; })}
                    />
                    <label className="check-pill">
                      <input
                        type="checkbox"
                        checked={soc.showInTopBar !== false}
                        onChange={(e) =>
                          mutate((d) => { d.socials[idx].showInTopBar = e.target.checked; })
                        }
                      />
                      <span>Top Bar</span>
                    </label>
                    <button
                      type="button"
                      className="dash-del-icon"
                      onClick={() => mutate((d) => { d.socials.splice(idx, 1); })}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'security' && (
            <div className="dash-single-col">
              <div className="dash-form-card">
                <div className="dash-col-head">
                  <div>
                    <span className="drawer-kicker">Access Control</span>
                    <h3>SHA-256 Password Protection</h3>
                  </div>
                  <span className="dash-status-pill is-clean">Active ({authMode})</span>
                </div>
                <p className="about-sub" style={{ marginBottom: 4 }}>
                  Your dashboard editor, file uploads, and portfolio JSON save endpoints are protected by salted SHA-256 password verification and an HttpOnly signed session cookie.
                </p>

                {authMode === 'env' ? (
                  <div className="auth-warn-box">
                    Password is set via the <code>DASHBOARD_PASSWORD_SHA256</code> environment variable on your server. Update that variable to rotate the password.
                  </div>
                ) : (
                  <form onSubmit={handlePasswordChange} className="dash-form-card" style={{ padding: 16 }}>
                    <label className="dash-field">
                      <span>Current Password</span>
                      <input
                        type="password"
                        value={curPwd}
                        onChange={(e) => setCurPwd(e.target.value)}
                        required
                      />
                    </label>
                    <div className="dash-grid-2">
                      <label className="dash-field">
                        <span>New Password (min 6 characters)</span>
                        <input
                          type="password"
                          value={newPwd}
                          onChange={(e) => setNewPwd(e.target.value)}
                          minLength={6}
                          required
                        />
                      </label>
                      <label className="dash-field">
                        <span>Confirm New Password</span>
                        <input
                          type="password"
                          value={confirmPwd}
                          onChange={(e) => setConfirmPwd(e.target.value)}
                          minLength={6}
                          required
                        />
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={pwdUpdating}
                      className="hud-pill hud-pill-orange"
                      style={{ alignSelf: 'flex-start' }}
                    >
                      <Shield size={14} />
                      <span>{pwdUpdating ? 'Updating SHA-256 Hash...' : 'Update Password'}</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
