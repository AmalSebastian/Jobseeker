# Jobseeker AI

A client-only Angular job discovery dashboard for a portfolio project. One **Job Discovery Orchestrator** coordinates three logical capabilities: Search Agent prepares targeted queries, Job Analysis Agent uses one managed Antigravity interaction to search public web sources and extract cited listing details, and Job Matching and Ranking Agent deduplicates and scores results locally. Preferences, saved jobs, cached results, and application tracking stay in this browser's local storage; the API key is stored in session storage for the current tab.

## Run locally

Requires Node.js 22 and npm 10.

```bash
npm install
npm start
```

`npm start` runs Angular locally and opens the browser. Add a Google AI Studio API key under **Settings** before running discovery. Create a key in [Google AI Studio](https://aistudio.google.com/app/apikey).

The key is sent directly from the browser to Google. Session storage reduces persistence but does not make a browser key secret; a user of the browser can inspect it. Use a personal key only, never a production or shared key. Requests are disabled until the user acknowledges the billing notice in Settings. Antigravity is available to free-tier projects subject to quotas, but agent tokens and tools may incur charges depending on the project tier and actual use. The app never automatically retries or changes models and sets a best-effort token budget, not a zero-cost guarantee. See Google's [Antigravity agent documentation](https://ai.google.dev/gemini-api/docs/antigravity-agent) and [pricing for agents](https://ai.google.dev/gemini-api/docs/pricing#pricing-for-agents).

## Architecture

- **Search Agent:** builds a configurable set of targeted queries from selected titles, locations, remote preference, and experience range.
- **Job Analysis Agent:** sends those queries in one managed agent request with Google Search and URL Context; only accepts returned jobs whose exact source URL is supported by a citation.
- **Job Matching and Ranking Agent:** locally deduplicates and scores listings against skills, experience, responsibilities, location, and title. No extra AI request is used for ranking.
- **Job Discovery Orchestrator:** coordinates the three steps and reports progress to the UI.

Discovery settings cap the query and listing counts and set a browser cache expiry (1–72 hours). Matching searches reuse cached results without an API request. Settings show API calls made in the current tab. A 429 shows a quota wait message and requires a manual retry after the reset window.

Search coverage and freshness are not guaranteed. Public listings may be incomplete, and protected pages are not accessed. Browser network policy or CORS may prevent requests. The local match score is a preference-based aid, not a prediction of hiring likelihood. This app does not submit applications or verify whether a listing remains open.

## Build

```bash
npm run build
```

The Angular application builder writes static files to `dist/jobseeker/browser`.

## GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds the app with `/Jobseeker/` as its base href and deploys the browser output. Enable **GitHub Actions** as the Pages build and deployment source in repository Settings → Pages. No API key or secret is needed by the workflow. Add your key in the deployed app's Settings.
