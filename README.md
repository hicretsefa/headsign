# headsign

A live flip-dot bus sign for Sheridan's three campuses. Open it, see which bus you can still catch, run.

**[headsign.vercel.app](https://headsign.vercel.app)**

![The front of a red bus. The sign says which bus is next, the windshield has a list of departures and a live map](docs/davis.jpg)

Davis, HMC and Trafalgar are in three different cities, and four bus companies cover them. None of their apps show you the other ones. This one does.

- live times and bus positions from Brampton Transit, MiWay and Oakville Transit, plus the GO timetable
- tells you when to leave, based on how long you walk to the stop
- "class on another campus?" plans the whole trip and warns you when a late bus is about to break your transfer
- the sky is the real sky. sun position, clouds, rain (yes the wipers work)
- [wall mode](https://headsign.vercel.app/sign/davis) for a spare monitor
- [write your own sign](https://headsign.vercel.app/say?n=404&t=sleep+not+found) and send it to someone
- put the sign in your own readme, [like this](#in-your-readme)

<p>
<img src="docs/phone.jpg" width="250" alt="On a phone the whole screen is the bus">
<img src="docs/wall.jpg" width="540" alt="Wall mode, only flip dots">
</p>

## How it works

There's no backend server and no api keys.

**Timetables.** Agencies publish GTFS zips, which are csv files, some of them huge. `npm run data` streams 7.4 million rows, keeps only what touches the campuses and writes a few small json files. A GitHub Action does it again every Monday.

**Live data.** The site pulls the GTFS-realtime feeds (protobuf), decodes them and merges them with the timetable. If a trip hasn't started yet there's no live data for it, so most apps just show the schedule. But the feed says which bus is going to run it. So I look at what that bus is doing right now, and if it's stuck on its previous run, your bus is late too. That's the "bus on its way" label.

**Campus to campus.** It's [RAPTOR](https://www.microsoft.com/en-us/research/publication/round-based-public-transit-routing/), the algorithm a lot of real trip planners are based on, run ahead of time for every departure in the next 6 weeks. When you open the page it only has to check if the transfers still work with the live delays. The tests compare it with a dumb brute force search on 150 random networks.

**The sign.** One canvas, a 5x7 font I drew by hand and doubled with the scale2x trick for the big numbers. Only the dots that are turning get redrawn, so an idle sign costs nothing. The clack is generated too, there's no audio file.

**How late is it, usually?** Postgres does this one alone: `pg_cron` wakes up every 2 minutes, asks the site what's leaving, and stores the delay. See [supabase/schema.sql](supabase/schema.sql).

## In your readme

![A flip-dot sign that says hi and then shows the next two buses](https://headsign.vercel.app/sign.svg?campus=trafalgar&n=hi&t=this+one+is+live+too)

```md
![next bus](https://headsign.vercel.app/sign.svg?campus=trafalgar&n=hi&t=this+one+is+live+too)
```

`campus` is davis, hmc or trafalgar. `n` and `t` are optional, that's the big text on the left and the small one next to it. Github only lets you put images, no javascript, so the whole thing is one svg. Every dot knows what it does on each page of the sign, and css turns it over when it's time.

## Things that bit me

- MiWay's feed doesn't connect platforms to their terminal, so City Centre is matched by name
- GO's `stop_times.txt` isn't in order. some trips went back in time
- trip ids repeat every weekday. At night the app happily matched tomorrow's bus with a bus that was driving right now
- after 23:00 all the 5am buses disappeared, because they belong to "tomorrow". a test caught it before I did

## Run it

Needs Node 22.18 or newer.

```bash
npm install
npm run dev        # localhost:3101
npm run data       # rebuild timetables, takes ~20s after the downloads
npm test           # unit tests
npm run build && npm run e2e
```

## Data

- Brampton Transit, [open data](https://geohub.brampton.ca/), CC BY 4.0
- MiWay, City of Mississauga [developer data](https://www.mississauga.ca/miway-transit/developer-download/)
- Oakville Transit [open data](https://portal-exploreoakville.opendata.arcgis.com/)
- GO Transit: Data used in this product or service is provided with the permission of Metrolinx. Metrolinx makes no representations or warranties of any kind, express or implied, with respect to the Data and assumes no responsibility for the accuracy or currency of the data used in this product or service.
- map by [OpenFreeMap](https://openfreemap.org), data from [OpenStreetMap](https://www.openstreetmap.org/copyright). weather by [Open-Meteo](https://open-meteo.com). font is [Overpass](https://github.com/RedHatOfficial/Overpass) (OFL)

Student project. Not run by or connected to Sheridan College or any transit agency. Code is MIT.
