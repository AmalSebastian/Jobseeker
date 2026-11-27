import { Injectable } from '@angular/core';
import { JobListing, JobPreferences } from './models';

/** Local, deterministic match scoring, duplicate removal, and ranking. */
@Injectable({ providedIn: 'root' })
export class JobMatchingRankingAgentService {
  rank(jobs: JobListing[], preferences: JobPreferences): JobListing[] {
    const unique = new Map<string, JobListing>();
    for (const job of jobs) {
      const current = unique.get(job.id);
      if (!current || job.description.length > current.description.length) unique.set(job.id, job);
    }
    return [...unique.values()]
      .map(job => this.score(job, preferences))
      .sort((left, right) => right.score - left.score);
  }

  private score(job: JobListing, preferences: JobPreferences): JobListing {
    const synonyms: Record<string, string[]> = {
      '.net 8': ['dotnet', 'asp.net', 'asp.net core', 'c#'],
      'rest apis': ['rest', 'web api', 'http api'], 'postgresql': ['postgres'],
      'aws': ['amazon web services'], 'azure': ['microsoft azure'],
      'playwright': ['browser automation'], 'angular': ['angular 2+']
    };
    const text = `${job.title} ${job.description} ${job.skills.join(' ')}`.toLowerCase();
    const matchedSkills = preferences.skills.filter(skill =>
      [skill.toLowerCase(), ...(synonyms[skill.toLowerCase()] ?? [])].some(alias => text.includes(alias))
    );
    const skillScore = preferences.skills.length ? matchedSkills.length / preferences.skills.length * 100 : 0;

    const experienceText = `${job.experience} ${job.description}`.toLowerCase();
    const experienceRange = experienceText.match(/(\d+)\s*(?:-|to)\s*(\d+)\s*(?:years|yrs)/) ?? experienceText.match(/(\d+)\+?\s*(?:years|yrs)/);
    const years = experienceRange ? Number(experienceRange[1]) : NaN;
    const experienceScore = Number.isNaN(years) ? 50 : years >= preferences.experienceMin && years <= preferences.experienceMax ? 100 : 40;

    const roleTerms = [...new Set(preferences.titles.join(' ').toLowerCase().match(/[a-z0-9+#.]{4,}/g) ?? [])];
    const responsibilityText = job.description.toLowerCase();
    const roleCoverage = roleTerms.length ? roleTerms.filter(term => responsibilityText.includes(term)).length / roleTerms.length : 0;
    const responsibilityScore = Math.round((job.description.length > 100 ? 45 : job.description.length > 30 ? 30 : 15) + roleCoverage * 55);
    const locationScore = preferences.remote && /remote/i.test(job.location) ? 100
      : preferences.locations.some(location => job.location.toLowerCase().includes(location.toLowerCase())) ? 100
      : /remote/i.test(job.location) ? 65 : 25;
    const titleScore = preferences.titles.some(title => job.title.toLowerCase().includes(title.toLowerCase())
      || title.toLowerCase().split(' ').some(word => word.length > 3 && job.title.toLowerCase().includes(word))) ? 100 : 35;

    const score = Math.round(skillScore * .35 + experienceScore * .25 + responsibilityScore * .20 + locationScore * .10 + titleScore * .10);
    const reasons = [
      `${matchedSkills.length} of ${preferences.skills.length} skills matched`,
      Number.isNaN(years) ? 'Experience not stated' : experienceScore === 100 ? 'Experience fits your range' : 'Experience may be outside your range',
      roleCoverage > .25 ? 'Responsibilities align with selected roles' : job.description.length > 30 ? 'Responsibilities need a closer review' : 'Limited responsibility details',
      locationScore >= 65 ? 'Location matches your preference' : 'Location may require a commute',
      titleScore === 100 ? 'Title matches a selected role' : 'Title is adjacent to your selected roles'
    ];
    return {...job, score, reasons};
  }
}
