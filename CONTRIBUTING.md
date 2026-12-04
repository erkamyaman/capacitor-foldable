# Contributing

This guide provides instructions for contributing to this Capacitor plugin.

## Developing

### Local Setup

1. Fork and clone the repo.
1. Install the dependencies.

    ```shell
    npm install
    ```

1. Install SwiftLint if you're on macOS.

    ```shell
    brew install swiftlint
    ```

### Scripts

#### `npm run build`

Build the plugin web assets and generate plugin API documentation using [`@capacitor/docgen`](https://github.com/ionic-team/capacitor-docgen).

It will compile the TypeScript code from `src/` into ESM JavaScript in `dist/esm/`. These files are used in apps with bundlers when your plugin is imported.

Then, Rollup will bundle the code into a single file at `dist/plugin.js`. This file is used in apps without bundlers by including it as a script in `index.html`.

#### `npm run verify`

Build and validate the web and native projects.

This is useful to run in CI to verify that the plugin builds for all platforms.

#### `npm run lint` / `npm run fmt`

Check formatting and code quality, autoformat/autofix if possible.

This template is integrated with ESLint, Prettier, and SwiftLint. Using these tools is completely optional, but the [Capacitor Community](https://github.com/capacitor-community/) strives to have consistent code style and structure for easier cooperation.

## Publishing

Releases are published by the `Publish` workflow when a GitHub release is published. To release:

1. Set the new `version` in `package.json` and add a `## <version> (<date>)` entry to `CHANGELOG.md`.
1. Merge to `main`.
1. Publish a GitHub release whose tag is `v<version>`, for example `v9.0.2`.

The workflow fails if the tag does not match `package.json`, or if `CHANGELOG.md` has no dated `## <version> (YYYY-MM-DD)` heading for the version. It then runs `npm run verify:web` and publishes to npmjs and to GitHub Packages. A registry that already has the version is skipped, so if one of the two publishes fails, use "Re-run failed jobs" to finish the other.

The npm tag is picked from the registry: a prerelease gets `next`, a stable release newer than the current `latest` gets `latest`, and any other stable release, such as a patch for an older major, gets `latest-<major>`.

Pull requests run ESLint, Prettier and `npm run verify:web` in CI.

> **Note**: The [`files`](https://docs.npmjs.com/cli/v7/configuring-npm/package-json#files) array in `package.json` specifies which files get published. If you rename files/directories or add files elsewhere, you may need to update it.
