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

## Before publishing
- Map layers (see `src/lib/mapStyles.js`): the 2020 and 2024 satellite styles are CC BY-NC-SA 4.0,
  non-commercial only. The 2016 satellite style is CC BY 4.0. Always keep the credit.
  Before adding ads or paid plans, remove the non-commercial styles or get a licence from EOX.
- Never commit anyone's Timeline files.
# mapmyyear
