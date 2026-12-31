# Xifuri (working name)

This repository is a copy of [Bigcapital](https://github.com/bigcapitalhq/bigcapital), with its full history.

- Upstream version: `v0.25.55` (15 December 2026)
- Licence: GNU AGPL v3, see [LICENSE](LICENSE). Copyright stays with the Bigcapital authors and contributors.
- Changes so far: this file, and the workflows below. The app itself is unmodified.

## Before merging newer upstream versions

On 16 December 2026 upstream added `LICENSE.enterprise`. From that point, files in `EE` and `ee`
folders, and the migrations, translations and tests that serve only those features, are not AGPL.
Do not merge them without a Bigcapital Enterprise License.

This version already contains `EE` and `ee` folders. Its root licence makes no exception for them,
but get written confirmation from Bigcapital before selling those features.

## Before deploying

`docker-compose.prod.yml` pulls Bigcapital's own `latest` images and updates them automatically.
Build and use your own images, and remove the `auto-update` service, or this code will not be what runs.

Anyone using a modified version over a network must be offered its source code (AGPL section 13).

## Workflows

Upstream's GitHub Actions are kept in `.github/workflows-upstream` so they do not run here.
Move the ones you want back to `.github/workflows`.
