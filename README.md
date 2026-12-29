# Guides structure API example

A Codio extension that reads and changes the structure of a guide: chapters, sections, pages, layouts, page actions and audio. Every button shows one part of the [guides structure API](https://codio.github.io/client/codioIDE.guides.structure.html), so you can copy the part you need from `index.js`.

For assessments see [generate-assessments-api](https://github.com/iyashtykov/generate-assessments-api).

## Buttons

The panel works in the author's project. Drag it by the title, collapse it with "–". The result or the error is printed at the bottom.

| Button | What it does | API |
|---|---|---|
| Show structure | prints the tree of the guide with ids | `getStructure` |
| Add chapter, section and 2 pages | adds nested items; "first page" is added last, but put first | `add` with a parent and an index |
| Add page with files and terminal | 3 panels and the file tree: a file with a highlighted loop, a terminal that runs it | `add` with `layout`, `showFolders`, `actions` |
| Add page with audio | the audio opens a file at 0 s and highlights a loop at 1 s | `add` with `media` |
| Show selected item | prints the item and the settings of its page | `get` |
| Update selected item | changes the title, adds a line to the page, turns the file tree on or off | `update` |
| Delete selected item | deletes the item with its children | `delete` |
| Delete all examples | deletes everything that these buttons added | `delete` with several ids |

Items made by the example have the prefix `API example:`. Before changing or deleting any other item the panel asks for confirmation. The example also adds `api-example/hello.py` and `.guides/media/api-example.mp3`; they stay in the project.

To see the page actions work, press **Preview** in the guide editor.

## Install

1. Organization → Extensions → Add extension → `https://github.com/iyashtykov/guides-structure-api`, then activate it with the plug icon and confirm with **Yes**.
2. Publish the assignment: only published ones are in the course Overview. Then Course → Overview → assignment Settings → Virtual Coach: turn on **Guides structure API**, save. To turn it on for the whole course, without publishing, use Course → Extensions.
3. Open the assignment for editing (course → Edit Assignments) and reload the page if it was open.

After a change in `index.js` or `metadata.json` create a new GitHub release, then press **Check for Updates** in the organization extensions.

To try your changes without a release, use [development mode](https://docs.codio.com/instructors/setupcourses/custom-coach-extensions.html): only you see the extension then.

## Files

- `index.js`: the example. The API calls are in the numbered blocks 1-7, the panel is at the end.
- `metadata.json`: `user_type: instructor` and `component: assignment-author`, so only teachers get it, and only in the author's project.
- `melody.mp3`: the audio. Codio publishes only the JS files of an extension, so `index.js` downloads it from GitHub.

## Good to know

Checked on 2026-12-29.

- **The editor must be open:** `add`, `update` and `delete` throw `guides editor should be opened`. `getStructure` and `get` also work in preview.
- **Opening the editor:** `guides.openEditor()` returns before the editor is ready, wait for `isEditorOpen()`. While the guide is in preview it is not reliable (the editor can close at once or open next to the preview): press **Edit** in the guide instead.
- **New project:** `getStructure` throws `metadata not found` until the guide is opened for the first time.
- **Layout:** `add` with `content` needs `layout` too.
- **Parents:** a chapter has no parent, a section can be only in a chapter, a page can be in a chapter or a section.
- **Lists in `update`:** a new `actions` list is merged with the old one item by item. A shorter list keeps the rest of the old one, and `actions: []` changes nothing. The same with `content: ''`. To remove actions, delete the page and add it again.
- **Chapters and sections without a page:** `get` returns `settings: null` for them; `update` with `content` adds a page.
- **Teacher-only pages** (`teacherOnly: true`) are not shown in preview as a student.
- **Files:** `files.add` and `files.addBase64` throw `file already exists`, they do not overwrite.
- **Audio:** only mp3 and ogg, the file must be in `.guides/media`.
- **Other action types**, not used here: `FILE`, `PREVIEW`, `VISUALIZER`, `VM`, `VM_TERMINAL`, `EARSKETCH`, `JUPYTER_LAB`, `BROWSER`.
