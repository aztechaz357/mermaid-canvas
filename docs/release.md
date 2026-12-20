# Releasing the extension

**English** | [日本語](release.ja.md)

How to publish the VS Code extension on the Marketplace. Publishing is done by the owner of the repository.

## Versions

- Use `major.minor.patch` in `extension/package.json`. While the version is 0.x, raise minor for new features and patch for fixes only.
- A published version cannot be replaced. Raise the number for every release, even to fix a mistake.
- Write the changes in both `extension/CHANGELOG.md` and `CHANGELOG.ja.md`. The checks fail if the current version is missing.

## Once, before the first release

1. Decide the license, and put it in `extension/LICENSE` and in the root of the repository.
2. Sign in to the [Marketplace management page](https://marketplace.visualstudio.com/manage) with a Microsoft account and create a publisher. Its ID must match `publisher` in `extension/package.json`.

## Every release

1. Raise the version and write the changelog in a PR, and merge it.
2. Build the package with `npm run package`, install it with `code --install-extension mermaid-canvas.vsix`, and try it.
3. Upload `mermaid-canvas.vsix` on the management page. No access token is needed this way.
4. After the Marketplace finishes checking it, install it from VS Code and make sure it works.
5. Add the tag `v` + version to the released commit.

If the screen has changed, rebuild the images with `npm run images`.
