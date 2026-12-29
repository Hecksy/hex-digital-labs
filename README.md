# Slack Tide release branch

This branch holds only what players get. It shares nothing with `main` or hexdigitallabs.com.

- `payload/slack-tide.asar`: the game. Updates download only this file.
- `release.json`: version, date and what's new.
- `site/`: slacktide.hexdigitallabs.com.
- `desktop/`: installer and zip packaging.

A push builds the installer, tries it on a real Windows machine (install, start, update, start again, uninstall), publishes the downloads, then puts the site up. If the Windows check fails, nothing goes out.
