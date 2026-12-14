# Photo Guess Quiz — Local Admin + GitHub Push

A local Node.js admin tool for batch-uploading Thai actor / idol photos, entering each person's name, and manually pushing the question bank plus images to a new GitHub repository.

## Requirements

- Node.js 18+ (recommended)
- Git
- GitHub CLI (`gh`)
- A GitHub account

## 1. Install dependencies

Open Terminal / PowerShell in this project folder:

```bash
npm install
```

## 2. Install and sign in to GitHub CLI

Install GitHub CLI from https://cli.github.com/ if it is not already installed.

Then authenticate:

```bash
gh auth login
gh auth setup-git
```

Also make sure Git has your commit identity configured:

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

Use the email associated with your GitHub account (or your GitHub noreply email).

## 3. Create a new GitHub repository

Choose a repository visibility. **Public** is convenient if you plan to publish the quiz with GitHub Pages; **Private** keeps the source and uploaded photos private. Photos in a public repository can be viewed and downloaded by anyone.

From the project folder, run ONE of:

```bash
npm run github:create -- thai-photo-guess-quiz --public
```

or

```bash
npm run github:create -- thai-photo-guess-quiz --private
```

This creates the repository on your GitHub account, initializes Git in this folder, commits the project, adds `origin`, and pushes the initial version.

If you use a different repository name, replace `thai-photo-guess-quiz`.

## 4. Start the local admin server

```bash
npm start
```

Open these addresses in your browser:

- Quiz: http://127.0.0.1:3030/
- Admin (open manually; there is no link from the quiz page): http://127.0.0.1:3030/admin.html

Keep the terminal running while using the admin page. The server intentionally binds to `127.0.0.1` only; do not change this to `0.0.0.0` or expose the admin API publicly.

## 5. Add photos and push

1. Open the Admin page.
2. Choose multiple photos or drag them into the upload area.
3. Enter a name for every photo. Alternate names are comma-separated.
4. Click **Add all to question bank**. Photos are copied into `public/images/` and entries are written to `data/questions.json`.
5. When ready, click **Push to GitHub** and confirm.
6. The server runs Git locally: `git add`, `git commit`, and `git push`.

## Quiz flow

- Choose 10 questions, 30 questions, half of the available total (rounded up), or all available questions.
- Every quiz uses a randomized question order.
- Enter an answer and press **Next** (or Enter). There is no per-question checking or correctness feedback.
- The score and answer review appear only after the final question.
- The results are displayed in a responsive grid. Every tile shows Correct / Incorrect; incorrect answers also show the correct name.
- The results page can be filtered to show all questions or only incorrect answers.

If the question bank contains fewer questions than the selected amount, the quiz uses all available questions.

The public quiz first tries the local `/api/questions` endpoint, then falls back to `public/data/questions.json` for static hosting. The local server also mirrors every saved question-bank update into `public/data/questions.json`; you can run `npm run build:pages` manually as an extra sync before publishing.

## 6. Publish the quiz with GitHub Pages

This project has a Node server for local admin, but GitHub Pages cannot run Node.js. The `public/` folder is the static website to publish.

In GitHub:
1. Open the repository → **Settings** → **Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch `main` and folder `/public`, then Save.

The public quiz HTML currently fetches `/api/questions`, which is available on the local Node server but **not on GitHub Pages**. For GitHub Pages, run the included build step:

```bash
npm run build:pages
```

This copies `data/questions.json` to `public/data/questions.json`. The quiz automatically falls back to that static JSON when `/api/questions` is unavailable. The Push to GitHub button stages this generated file as well.

The local admin server remains the source of truth and continues to work with `/api/questions`.

## Data and security notes

- Images and quiz data stay on your computer until you push.
- GitHub credentials are handled by Git / GitHub CLI, not stored in the browser or project.
- The admin server binds only to localhost.
- Each image is limited to 12 MB; up to 40 images per batch.
- Only JPG, PNG, WEBP and GIF are accepted.
- A public repository makes the uploaded images publicly accessible. Confirm you have permission to publish the photos.
- Use GitHub's repository visibility intentionally. You can change it later in repository settings.
