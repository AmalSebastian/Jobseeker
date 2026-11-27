import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { GroundedCitation, JobListing, JobPreferences } from './models';
import { StorageService } from './storage.service';
import { DiscoverySettings } from './models';

interface AgentResponse {
  status?: string;
  output_text?: string;
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      text?: string;
      annotations?: Array<{ type?: string; url?: string; uri?: string; title?: string }>;
    }>;
  }>;
}
interface ExtractedJob {
  title?: string; company?: string; location?: string; experience?: string;
  description?: string; skills?: string[]; url?: string;
}

/** Uses one managed Antigravity call for public search and grounded extraction. */
@Injectable({ providedIn: 'root' })
export class JobAnalysisAgentService {
  constructor(private http: HttpClient, private storage: StorageService) {}

  async searchAndAnalyze(preferences: JobPreferences, queries: string[], settings: DiscoverySettings): Promise<{jobs: JobListing[]; citations: GroundedCitation[]}> {
    const key = this.storage.apiKey().trim();
    if (!key) throw new Error('Add your Gemini API key in Settings before searching.');
    if (!settings.allowApiRequests) throw new Error('Google API requests are disabled. Open Settings → Cost controls and enable requests after checking your Google project billing and quota. No request was sent.');

    const prompt = `Search the public web once using these targeted queries: ${queries.join('; ')}. Candidate skills: ${preferences.skills.join(', ')}. Search public company career pages and job portals, including LinkedIn and Naukri only when the specific listing is publicly accessible. Do not log in, scrape protected pages, or bypass site restrictions. Extract up to ${settings.maxResults} distinct job listings from this single response. Return ONLY valid JSON in this exact shape: {"jobs":[{"title":"...","company":"...","location":"...","experience":"...","description":"short factual summary","skills":["..."],"url":"exact source URL"}]}. Include a job only if its exact public job-posting URL is among your response citations. Preserve exact source URLs. Do not invent listings, companies, dates, salary, experience, skills, or links. Use empty strings when a field is unavailable.`;

    try {
      this.storage.incrementApiCalls();
      const response = await firstValueFrom(this.http.post<AgentResponse>(
        'https://generativelanguage.googleapis.com/v1beta/interactions',
        {
          agent: 'antigravity-preview-09-2026',
          input: prompt,
          environment: 'remote',
          agent_config: {
            type: 'antigravity',
            model: 'gemini-3.5-flash-lite',
            max_total_tokens: '12000'
          },
          tools: [{type: 'google_search'}, {type: 'url_context'}]
        },
        {headers: {'x-goog-api-key': key, 'Content-Type': 'application/json'}}
      ));

      const citations: GroundedCitation[] = [];
      const blocks = (response.steps ?? []).filter(step => step.type === 'model_output').flatMap(step => step.content ?? []);
      const output = blocks.filter(block => block.type === 'text').map(block => {
        for (const annotation of block.annotations ?? []) {
          const citationUrl = annotation.url ?? annotation.uri;
          if (annotation.type === 'url_citation' && citationUrl && this.validUrl(citationUrl)) {
            citations.push({url: citationUrl, title: annotation.title ?? new URL(citationUrl).hostname});
          }
        }
        return block.text ?? '';
      }).join('\n') || response.output_text || '';

      const jsonText = output.match(/\{[\s\S]*\}/)?.[0];
      if (!jsonText) throw new Error(`The agent did not return readable job data${response.status ? ` (status: ${response.status})` : ''}. Try a broader search or lower the listing limit.`);
      const parsed = JSON.parse(jsonText) as {jobs?: ExtractedJob[]};
      const citedUrls = new Set(citations.map(citation => this.canonical(citation.url)));
      const jobs = (parsed.jobs ?? []).flatMap((item): JobListing[] => {
        const url = item.url && this.validUrl(item.url) ? item.url : '';
        if (!url || !item.title?.trim() || !item.company?.trim()) return [];
        const listingCitations = citations.filter(citation => this.canonical(citation.url) === this.canonical(url));
        return [{
          id: this.canonical(url), title: item.title.trim(), company: item.company.trim(),
          location: item.location?.trim() || 'Not listed', experience: item.experience?.trim() || 'Not listed',
          description: item.description?.trim() || '',
          skills: Array.isArray(item.skills) ? item.skills.filter((skill): skill is string => typeof skill === 'string') : [],
          sourceUrl: url, source: new URL(url).hostname.replace(/^www\./, ''), citations: listingCitations, sourceVerified: listingCitations.length > 0,
          score: 0, reasons: [], discoveredAt: new Date().toISOString()
        }];
      });
      if (!jobs.length) throw new Error(`The agent response contained no usable job listings${response.status ? ` (status: ${response.status})` : ''}. Try fewer queries, a broader location, or a lower result limit.`);
      return {jobs, citations};
    } catch (error) {
      if (error instanceof Error && !(error instanceof HttpErrorResponse)) throw error;
      const response = error as HttpErrorResponse;
      if (response.status === 0) throw new Error('Could not reach Google. Check your connection, browser network access, or CORS details.');
      if (response.status === 401 || response.status === 403) throw new Error('Google rejected this API key or the project is not allowed to use the Antigravity agent. Check the key and project access in AI Studio.');
      if (response.status === 429) {
        const detail = String(response.error?.error?.message ?? '');
        const reset = detail.match(/retry in ([\d.]+s)/i)?.[1] ?? detail.match(/retryDelay["':\s]+([\d.]+s)/i)?.[1];
        throw new Error(`Google rate or free-tier quota limit was reached.${reset ? ` Wait about ${reset} before retrying.` : ' Wait for the quota window to reset, then retry manually. Check AI Studio for the reset window.'} This app will not switch models or retry automatically.`);
      }
      throw new Error(response.error?.error?.message ?? 'The managed agent could not complete this search. Check model access and API settings.');
    }
  }

  private validUrl(value: string): boolean {
    try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
  }
  private canonical(value: string): string {
    const url = new URL(value);
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) if (/^(utm_.+|gclid|fbclid|ref|trackingid)$/i.test(key)) url.searchParams.delete(key);
    url.searchParams.sort();
    return url.toString().replace(/\/$/, '');
  }
}
