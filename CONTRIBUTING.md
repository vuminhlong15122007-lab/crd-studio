# Contributing to CRD Studio

A small diagram that reproduces a bug is especially useful. Replace personal details with fictional names and remove images, tokens and account information before posting.

## Report a problem

[Open an issue](https://github.com/vuminhlong15122007-lab/crd-studio/issues/new) with the browser version, device, steps to reproduce, expected result and actual result. For layout issues, include a minimal CRD file and the zoom level. Mention whether you used a sample, a local file or a cloud project.

## Submit a change

1. Fork the repository and create a branch for one change. Follow the [local setup](README.md#run-locally).
2. For parser fixes, add a regression case to `test/studio.test.cjs`. Use original, fictional data.
3. Run the following from the repository root.

```sh
node verify.cjs
node --test test/studio.test.cjs
node tools/check-crd.cjs docs/family.crd
```

4. For interface changes, test the sample in the README at desktop and narrow widths. Check search, local save, reopen and SVG export. Include a screenshot without private data. Update the service worker cache version if you change cached assets.
5. Open a pull request explaining what failed, what changed and which checks you ran. Keep changes to cloud configuration separate from interface fixes.

The verifier checks the public asset list and parses all bundled diagrams. A new static asset may require changes to both `verify.cjs` and `public/sw.js`.
