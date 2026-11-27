export type TrackerStatus = 'Interested' | 'Applied' | 'Interview' | 'Rejected' | 'Offer';
export interface JobPreferences {
  titles: string[]; locations: string[]; experienceMin: number; experienceMax: number;
  skills: string[]; remote: boolean;
}
export interface JobListing {
  id: string; title: string; company: string; location: string; experience: string;
  description: string; skills: string[]; sourceUrl: string; source: string;
  citations: GroundedCitation[]; sourceVerified?: boolean;
  score: number; reasons: string[]; discoveredAt: string;
}
export interface GroundedCitation { url: string; title: string; }
export interface TrackerEntry { jobId: string; status: TrackerStatus; updatedAt: string; }
export interface DiscoverySettings { maxQueries: number; maxResults: number; cacheHours: number; allowApiRequests: boolean; }
export interface CachedDiscovery { jobs: JobListing[]; citations: GroundedCitation[]; queries: string[]; savedAt: number; }
export const DEFAULT_DISCOVERY_SETTINGS: DiscoverySettings = { maxQueries: 6, maxResults: 10, cacheHours: 6, allowApiRequests: false };
export const DEFAULT_PREFERENCES: JobPreferences = {
  titles: ['Full Stack .NET Developer', 'Angular Developer'],
  locations: ['Bengaluru', 'Remote'], experienceMin: 3, experienceMax: 6,
  skills: ['C#', '.NET 8', 'Angular', 'TypeScript', 'JavaScript', 'MySQL', 'PostgreSQL', 'AWS', 'Azure', 'Docker', 'REST APIs', 'Playwright', 'Selenium'], remote: true
};
export const JOB_TITLES = ['Full Stack .NET Developer','Backend .NET Developer','Angular Developer','React Developer','Automation Tester','Manual Tester','QA Engineer','SDET','Software Engineer','Technical Lead'];
