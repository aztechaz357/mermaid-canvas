# Releasing the extension

**English** | [日本語](release.ja.md)

How to publish the VS Code extension on the Marketplace. Publishing is done by the owner of the repository.

## Versions

- Use `major.minor.patch` in `extension/package.json`. While the version is 0.x, raise minor for new features and patch for fixes only.
- A published version cannot be replaced. Raise the number for every release, even to fix a mistake.
- Write the changes in both `extension/CHANGELOG.md` and `CHANGELOG.ja.md`. The checks fail if the current version is missing.

## Once, before the first release

1. Sign in to the [Marketplace management page](https://marketplace.visualstudio.com/manage) with a Microsoft account and create a publisher. Its ID must match `publisher` in `extension/package.json`.
2. Open **Trusted Publishing** of the publisher and create a policy with the values below. It lets GitHub Actions of this repository publish without an access token.

| Field | Value |
|---|---|
| Policy name | Any name, such as `canvext-for-mermaid` |
| Repository owner | `aztechaz357` |
| Repository | `canvext-for-mermaid` |
| Workflow | `release.yml` |
| Environment | Leave empty |

## Every release

1. Raise the version and write the changelog in a PR, and merge it.
2. Build the package with `npm run package`, install it with `code --install-extension canvext-for-mermaid.vsix`, and try it.
3. Add the tag `v` + version to the commit in main, and push it. **This publishes the extension.**

```powershell
git tag v0.2.0 origin/main
```

```powershell
git push origin v0.2.0
```

4. [Release in GitHub Actions](https://github.com/aztechaz357/canvext-for-mermaid/actions/workflows/release.yml) runs the tests, publishes the package on the Marketplace and adds it to GitHub Releases.
5. After the Marketplace finishes checking it, install it from VS Code and make sure it works.

If the screen has changed, rebuild the images and the usage GIFs with `npm run images`. The GIFs need [ffmpeg](https://ffmpeg.org/). VS Code opens and runs on your screen, so leave the mouse and keyboard alone until it finishes.

## When it stops

- Nothing is published if the tag differs from the version, a changelog lacks the version, the commit is not in main, or a test fails. Fix it in a PR, and add the tag again to the new commit.
- If only the publishing step failed, fix the policy and run the failed jobs again in GitHub Actions. A version that is already published is skipped.
- To publish without GitHub Actions, upload `canvext-for-mermaid.vsix` on the management page.
