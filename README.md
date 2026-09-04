# InterviewAce

Practice the interview before you take it.

InterviewAce is an AI-powered interview coach that runs realistic behavioral, technical, and company-fit interview sessions. You answer questions in your own words and get structured feedback on each response, plus a closing reflection at the end of the session.

**Live demo:** [interviewace-gamma.vercel.app](https://interviewace-gamma.vercel.app)

## What it does

- **Three session types.** Behavioral (STAR-method scenarios), technical (data structures, algorithms, system design), and company fit (culture, motivation, values).
- **One question at a time.** The coach asks a question, you answer, and it gives brief constructive feedback before moving on. No canned scripts.
- **Closing summary.** When you end a session, the coach reviews what you did well, what to work on, and one thing to remember for your real interview.
- **Free to try.** Every visitor gets five sessions per day. No sign-up required.

## Tech

- **Framework:** [Next.js 15](https://nextjs.org/) (App Router) with TypeScript
- **Model:** [Claude Haiku 4.5](https://www.anthropic.com/claude) via the Anthropic SDK
- **Rate limiting:** [Upstash Redis](https://upstash.com/) with a sliding-window limiter (5 requests per IP per day)
- **Styling:** Tailwind CSS 4 with a custom design token system
- **Hosting:** Vercel

## Design choices

- **Cost protection is a first-class concern.** Rate limiting lives in the API route, not the client, so it cannot be bypassed. Max tokens per response is capped, and total conversation size is validated on every request. Anthropic-side spending limits provide a hard cap as a final backstop.
- **API key stays server-side.** All Claude calls happen from a Next.js API route. The key is never sent to the browser.
- **Two prompts, one route.** The API route uses a `mode` parameter to switch between interview-mode (ask questions and give feedback) and summary-mode (produce a structured closing reflection). This keeps the surface area small and the client simple.
- **The interface is quiet on purpose.** The interview is the product. The UI should recede so the questions and answers do the work.

## Running locally

You need Node.js 18+ and accounts with Anthropic and Upstash.

1. Clone and install:
```bash
   git clone https://github.com/DrewTico/interviewace.git
   cd interviewace
   npm install
```

2. Create `.env.local` at the project root:
```env
   ANTHROPIC_API_KEY=sk-ant-...
   UPSTASH_REDIS_REST_URL=https://...upstash.io
   UPSTASH_REDIS_REST_TOKEN=...
```

3. Start the dev server:
```bash
   npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000).

## Project structure

```
app/
  api/
    interview/
      route.ts        API route: rate limiting, validation, Claude call
  layout.tsx          Root layout: fonts, metadata
  page.tsx            Landing, interview, and summary views
  globals.css         Design tokens and base styles
```

## Notes

Built by [Andrew Castro-Guerrero](https://www.linkedin.com/in/andrewcastro-guerrero/).