# Rabbit Ears

A TV guide and player for free live channels, built to feel like one good television. It runs as a plain web page, with no server and no account.

**Watch:** https://daily-due.github.io/rabbit-ears/

## What it does

- A live picture with a guide, a show finder and a channel list, in one page. Nothing links out.
- Star a show and it goes to the top of Home, with a message when it starts. "Keep my shows on" moves to your next show when one ends.
- Reminders, a sleep timer, captions, split screen, picture-in-picture, calmer adverts, a low-data mode and three text sizes.
- Works with a mouse, a keyboard, a TV remote or a thumb. Type a channel number to jump to it.
- If a channel fails, it tries that channel's other addresses, then offers the same show elsewhere.
- Copies your picks to another device with a QR code. Everything you save stays in your browser.

## Where things come from

- Channels: free streaming services, plus the community list at [iptv-org](https://github.com/iptv-org/iptv). Every address from that list is tested before it is included, and all of them again each week.
- Schedules and artwork: the listings published at [i.mjh.nz](https://github.com/matthuisman/i.mjh.nz).
- Subscription networks are left out on purpose. `tools/lib/rules.mjs` holds those rules.
- Pluto TV only lets its own player show its channels, so those open in one small window that the page controls.

No video is stored or passed on. Your browser fetches each stream directly from its source, and each source decides who may use it. Channel names, logos and artwork belong to their owners, and this project isn't connected with any of them.

## Running it

Needs Node 24 or newer.

```
npm ci
npm run data     # line-up and schedules
npm run art      # logos and artwork (a few minutes the first time)
npm run build    # writes dist/
npm run dev      # http://localhost:4177/rabbit-ears/
npm test
```

GitHub rebuilds and publishes the site every three hours, and tests every stream each Sunday (`.github/workflows`).
