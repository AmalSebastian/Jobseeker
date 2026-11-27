import { Injectable } from '@angular/core';
import { JobPreferences } from './models';

/** Creates the parallel search prompts used by the discovery orchestrator. */
@Injectable({ providedIn: 'root' })
export class SearchAgentService {
  generateQueries(preferences: JobPreferences, maxQueries = 6): string[] {
    const titles = preferences.titles.slice(0, 5);
    const locations = [...new Set([
      ...preferences.locations,
      ...(preferences.remote ? ['Remote'] : [])
    ])].slice(0, 3);
    return titles.flatMap(title => locations.length
      ? locations.map(location => `"${title}" ${location} ${preferences.experienceMin}-${preferences.experienceMax} years jobs`)
      : [`"${title}" ${preferences.experienceMin}-${preferences.experienceMax} years jobs`]
    ).slice(0, Math.max(1, Math.min(8, maxQueries)));
  }
}
