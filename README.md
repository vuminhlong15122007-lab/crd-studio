# CRD Studio

[Open the live editor](https://crd-studio.onrender.com/) · [Try a small diagram](docs/family.crd) · [Contribute](CONTRIBUTING.md)

CRD Studio turns a plain-text file into an interactive map of characters, families and organizations. Write a relationship once, then follow it in the diagram or review its changes in a Git diff. The editor uses Vietnamese labels. You can work locally without an account.

![The CRD source for the Lâm family beside its diagram, showing two parents, a child and two friends](docs/editor.jpg)

## Make your first edit

1. Open the [editor](https://crd-studio.onrender.com/) and choose **Mẫu** (samples) → **Gia tộc họ Lâm**. Save any open work first.
2. Open **Mã CRD** (source). Change `character D "Trần Yến"` to `character D "An"`. Keep the ID `D` so that `friend C D` still points to the same person.
3. Select **Dựng sơ đồ** (build diagram). Find the new name in the search box. The diagram should still show five people and four relationships.
4. Use **Lưu trên máy** for an editable local copy. Choose **Xuất** to download SVG or PNG for sharing.

The [example file](docs/family.crd) shows how to group parents. The statement `biological (A, B) -> C` links both A and B to their child C. Each character has a stable ID and a display name.

## Run locally

Use Node.js 22 or 24 for verification and Python 3 for a local HTTP server. No package installation is required.

```sh
git clone https://github.com/vuminhlong15122007-lab/crd-studio.git
cd crd-studio
node verify.cjs
node --test test/studio.test.cjs
python3 -m http.server 8080 --bind 127.0.0.1 --directory public
```

Open [localhost:8080](http://localhost:8080). Serving the app over HTTP lets the browser load the layout worker and sample files. For local-only work, stay signed out and save to your device. Cloud sign-in and sync use an external service. A local checkout still contains the hosted service configuration.

## Check a diagram without opening a browser

The command-line checker uses the same language parser as the editor. It reads UTF-8 files locally, reports line and column numbers for errors, and checks every file you pass in.

```sh
node tools/check-crd.cjs docs/family.crd
# docs/family.crd: 5 nodes, 4 relationships
node tools/check-crd.cjs - < docs/family.crd
```

Exit codes are 0 for successful parsing, 1 for invalid CRD and 2 for a file or invocation error. Warnings alone do not fail the check. Layout and export still require the editor.

## Development

| Area | Start here |
| --- | --- |
| Syntax, diagnostics and relationship rules | [language.js](public/src/language.js) |
| Diagram compilation and placement | [compile.js](public/src/compile.js), [layout.js](public/src/layout.js) |
| Drawing and exports | [svg.js](public/src/svg.js), [export.js](public/src/export.js) |
| Static build checks | [verify.cjs](verify.cjs) |
| Automated checks | [GitHub Actions](https://github.com/vuminhlong15122007-lab/crd-studio/actions/workflows/verify.yml) |

## License

The original application code, CLI, tests and documentation are available under the [MIT License](LICENSE). The bundled sample collections in `public/examples.js` and `public/samples/`, third-party content and user-created projects are excluded from this grant.
