---
name: unity-upload
description: "This skill should be used when the user asks to commit, push or upload a Unity project to GitHub, or to open a pull request for one. Trigger phrases include \"把 Unity 專案上傳到 GitHub\", \"推這個 Unity 專案\", \"commit 這次的 Unity 修改\", and \"幫 Unity 專案開 PR\". Only uploads work that already exists; use issue-to-pr when an issue still has to be implemented.\n"
---

# Unity Upload

Perform only the git action the user named: a commit is not a push, and a push is not a pull request. Each request counts once.

## Check before committing

1. Review `git status` and the diff. If changes the user may not expect are included, list them and ask.
2. Confirm that `Library/`, `Temp/`, `Obj/`, `Logs/`, `UserSettings/` and build output are ignored. If `.gitignore` is missing or incomplete, propose the additions and ask before writing it.
3. Confirm that each new, moved or deleted asset has its matching `.meta` change. If a `.meta` file is missing, ask the user to open the project in Unity to generate it; never invent one.
4. Look for files over 100 MB, which GitHub rejects, and large binary assets. Suggest Git LFS and set it up only with permission.
5. Look for secrets such as API keys, keystores and `.env`. Stop and tell the user if any are found.
6. For a public repository, warn when paid Asset Store content would be included, since its license normally forbids redistribution.

## Commit and push

- Stage files by name. Follow the message style in the history, or `type: summary` if there is none.
- Stay on the current branch in the user's own repository. In one shared with others, use a separate branch unless the user says otherwise.
- If the remote has newer commits, fetch and integrate them first. Never force-push, and never discard uncommitted work.
- Do not hand-merge conflicts in scenes or prefabs. Use UnityYAMLMerge if available; otherwise ask which version to keep.
- Create a new repository only when asked, private by default.
- For a pull request, describe the change, how it was tested, and any Editor steps. Do not merge it unless asked.

## Access

Use `git` locally, and the connected GitHub tools or a signed-in `gh` for GitHub itself. If access is missing, ask the user to connect GitHub and state what remains to be done. Never ask for a token in chat.

## Final reply

Give the action done, branch, commit or PR link, and anything deliberately left out.
