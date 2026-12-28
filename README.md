# Travel Timeline

Turns a Google Maps Timeline export into a 28-second 1080×1920 video, entirely in the browser.

    npm install
    npm run dev     # local development
    npm test
    npm run build   # output in dist/

## Deploy on Vercel
    npx vercel          # preview deployment
    npx vercel --prod   # public site
Or push to a Git repository and import it at vercel.com/new. Settings come from `vercel.json`.

## Usage counts
`api/track.js` keeps daily totals in MongoDB (database `mapmyyear`, collection `daily`).
Unique visitors are counted with a keyed one-way hash of the IP and date, stored in `visitors`
and deleted automatically after two days. Raw IP addresses are never stored.
Set `MONGODB_URI` in the Vercel project's environment variables. Never commit it.
Without it the site works normally and nothing is counted.

## Before publishing
- Map layers (see `src/lib/mapStyles.js`): the 2020 and 2024 satellite styles are CC BY-NC-SA 4.0,
  non-commercial only. The 2016 satellite style is CC BY 4.0. Always keep the credit.
  Before adding ads or paid plans, remove the non-commercial styles or get a licence from EOX.
- Never commit anyone's Timeline files.
# mapmyyear
