# Gambit Chess Academy Student Portal

## Run locally

From this directory:

```sh
npm ci
npm run dev
```

## Publish on GitHub Pages

The GitHub Actions workflow at `.github/workflows/deploy-pages.yml` builds this app and deploys it whenever `dev` or `main` receives a push.

1. Push the repository to GitHub.
2. In the repository, open **Settings → Pages**.
3. Set **Build and deployment → Source** to **GitHub Actions**.
4. Open the **Actions** tab and wait for **Deploy Student Portal to GitHub Pages** to finish.

The site URL will be `https://gambitacademy-karthik.github.io/students-portal/`.

To publish changes, commit and push them to `dev` or `main`.
