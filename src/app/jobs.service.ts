import { Injectable } from '@angular/core';
import { CachedDiscovery, DiscoverySettings, GroundedCitation, JobListing, JobPreferences } from './models';
import { StorageService } from './storage.service';
import { JobAnalysisAgentService } from './job-analysis-agent.service';
import { JobMatchingRankingAgentService } from './job-matching-ranking-agent.service';
import { SearchAgentService } from './search-agent.service';

export type DiscoveryStage = 'search' | 'analysis' | 'ranking';

/** Coordinates the three logical capabilities as one discovery workflow. */
@Injectable({ providedIn: 'root' })
export class JobDiscoveryOrchestrator {
  constructor(
    private searchAgent: SearchAgentService,
    private analysisAgent: JobAnalysisAgentService,
    private matchingRankingAgent: JobMatchingRankingAgentService,
    private storage: StorageService
  ) {}

  async discover(
    preferences: JobPreferences,
    settings: DiscoverySettings,
    onStage?: (stage: DiscoveryStage) => void,
    onQueries?: (queries: string[]) => void
  ): Promise<{jobs: JobListing[]; citations: GroundedCitation[]; queries: string[]; cached: boolean}> {
    const cacheKey = this.cacheKey(preferences, settings);
    const cached = this.storage.getCachedDiscovery(cacheKey);
    if (cached && Date.now() - cached.savedAt < settings.cacheHours * 60 * 60 * 1000) {
      onStage?.('ranking');
      return {jobs: this.matchingRankingAgent.rank(cached.jobs, preferences), citations: cached.citations, queries: cached.queries, cached: true};
    }
    if (cached) this.storage.removeCachedDiscovery(cacheKey);
    onStage?.('search');
    const queries = this.searchAgent.generateQueries(preferences, settings.maxQueries);
    if (!queries.length) throw new Error('Select at least one job title in Preferences before searching.');
    onQueries?.(queries);

    onStage?.('analysis');
    const result = await this.analysisAgent.searchAndAnalyze(preferences, queries, settings);

    onStage?.('ranking');
    const discovery: CachedDiscovery = {jobs: result.jobs, citations: result.citations, queries, savedAt: Date.now()};
    this.storage.saveCachedDiscovery(cacheKey, discovery);
    return {jobs: this.matchingRankingAgent.rank(result.jobs, preferences), citations: result.citations, queries, cached: false};
  }

  private cacheKey(preferences: JobPreferences, settings: DiscoverySettings): string {
    const value = JSON.stringify({preferences, maxQueries: settings.maxQueries, maxResults: settings.maxResults});
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
    return (hash >>> 0).toString(36);
  }
}
