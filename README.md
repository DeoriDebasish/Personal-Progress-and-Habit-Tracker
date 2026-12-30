# Progress Tracker

A personal site for tracking habits, study, fitness, projects and books. Everything you finish folds into a paper plane, and your sky fills up over the day.

**[Open the demo](https://deoridebasish.github.io/Personal-Progress-and-Habit-Tracker/)** and look around. Its progress is made up, and nothing you do there is saved.

![The Today page says 5 of 9 done and climbing, next to a card with the next task and a ring of paper planes](docs/today.jpg)

It is made for one person. It runs on your own computer, or on the internet behind a password, so that you can also use it on your phone. The progress in the pictures is made up.

<img src="docs/progress.jpg" width="49%" alt="The Progress page, where a paper plane draws a line through the sky with a dot for every day"> <img src="docs/pomodoro.jpg" width="49%" alt="The Pomodoro page, with a large countdown next to a half-folded sheet of paper">

## What it does

- **Today** deals what you planned as cards. Done folds a card into a plane, and Later puts it at the back of the pile.
- **Progress** shows all your days as one flight that you can drag back, with graphs for every area below it.
- **Habits** can have their own weekdays. A day off doesn't break your run.
- **Study**, **Fitness**, **Projects** and **Books** keep your lessons, workouts, weight, steps, tasks and pages.
- **Pomodoro** counts down 25 or 50 minutes while a sheet of paper folds into a plane. It saves nothing.

There is a look for the day and one for the night. Everything stands still for people who ask their computer for less movement.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.19 or newer. Then, in the project folder:

```sh
npm install
npm start
```

This opens the tracker at http://localhost:5210, which only your computer can reach. On Windows you can double-click `Start Progress Tracker.cmd` instead.

Everything you track is saved in `data/progress.json`, with backups of the last 30 days on which something changed. Git ignores that folder, so your progress stays out of the repository.

## Use it on your phone

![Four pages on a phone: Today, Habits, Progress, and Pomodoro at night](docs/phone.jpg)

For this you put your own copy on the internet. It fits the free plan of [Cloudflare](https://www.cloudflare.com), where you need an account.

1. Log in to Cloudflare:

   ```sh
   npx wrangler login
   ```

2. Make a database. This also puts its id in `wrangler.jsonc`, in place of the one that is there.

   ```sh
   npx wrangler d1 create progress-tracker --binding DB
   ```

3. Publish the tracker. The last lines show your address.

   ```sh
   npm run online:publish
   ```

4. Choose a password. Use your own address here, and a page opens where you can type one.

   ```sh
   npm run online:password -- https://progress-tracker.your-name.workers.dev
   ```

   On macOS and Linux, put `PROGRESS_NO_BROWSER=1` in front of the command, and open the address it prints.

5. If you already used the tracker on your computer, take that progress along:

   ```sh
   npm run online:move
   ```

Then open the address on your phone and add it to your home screen. It also works without a connection, and sends what you logged once there is one again.

Your password never leaves your device. The server only gets a key made from it, and keeps a fingerprint of that. The file `online.json` holds the key of your computer. Git ignores it too, and you should never share it.

## Work on the code

It is written in TypeScript with React and Vite. The parts on the pages come from [Astryx](https://github.com/meta/astryx), with a theme of its own. The planes are drawn with [three.js](https://threejs.org), and the graphs with [Recharts](https://recharts.org). Online it is a small Cloudflare Worker with a D1 database.

| Command | What it does |
| --- | --- |
| `npm run dev` | Shows your changes while you work |
| `npm test` | Runs the tests |
| `npm run typecheck` | Checks the types |
| `npm run theme` | Rebuilds the theme after a change in `src/themes/tracker/trackerTheme.ts` |
| `npm run demo:try` | Builds the demo and opens it on your computer |
| `npm run online:try` | Runs the online version at http://localhost:5298, with a test database |
| `npm run online:password -- http://localhost:5298 --local` | Opens the page for choosing the password of that test version |

To try things without touching your own progress, set `PROGRESS_DATA_DIR` to another folder.

| Folder | What is in it |
| --- | --- |
| `src/pages` | One file for each page |
| `src/components` | The parts the pages share |
| `src/sky` | The sky, the planes and how paper folds |
| `src/countdown` | The Pomodoro countdown |
| `src/data` | What is tracked, and how it is saved and counted |
| `src/online` | The password, and working without a connection |
| `src/demo` | The made-up progress of the demo |
| `server` | Saves your progress in a file on your computer |
| `worker` | The program and the database at Cloudflare |

The demo is on GitHub Pages. After every push, [demo.yml](.github/workflows/demo.yml) builds and publishes it.

## Credits

- The clouds are public domain photos, listed in [public/sky/CREDITS.md](public/sky/CREDITS.md).
- The fonts are Bricolage Grotesque, Space Grotesk, JetBrains Mono and Caveat.
- The drawings on empty pages are from [Hairline](https://github.com/lucasmarkes/hairline), and the icons from [Lucide](https://lucide.dev).
- The look is inspired by [andikadevs.space](https://andikadevs.space).
