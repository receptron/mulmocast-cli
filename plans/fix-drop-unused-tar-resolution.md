# Plan: drop the unused `tar` resolution (Dependabot tar alerts)

## Problem
Dependabot reports a series of `tar` advisories (all fixed in tar 8.x) against `yarn.lock`. Nothing in the dependency tree requires `tar` any more: the only `tar` stanza in `yarn.lock` is `tar@7.5.22`, kept alive by `resolutions.tar: "7.5.22"` in `package.json`.

## Change
- Remove `tar` from `resolutions`.
- `yarn install` drops the orphaned `tar@7.5.22` stanza and the packages only it used (`@isaacs/fs-minipass`, `chownr`, `minipass`, `minizlib`, `yallist@^5`). No stanza is added or changed.

## Verification
- `rm -rf node_modules && yarn install --frozen-lockfile`, then lint / build / `typecheck:test` and the unit suites.
- `yarn audit`: summary present, zero advisories.
