export type RingRow = 1 | 2 | 3;

export type WorkKind = 'project' | 'certificate' | 'highlight';

export interface SocialLink {
  id: string;
  label: string;
  url: string;
  icon: 'instagram' | 'linkedin' | 'figma' | 'github' | 'globe' | 'x';
  showInTopBar?: boolean;
}

export interface StatItem {
  id: string;
  value: string;
  label: string;
}

export interface PortfolioWork {
  id: string;
  kind: WorkKind;
  title: string;
  subtitle: string;
  category: string;
  year: string;
  ringRow: RingRow;
  accentColor: string;
  theme: 'dark' | 'light' | 'cobalt' | 'ember' | 'emerald' | 'ocean';
  image: string;
  rawImage?: string;
  cardHeadline?: string;
  cardSubline?: string;
  cardBadge?: string;
  cardMetric?: string;
  tags: string[];
  description: string[];
  liveUrl?: string;
  repoUrl?: string;
  pdfUrl?: string;
  issuer?: string;
  credentialLevel?: string;
  credentialId?: string;
  featured?: boolean;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  period: string;
  bullets: string[];
}

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  period: string;
  notes: string[];
}

export interface SkillGroup {
  id: string;
  title: string;
  skills: string[];
}

export interface LanguageProficiency {
  id: string;
  name: string;
  percent: number;
  note?: string;
}

export interface SpeakingLanguage {
  id: string;
  name: string;
  level: string;
}

export interface HobbyItem {
  id: string;
  title: string;
  description: string;
  url: string;
  icon: string;
}

export interface HeroProfile {
  brandMark: string;
  fullName: string;
  roleTitle: string;
  introLine1Prefix: string;
  introLine1Italic: string;
  introLine2Prefix: string;
  introLine2Italic: string;
  introLine2Suffix: string;
  leftCaption: string;
  rightCaption: string;
  avatarUrl: string;
  cvUrl: string;
  cvFilename: string;
  aboutBio: string;
  summaryBio: string;
  location: string;
  email: string;
  phone: string;
  portfolioUrl: string;
  formspreeEndpoint: string;
  availabilityBadge: string;
}

export interface PortfolioData {
  profile: HeroProfile;
  stats: StatItem[];
  socials: SocialLink[];
  works: PortfolioWork[];
  experience: ExperienceItem[];
  education: EducationItem[];
  skillGroups: SkillGroup[];
  programmingLanguages: LanguageProficiency[];
  speakingLanguages: SpeakingLanguage[];
  hobbies: HobbyItem[];
}
