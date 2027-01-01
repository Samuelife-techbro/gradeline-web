# Gradeline

A CGPA planner for the Nigerian 5-point scale. Enter your courses to see your GPA, CGPA and class of degree, then set a target to see the average you need over your remaining units.

Built with React and Vite, hosted on Vercel. The calculations come from the [Gradeline API](https://github.com/Samuelife-techbro/gradeline-api).

## Run it

```bash
cp .env.example .env
npm install
npm run dev
```

Start the API first. Your entries are kept only in your own browser.

## Deploy on Vercel

Import this repository and add the environment variable `VITE_API_URL`, set to the API's Render address. Vite reads it at build time, so redeploy after changing it.

The API only answers this site's production address. Vercel preview addresses are blocked by its CORS rule.
