import { useState, useEffect, useRef, useCallback } from 'react';

// Debounce genérico para campos de busca e filtros
export function useDebounce<T>(value: T, delay = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

// Registro de idempotência para evitar reenvio duplicado ou reenvio ao recarregar a página
const RECENT_SUBMISSIONS_KEY = 'socialsphere_recent_requests';
const DEDUP_WINDOW_MS = 2500;

interface SubmissionRecord {
  fingerprint: string;
  timestamp: number;
}

function loadRecentSubmissions(): SubmissionRecord[] {
  try {
    const raw = sessionStorage.getItem(RECENT_SUBMISSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SubmissionRecord[];
    const now = Date.now();
    return Array.isArray(parsed)
      ? parsed.filter((r) => now - r.timestamp < DEDUP_WINDOW_MS)
      : [];
  } catch {
    return [];
  }
}

function saveRecentSubmission(fingerprint: string) {
  try {
    const current = loadRecentSubmissions();
    const updated = [...current, { fingerprint, timestamp: Date.now() }].slice(-20);
    sessionStorage.setItem(RECENT_SUBMISSIONS_KEY, JSON.stringify(updated));
  } catch {
    // Ignora erro de quota
  }
}

export function isDuplicateRequest(actionKey: string, payloadSummary: string): boolean {
  const fingerprint = `${actionKey}::${payloadSummary.trim().toLowerCase()}`;
  const now = Date.now();
  const recent = loadRecentSubmissions();
  return recent.some((r) => r.fingerprint === fingerprint && now - r.timestamp < DEDUP_WINDOW_MS);
}

export function registerRequest(actionKey: string, payloadSummary: string) {
  const fingerprint = `${actionKey}::${payloadSummary.trim().toLowerCase()}`;
  saveRecentSubmission(fingerprint);
}

// Limpa qualquer estado de formulário na URL ao carregar a página para evitar reenvio no refresh
export function clearReloadResubmissionState() {
  if (typeof window !== 'undefined' && window.history && window.location.search) {
    window.history.replaceState(null, document.title, window.location.pathname + window.location.hash);
  }
}

// Hook com trava de concorrência + debounce de ação + verificação de duplicidade
export function useGuardedSubmit(cooldownMs = 450) {
  const inFlightRef = useRef(false);
  const lastRunRef = useRef(0);

  return useCallback(
    (actionKey: string, payloadSummary: string, fn: () => void, onDuplicate?: () => void): boolean => {
      const now = Date.now();
      if (inFlightRef.current || now - lastRunRef.current < cooldownMs) {
        onDuplicate?.();
        return false;
      }

      if (isDuplicateRequest(actionKey, payloadSummary)) {
        onDuplicate?.();
        return false;
      }

      inFlightRef.current = true;
      lastRunRef.current = now;
      registerRequest(actionKey, payloadSummary);

      try {
        fn();
        return true;
      } finally {
        window.setTimeout(() => {
          inFlightRef.current = false;
        }, cooldownMs);
      }
    },
    [cooldownMs]
  );
}
