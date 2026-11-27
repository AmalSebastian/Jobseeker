import { Injectable, signal } from '@angular/core';
import { CachedDiscovery, DEFAULT_DISCOVERY_SETTINGS, DEFAULT_PREFERENCES, DiscoverySettings, JobListing, JobPreferences, TrackerEntry } from './models';

@Injectable({ providedIn: 'root' })
export class StorageService {
  readonly preferences = signal<JobPreferences>(this.read('js_preferences', DEFAULT_PREFERENCES));
  readonly saved = signal<JobListing[]>(this.read('js_saved', []));
  readonly tracker = signal<TrackerEntry[]>(this.read('js_tracker', []));
  readonly apiKey = signal<string>(this.readSessionKey());
  readonly discoverySettings = signal<DiscoverySettings>(this.read('js_discovery_settings', DEFAULT_DISCOVERY_SETTINGS));
  readonly apiCalls = signal<number>(this.readSessionNumber('js_api_calls'));
  readonly jobs = signal<JobListing[]>(this.read('js_jobs', []));
  readonly lastSearch = signal<string>(this.read('js_last_search', ''));

  private read<T>(key: string, fallback: T): T {
    try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; } catch { return fallback; }
  }
  private readSessionKey(): string {
    try {
      const existing = sessionStorage.getItem('js_api_key');
      const legacy = localStorage.getItem('js_api_key');
      if (!existing && legacy) sessionStorage.setItem('js_api_key', legacy);
      localStorage.removeItem('js_api_key');
      return existing || legacy || '';
    } catch { return ''; }
  }
  private readSessionNumber(key: string): number { try { return Number(sessionStorage.getItem(key)) || 0; } catch { return 0; } }
  private write<T>(key: string, value: T): void { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Private browsing or quota limits. */ } }
  savePreferences(value: JobPreferences): void { this.preferences.set(value); this.write('js_preferences', value); }
  saveJobs(value: JobListing[]): void { this.jobs.set(value); this.write('js_jobs', value); }
  saveApiKey(value: string): void { this.apiKey.set(value); try { sessionStorage.setItem('js_api_key', value); localStorage.removeItem('js_api_key'); } catch { /* Session storage may be disabled. */ } }
  saveDiscoverySettings(value: DiscoverySettings): void { this.discoverySettings.set(value); this.write('js_discovery_settings', value); }
  incrementApiCalls(): void { const calls = this.apiCalls() + 1; this.apiCalls.set(calls); try { sessionStorage.setItem('js_api_calls', String(calls)); } catch { /* Optional usage indicator. */ } }
  getCachedDiscovery(key: string): CachedDiscovery | null { try { const value = localStorage.getItem(`js_cache_${key}`); return value ? JSON.parse(value) as CachedDiscovery : null; } catch { return null; } }
  saveCachedDiscovery(key: string, value: CachedDiscovery): void { this.write(`js_cache_${key}`, value); }
  removeCachedDiscovery(key: string): void { try { localStorage.removeItem(`js_cache_${key}`); } catch { /* Ignore unavailable storage. */ } }
  saveJob(job: JobListing): void { const next = [job, ...this.saved().filter(item => item.id !== job.id)]; this.saved.set(next); this.write('js_saved', next); }
  removeSaved(id: string): void { const next = this.saved().filter(job => job.id !== id); this.saved.set(next); this.write('js_saved', next); }
  setStatus(jobId: string, status: TrackerEntry['status']): void {
    const next = [{ jobId, status, updatedAt: new Date().toISOString() }, ...this.tracker().filter(item => item.jobId !== jobId)];
    this.tracker.set(next); this.write('js_tracker', next);
  }
  clear(): void {
    for (const key of ['js_preferences','js_saved','js_tracker','js_api_key','js_jobs','js_last_search','js_discovery_settings']) localStorage.removeItem(key);
    try { for (const key of Object.keys(localStorage)) if (key.startsWith('js_cache_')) localStorage.removeItem(key); sessionStorage.clear(); } catch { /* Ignore unavailable storage. */ }
    location.reload();
  }
}
