# Microbes

A simulation of a tiny ecosystem.

## See it in action

https://cipold.github.io/microbes/

## Screenshot

![Microbes Screenshot](/screenshot.png?raw=true)

## Development

Needs Node.js 22.12 or newer. Install the dependencies:

```bash
npm ci
```

Start the development server with live reload:

```bash
npm run dev
```

Build the site into `dist/`, which can be copied to any folder of a web server:

```bash
npm run build
```

Every push to `master` is built and published to GitHub Pages by [the workflow](.github/workflows/build.yml). This needs a one-time setting in the repository: Settings > Pages > Source: GitHub Actions.
