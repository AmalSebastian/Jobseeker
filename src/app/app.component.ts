import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DEFAULT_PREFERENCES, DiscoverySettings, JobListing, JOB_TITLES, TrackerStatus } from './models';
import { DiscoveryStage, JobDiscoveryOrchestrator } from './jobs.service';
import { StorageService } from './storage.service';

type Page = 'Dashboard' | 'Job Discovery' | 'Job Preferences' | 'Saved Jobs' | 'Application Tracker' | 'Settings';
@Component({ selector: 'app-root', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './app.component.html' })
export class AppComponent {
  readonly today = new Date();
  readonly page = signal<Page>('Dashboard'); readonly busy = signal(false); readonly error = signal(''); readonly citations = signal(0);
  readonly discoveryStage = signal<DiscoveryStage>('search');
  readonly searchQueries = signal<string[]>([]); readonly discoveredSources = signal<{url:string;title:string;verified:boolean}[]>([]); readonly cacheHit = signal(false);
  readonly titles = JOB_TITLES; readonly statuses: TrackerStatus[] = ['Interested','Applied','Interview','Rejected','Offer'];
  readonly customTitle = signal(''); readonly skillInput = signal(''); readonly locationInput = signal(''); readonly showKey = signal(false);
  readonly strongMatches = computed(() => this.store.jobs().filter(j => j.score >= 75).length);
  readonly trackedJobs = computed(() => this.store.tracker().map(t => ({...t, job: this.findJob(t.jobId)})).filter(x => x.job));
  constructor(readonly store: StorageService, private discovery: JobDiscoveryOrchestrator) {
    if (!this.store.preferences().titles.length) this.store.savePreferences(DEFAULT_PREFERENCES);
  }
  navigate(page: Page): void { this.page.set(page); this.error.set(''); }
  hasTitle(title: string): boolean { return this.store.preferences().titles.includes(title); }
  toggleTitle(title: string, checked: boolean): void { const p = this.store.preferences(); this.store.savePreferences({...p, titles: checked ? [...new Set([...p.titles,title])] : p.titles.filter(x=>x!==title)}); }
  addTitle(): void { const title=this.customTitle().trim(); if(title) { this.toggleTitle(title,true); this.customTitle.set(''); } }
  addSkill(): void { const value=this.skillInput().trim(); if(value) { const p=this.store.preferences(); this.store.savePreferences({...p,skills:[...new Set([...p.skills,value])]}); this.skillInput.set(''); } }
  removeSkill(value:string):void { const p=this.store.preferences(); this.store.savePreferences({...p,skills:p.skills.filter(x=>x!==value)}); }
  addLocation():void { const value=this.locationInput().trim(); if(value){const p=this.store.preferences();this.store.savePreferences({...p,locations:[...new Set([...p.locations,value])]});this.locationInput.set('');} }
  removeLocation(value:string):void {const p=this.store.preferences();this.store.savePreferences({...p,locations:p.locations.filter(x=>x!==value)});}
  setRange(which:'experienceMin'|'experienceMax',value:string):void {const p=this.store.preferences();this.store.savePreferences({...p,[which]:Number(value)});}
  setRemote(value:boolean):void {this.store.savePreferences({...this.store.preferences(),remote:value});}
  setDiscoverySetting(key:keyof DiscoverySettings,value:string|boolean):void {
    const settings=this.store.discoverySettings();
    const bounds:Partial<Record<keyof DiscoverySettings,{min:number;max:number}>>={maxQueries:{min:1,max:8},maxResults:{min:1,max:15},cacheHours:{min:1,max:72}};
    const bound=bounds[key]; const safe=typeof value==='boolean'?value:Math.max(bound?.min??1,Math.min(bound?.max??72,Math.floor(Number(value)||1)));
    this.store.saveDiscoverySettings({...settings,[key]:safe});
  }
  async search():Promise<void> {
    this.navigate('Job Discovery'); this.busy.set(true); this.error.set(''); this.cacheHit.set(false);
    try { const p=this.store.preferences(); const result=await this.discovery.discover(p,this.store.discoverySettings(),stage=>this.discoveryStage.set(stage),queries=>this.searchQueries.set(queries)); this.store.saveJobs(result.jobs); this.store.lastSearch.set(new Date().toISOString()); localStorage.setItem('js_last_search',JSON.stringify(new Date().toISOString())); this.citations.set(result.citations.length); this.searchQueries.set(result.queries); this.discoveredSources.set(result.jobs.map(job=>({url:job.sourceUrl,title:`${job.title} — ${job.company}`,verified:!!job.sourceVerified}))); this.cacheHit.set(result.cached); }
    catch(e){this.error.set(e instanceof Error?e.message:'Search failed. Please try again.');} finally {this.busy.set(false);}
  }
  save(job:JobListing):void {this.store.saveJob(job);}
  isSaved(id:string):boolean{return this.store.saved().some(j=>j.id===id);}
  statusFor(id:string):TrackerStatus|'' { return this.store.tracker().find(t=>t.jobId===id)?.status??''; }
  setStatus(id:string,event:Event):void {const value=(event.target as HTMLSelectElement).value as TrackerStatus;if(value)this.store.setStatus(id,value);}
  openJob(job:JobListing):void {if(/^https?:$/.test(new URL(job.sourceUrl).protocol)) window.open(job.sourceUrl,'_blank','noopener,noreferrer');}
  openLinkedInSearch():void {
    const preferences=this.store.preferences();
    const url=new URL('https://www.linkedin.com/jobs/search/');
    const titles=preferences.titles.slice(0,5);
    if(titles.length) url.searchParams.set('keywords',titles.map(title=>`"${title}"`).join(' OR '));
    const location=preferences.locations[0] || (preferences.remote?'Remote':'');
    if(location) url.searchParams.set('location',location);
    window.open(url.toString(),'_blank','noopener,noreferrer');
  }
  findJob(id:string):JobListing|undefined{return [...this.store.jobs(),...this.store.saved()].find(j=>j.id===id);}
  scoreColor(score:number):string{return score>=80?'high':score>=60?'medium':'low';}
  relative(value:string):string{if(!value)return 'Never';const days=Math.floor((Date.now()-new Date(value).getTime())/86400000);return days<=0?'Today':days===1?'Yesterday':`${days} days ago`;}
  trackById(_index:number,job:JobListing):string{return job.id;}
}
