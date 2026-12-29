---
name: unity-review
description: "This skill should be used when the user wants a Unity project read, explained, debugged or assessed without changing it. Trigger phrases include \"看我的 Unity 專案\", \"分析這份 Unity 專案\", \"這個專案架構怎麼樣\", \"為什麼會掉幀\", \"檢查 GC 和效能\", \"這個 Unity 報錯是什麼原因\", and \"review my Unity project\". Read-only; use unity-edit when the user asks for a change, and code-review:code-review for reviewing a PR or diff.\n"
---

# Unity Review

Read the project and report. This skill is strictly read-only: create, edit, move or delete nothing inside the project, including reports, logs and generated files. Do not open the project in the Unity Editor or run a build, because both write files.

## Read the project

1. Locate the root: the folder that holds `Assets/`, `Packages/` and `ProjectSettings/`. If it is unavailable, ask the user to connect the folder, attach the project, or name its repository.
2. Read `ProjectSettings/ProjectVersion.txt` and `Packages/manifest.json` for the Unity version, render pipeline and packages. Check that every API mentioned or suggested exists in that version.
3. List the whole tree, skipping `Library/`, `Temp/`, `Obj/`, `Logs/`, `UserSettings/` and `Build*/`.
4. Read all first-party C# scripts, `.asmdef` files and shaders. For third-party code, note only what it is and how it is used.
5. Read the scenes, prefabs and ScriptableObjects that bear on the question; search their YAML by script GUID to see where a component is used.
6. For a very large project, begin with the entry points and the systems the question concerns, and state plainly which parts were not read.

## Analyze

- **Explain**: describe the modules, their dependencies, startup order, and how data flows from input to simulation to view.
- **Debug**: trace the error from the stack trace or symptom to its cause, with file and line. Separate what the code proves from what needs a test in the Editor.
- **Performance or quality**: use `references/checklist.md`.

Performance judged from source alone is a hypothesis. Name the Profiler marker or measurement that would confirm it, and use the user's Profiler data when supplied.

## Report

1. Answer the question first.
2. List findings by impact, each with file and line, why it matters, and the proposed fix. Show short snippets in the reply where useful.
3. Close by saying that no files were changed, and ask which fixes, if any, the user wants applied. Number the fixes so the user can choose.

An agreement such as "修 1 和 3" permits only those fixes; continue with unity-edit.
