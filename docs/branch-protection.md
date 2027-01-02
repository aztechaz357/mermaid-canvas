# Protecting main and managing keys

**English** | [日本語](branch-protection.ja.md)

How `main` is protected, and how to recover when something goes wrong. The owner of the repository changes the settings.

## What is protected

The GitHub [ruleset](https://github.com/aztechaz357/canvext-for-mermaid/rules/30531966) for `main` applies to everyone, including the owner.

| Rule | What it does |
|---|---|
| Pull request required | Nobody can push directly to `main`. No approvals are required, because you cannot approve your own pull request |
| CI required | `all` and `vscode` in GitHub Actions must pass before merging |
| No force pushes | The history of `main` cannot be rewritten |
| No deletion | `main` cannot be deleted |

When you rename the jobs (`all` and `vscode`) in `.github/workflows/ci.yml`, rename them in the ruleset too. Otherwise no pull request can be merged.

## Managing keys

**This protection needs no key.** Releases use Trusted Publishing, so there is currently no key to manage and no `.env` file.

If a key becomes necessary, decide where to keep it as follows.

```mermaid
flowchart TD
  A[A key seems necessary] --> B{Is there a way without a key?}
  B -->|Yes| C[Use OIDC or the gh login]
  B -->|No| D[Create it with the least access and an expiry date]
  D --> E{Where is it used?}
  E -->|On your computer| F[Write it in .env]
  E -->|GitHub Actions| G[Add it to the Actions secrets]
  F --> H[Keep a copy in a password manager]
  G --> H
  H --> I[Replace it before it expires]
```

`.env` is listed in `.gitignore`, so it is not committed. Do not write the value of a key in issues, pull requests or chats either.

## Recovering a key

Restore a deleted key from its copy. If a key may have leaked, revoke it before removing it from the history.

```mermaid
flowchart TD
  A[Notice a problem with a key] --> B{May it have leaked?}
  B -->|Yes| C[Revoke it at the issuer immediately]
  C --> D[Look for signs of use]
  D --> E[Create a new key]
  B -->|No| F{Is there a copy that has not expired?}
  F -->|Yes| G[Restore .env from the copy]
  F -->|No| H[Revoke the old key]
  H --> E
  E --> I[Replace it in .env, the secrets and the copy]
  G --> J[Make sure it works]
  I --> J
```

## Recovering main

Turn the protection off only when a pull request cannot fix the problem.

```mermaid
flowchart TD
  A[Trouble with main] --> B{What happened?}
  B -->|A direct push was rejected| C[Move it to a feature branch and open a pull request]
  B -->|A wrong change was merged| D[Create a pull request with Revert]
  D --> E[Merge it after CI passes]
  B -->|CI does not finish and blocks merging| F{Do the job names match the rules?}
  F -->|Yes| G[Fix CI or run it again]
  F -->|No| H[Fix the names in the ruleset]
  B -->|A pull request cannot fix it| I[Set the ruleset to Disabled]
  I --> J[Fix the problem]
  J --> K[Set it back to Active immediately]
  K --> L[Make sure the rules apply]
  B -->|The ruleset is gone| M[Create it again from the table above]
  M --> L
```

On the website, change it in **Settings → Rules → Rulesets** of the repository. To turn it off with a command:

```powershell
gh api -X PUT repos/aztechaz357/canvext-for-mermaid/rulesets/30531966 -f enforcement=disabled
```

To turn it back on:

```powershell
gh api -X PUT repos/aztechaz357/canvext-for-mermaid/rulesets/30531966 -f enforcement=active
```

To check the rules that apply (there should be four):

```powershell
gh api repos/aztechaz357/canvext-for-mermaid/rules/branches/main --jq '.[].type'
```
