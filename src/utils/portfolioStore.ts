import { PortfolioData, PortfolioWork } from '../types/portfolio';
import { sha256Hex } from './sha256';

const LOCAL_STORAGE_KEY = 'fuad_3d_portfolio_data_v1';

export interface AuthSessionStatus {
  authenticated: boolean;
  configured: boolean;
  mode: 'file' | 'env' | 'unconfigured';
}

export async function checkAuthSession(): Promise<AuthSessionStatus> {
  const res = await fetch('/api/auth/session', { cache: 'no-store', credentials: 'same-origin' });
  if (!res.ok) {
    throw new Error('Unable to verify session');
  }
  return (await res.json()) as AuthSessionStatus;
}

export async function loginWithPassword(password: string): Promise<void> {
  const passwordHash = await sha256Hex(password);
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ passwordHash })
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || 'Authentication failed');
  }
}

export async function logoutAdmin(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
}

export async function changeDashboardPassword(currentPassword: string, newPassword: string): Promise<void> {
  const [currentHash, newHash] = await Promise.all([sha256Hex(currentPassword), sha256Hex(newPassword)]);
  const res = await fetch('/api/auth/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ currentHash, newHash })
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || 'Could not update password');
  }
}

export async function loadPortfolioData(): Promise<PortfolioData> {
  try {
    const res = await fetch('/api/portfolio', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as PortfolioData;
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
      } catch {
        // Ignore storage quota errors
      }
      return data;
    }
  } catch {
    // Fallback to localStorage if API server is unavailable
  }

  const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (cached) {
    return JSON.parse(cached) as PortfolioData;
  }
  throw new Error('Failed to load portfolio data');
}

export async function savePortfolioData(data: PortfolioData): Promise<{ ok: boolean; persistedToDisk: boolean }> {
  const res = await fetch('/api/portfolio', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(data)
  });
  if (res.status === 401) {
    throw new Error('AUTH_REQUIRED');
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || 'Failed to save portfolio data');
  }
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore
  }
  return { ok: true, persistedToDisk: true };
}

export async function resetPortfolioData(): Promise<PortfolioData> {
  const res = await fetch('/api/portfolio/reset', {
    method: 'POST',
    credentials: 'same-origin'
  });
  if (res.status === 401) {
    throw new Error('AUTH_REQUIRED');
  }
  if (!res.ok) throw new Error('Failed to reset portfolio data');
  const data = (await res.json()) as PortfolioData;
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  return data;
}

export async function uploadAssetFile(file: File): Promise<{ url: string; filename: string }> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch('/api/upload', {
    method: 'POST',
    credentials: 'same-origin',
    body: form
  });
  if (res.status === 401) {
    throw new Error('AUTH_REQUIRED');
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || 'Upload failed');
  }
  return (await res.json()) as { url: string; filename: string };
}

export function distributeWorksIntoRings(works: PortfolioWork[], slotsPerRow = 12): Record<1 | 2 | 3, PortfolioWork[]> {
  const result: Record<1 | 2 | 3, PortfolioWork[]> = { 1: [], 2: [], 3: [] };
  if (works.length === 0) return result;

  const frontOrder = [10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const byRow: Record<1 | 2 | 3, PortfolioWork[]> = { 1: [], 2: [], 3: [] };
  for (const w of works) {
    const row = w.ringRow === 1 || w.ringRow === 2 || w.ringRow === 3 ? w.ringRow : 2;
    byRow[row].push(w);
  }

  const usedInFront = new Set<string>();
  const rows: Array<1 | 2 | 3> = [1, 2, 3];
  const rowLists: Record<1 | 2 | 3, PortfolioWork[]> = { 1: [], 2: [], 3: [] };

  rows.forEach((row) => {
    for (const w of byRow[row]) {
      if (rowLists[row].length < 4 && !usedInFront.has(w.id)) {
        rowLists[row].push(w);
        usedInFront.add(w.id);
      }
    }
  });

  rows.forEach((row) => {
    for (const w of works) {
      if (rowLists[row].length < 4 && !usedInFront.has(w.id)) {
        rowLists[row].push(w);
        usedInFront.add(w.id);
      }
    }
  });

  rows.forEach((row) => {
    const rowShift = row === 1 ? 0 : row === 2 ? 4 : 8;
    for (let i = 0; rowLists[row].length < slotsPerRow; i++) {
      const candidate = works[(i + rowShift) % works.length];
      if (!rowLists[row].some((x) => x.id === candidate.id) || rowLists[row].length >= works.length) {
        rowLists[row].push(candidate);
      }
    }

    const mapped = new Array<PortfolioWork>(slotsPerRow);
    frontOrder.forEach((slotIdx, orderIdx) => {
      mapped[slotIdx] = rowLists[row][orderIdx % rowLists[row].length];
    });
    result[row] = mapped;
  });

  return result;
}
