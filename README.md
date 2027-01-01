# HearAboutMe

Each profile has a named URL:

- [hearabout.me/N3moz](https://hearabout.me/N3moz)
- [hearabout.me/ItzIran](https://hearabout.me/ItzIran)
- [hearabout.me/OwenBates](https://hearabout.me/OwenBates)

## Run locally

From the project folder, run:

```powershell
python ItzIran/preview.py --port 8765
```

Open the same profile paths at `http://127.0.0.1:8765`.

## GitHub Pages

Push `main` to the GitHub repository and configure Pages to publish from the root
of that branch. The existing `CNAME` sets the custom domain to `hearabout.me`.

GitHub Pages may append a trailing slash when serving a profile directory. Each
profile loads directly from its named path.

The local Python server handles the shared view count and Discord webhook.
GitHub Pages serves the profiles and booking form as static files, with manual
Discord delivery available through the copy-brief option.
