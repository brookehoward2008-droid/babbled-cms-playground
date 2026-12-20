# BaBBled LLC CMS Playground

A studio CMS for **BaBBled LLC**, Brooke Howard’s editorial, book, and print-ready design studio. The default view is a clean commercial editor. **Guided Mode** turns on the plain-language GRAPH 242 notes, X-Ray explanations, and practice missions when you want the learning layer.

The live studio website and the CMS share one database. Change a page, theme, menu, or plugin in the CMS and the live site updates. Content stays put when the theme changes.

## What you need

Install **Node.js 20 or newer** from [https://nodejs.org](https://nodejs.org). The LTS version is a good choice. npm comes with Node.js.

## Run on a Windows PC or a Mac

1. Open the project folder.
2. Open a terminal in that folder:
   - **Windows:** right-click the folder and choose **Open in Terminal**, or open Command Prompt / PowerShell and `cd` into the folder.
   - **Mac:** open **Terminal** and `cd` into the folder.
3. Install the app once:

```bash
npm install
```

4. Build and start the app:

```bash
npm run build:local
npm start
```

5. Open these addresses in your browser:
   - Live site: [http://127.0.0.1:4173/#/](http://127.0.0.1:4173/#/)
   - CMS: [http://127.0.0.1:4173/#/admin](http://127.0.0.1:4173/#/admin)

Leave the terminal window open while you use the studio. Press `Ctrl+C` in that window when you want to stop the app.

## Run in GitHub Codespaces

1. Open this repository on GitHub.
2. Choose **Code → Codespaces → Create codespace on main**.
3. Wait for the codespace to finish opening. It installs the app for you.
4. In the codespace terminal, build and start the app:

```bash
npm run build:local
npm start
```

5. When Codespaces asks about port **4173**, open it in the browser. Then visit:
   - Live site: the forwarded port 4173 address, ending in `/#/`
   - CMS: the same address with `#/admin` added at the end

If the terminal is empty, run `npm install` first, then `npm run build:local` and `npm start`.

`npm run build` creates the GitHub Pages files, with addresses under `/babbled-cms-playground/`. `npm run build:local` creates files that open at the root of your own computer.

## GitHub Pages

The published studio lives at:

- Live site: [https://brookehoward2008-droid.github.io/babbled-cms-playground/](https://brookehoward2008-droid.github.io/babbled-cms-playground/)
- CMS: [https://brookehoward2008-droid.github.io/babbled-cms-playground/#/admin](https://brookehoward2008-droid.github.io/babbled-cms-playground/#/admin)

The CMS uses hash addresses such as `#/admin` and `#/admin/appearance`, so a refresh on GitHub Pages still opens the right screen. A plain visit to `/babbled-cms-playground/admin` is redirected to `#/admin`.

Edits are saved in that browser, so a phone and a laptop each keep their own practice copy. **Reset to Starter Demo** clears that browser copy and brings back the BaBBled LLC starter studio.

## If you want to experiment freely

On the static site, pages, posts, pictures, menus, themes, plugins, SEO, role, and missions are saved in the browser. Use **Reset to Starter Demo** to put the classroom starter studio back.

## Color guide

- **Blue — Content**: Pages, Blog Posts, Media Library
- **Purple — Design**: Themes, Child Theme CSS, Header / Footer / Sidebar
- **Teal — Structure**: Navigation Menus, Categories & Tags
- **Amber — Extras**: Plugins & Widgets
- **Green — Settings**: SEO & User Roles

## GRAPH 242 map

| Class idea | Where to practice |
| --- | --- |
| Pages vs Posts | Pages and Blog Posts |
| Media and alt text | Media Library |
| Menus and taxonomies | Menus & Tags |
| Themes and child themes | Appearance |
| Plugins and widgets | Plugins & Widgets |
| SEO and user roles | SEO & Roles |
| How the pieces combine | How It Works, plus Live Preview with X-Ray Mode |
