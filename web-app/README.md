# Gambit Chess Academy Student Portal

## Run locally

From this directory:

```sh
npm ci
npm run dev
```

## Publish on GitHub Pages

The GitHub Actions workflow at `../.github/workflows/deploy-pages.yml` builds this app and deploys it whenever `dev` or `main` receives a push.

1. Push the repository to GitHub.
2. In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
3. In Wix, add a CNAME DNS record with host `app` and value `gambitacademy-karthik.github.io`.
4. Open **Actions** and wait for **Deploy Student Portal to GitHub Pages** to finish.

The GitHub Pages URL is `https://gambitacademy-karthik.github.io/students-portal/`. To use `https://app.gambitchessacademy.com/`, set that custom domain in **Settings → Pages** and add a Wix CNAME record with host `app` and value `gambitacademy-karthik.github.io`. The `www.gambitchessacademy.com` Wix site remains unchanged.

To publish changes, commit and push them to `dev` or `main`.

## Install as an app

The portal includes a web app manifest and a service worker. Open the deployed site over HTTPS, then use the browser's **Install app** or **Add to Home Screen** option. The service worker caches the app shell and built assets after an online visit; Supabase data and third-party chess resources still require an internet connection.
