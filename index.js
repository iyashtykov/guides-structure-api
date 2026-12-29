// Examples for the guides structure API: https://codio.github.io/client/codioIDE.guides.structure.html
// Everything is inside one function, so nothing leaks into the global scope of the IDE.
(function (codioIDE) {
  const { guides, files } = codioIDE
  const { structure } = guides
  const { ITEM_TYPES, LAYOUT, ACTION_TYPE, MEDIA_ACTION_TYPE } = structure

  const PANEL_ID = 'guides-structure-api-example'
  const TITLE_PREFIX = 'API example:' // shows which items were made here
  const CODE_FILE = 'api-example/hello.py'
  const AUDIO_NAME = 'api-example.mp3'
  // Only the JS files of an extension are published in Codio, so take the audio from GitHub.
  const AUDIO_URL = 'https://raw.githubusercontent.com/iyashtykov/guides-structure-api/master/melody.mp3'

  // ---------- helpers ----------

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  // add(), update() and delete() work only while the guide editor is open.
  // In a project without a guide openEditor() creates one with an empty page.
  const openGuideEditor = async () => {
    if (guides.isEditorOpen()) {
      return
    }
    // In preview openEditor() is not reliable: the editor can close at once or open next to the preview.
    // getGuidesPageInfo() may not answer while the preview is loading, so do not wait for it forever.
    const page = await Promise.race([guides.getGuidesPageInfo(), sleep(2000)])
    if (!page || page.name) {
      throw new Error('the guide is in preview, press Edit in the guide and try again')
    }
    guides.openEditor()
    for (let i = 0; i < 50; i++) {
      await sleep(200)
      if (guides.isEditorOpen() && (await isGuideLoaded())) {
        return
      }
    }
    throw new Error('the guide editor did not open')
  }

  // getStructure() throws "metadata not found" until the guide is opened for the first time.
  const isGuideLoaded = () => structure.getStructure().then(() => true, () => false)

  // Chapters, sections and pages are nested in `children`: make a flat list with the depth.
  const flatten = (items = [], depth = 0) =>
    items.flatMap((item) => [{ ...item, depth }, ...flatten(item.children, depth + 1)])

  const isExample = (item) => item.title.startsWith(TITLE_PREFIX)

  const fileExists = async (path) => {
    try {
      await files.getContentBase64(path)
      return true
    } catch {
      return false
    }
  }

  // files.add() and files.addBase64() throw "file already exists".
  const addCodeFile = async () => {
    if (!(await fileExists(CODE_FILE))) {
      await files.add(CODE_FILE, 'name = "Codio"\n\n# say hello\nfor i in range(3):\n    print(i, "Hello,", name)\n')
    }
  }

  const addAudioFile = async () => {
    const path = `.guides/media/${AUDIO_NAME}`
    if (await fileExists(path)) {
      return
    }
    const response = await fetch(AUDIO_URL)
    if (!response.ok) {
      throw new Error(`${AUDIO_URL}: ${response.status}`)
    }
    const bytes = new Uint8Array(await response.arrayBuffer())
    await files.addBase64(path, btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')))
  }

  // ---------- 1. getStructure ----------

  const showStructure = async () => {
    const { children } = await structure.getStructure()
    return flatten(children)
      .map(({ depth, type, title, id }) => `${'  '.repeat(depth)}${type}: ${title}\n${'  '.repeat(depth)}  ${id}`)
      .join('\n')
  }

  // ---------- 2. get ----------

  // `structure` is the item with its children, `settings` is null when the item has no page.
  const showItem = async () => structure.get(selectedItem().id)

  // ---------- 3. add: parent and position ----------

  const addChapter = async () => {
    // No parent and no index: the item goes to the end of the guide.
    const chapter = await structure.add({ type: ITEM_TYPES.CHAPTER, title: `${TITLE_PREFIX} chapter` })
    const section = await structure.add({ type: ITEM_TYPES.SECTION, title: `${TITLE_PREFIX} section` }, chapter.id)
    const addPage = (name, index) =>
      structure.add(
        {
          type: ITEM_TYPES.PAGE,
          title: `${TITLE_PREFIX} ${name}`,
          layout: LAYOUT.L_1_PANEL, // required together with content
          content: `# ${name}\nThis page was added by an extension.`
        },
        section.id,
        index
      )
    await addPage('second page')
    return showPage(await addPage('first page', 0)) // index 0: before the page added above
  }

  // ---------- 4. add: layout and actions ----------

  // Panels are numbered from left to right and from top to bottom, the guide takes one of them.
  // Here (3-cell): 0 = left top, 1 = left bottom, 2 = the guide.
  const addPageWithFiles = async () => {
    await addCodeFile()
    const page = await structure.add({
      type: ITEM_TYPES.PAGE,
      title: `${TITLE_PREFIX} files and terminal`,
      layout: LAYOUT.L_3_CELL,
      showFileTree: true,
      showFolders: ['api-example'], // works only with showFileTree
      closeAllTabs: true,
      closeTerminalSession: true,
      learningObjectives: 'SWBAT run a Python program',
      content: '# Run the program\nThe file is open with a highlighted loop, the terminal runs it.',
      actions: [
        { type: ACTION_TYPE.HIGHLIGHT, panel: 0, fileName: CODE_FILE, reference: 'for i in range(3):', lines: 2 },
        { type: ACTION_TYPE.TERMINAL, panel: 1, command: `python3 ${CODE_FILE}` }
      ]
    })
    return showPage(page)
  }

  // ---------- 5. add: audio with actions ----------

  const addPageWithAudio = async () => {
    await addCodeFile()
    await addAudioFile()
    const page = await structure.add({
      type: ITEM_TYPES.PAGE,
      title: `${TITLE_PREFIX} audio`,
      layout: LAYOUT.L_2_PANELS,
      closeAllTabs: true,
      content: '# Audio\nThe audio opens the file, then highlights the loop.',
      media: {
        name: 'Melody',
        source: AUDIO_NAME, // a file in .guides/media
        actions: [
          { type: MEDIA_ACTION_TYPE.FILE_OPEN, time: 0, panel: 0, fileNameOrCommand: CODE_FILE },
          {
            type: MEDIA_ACTION_TYPE.HIGHLIGHT,
            time: 1, // seconds
            panel: 0,
            fileNameOrCommand: CODE_FILE,
            reference: 'for i in range(3):',
            lines: 2
          }
        ]
      }
    })
    return showPage(page)
  }

  // ---------- 6. update ----------

  // Only the passed settings change. `type` cannot be changed.
  const updateItem = async () => {
    const { id, title } = selectedItem()
    confirmForeign('Change')
    const before = await structure.get(id)
    if (!before.settings) {
      // A chapter or a section without a page. With `content` update() would add a page to it.
      await structure.update(id, { title: `${title} (updated)` })
      return structure.get(id)
    }
    const { content, showFileTree } = before.settings
    await structure.update(id, {
      title: `${title} (updated)`,
      content: `${content}\n\nUpdated at ${new Date().toLocaleTimeString()}.`,
      showFileTree: !showFileTree
    })
    return structure.get(id)
  }

  // ---------- 7. delete ----------

  // Children are deleted together with their parent.
  const deleteItem = async () => {
    const { id, title } = selectedItem()
    confirmForeign('Delete')
    await structure.delete([id])
    return `Deleted: ${title}`
  }

  const deleteExamples = async () => {
    const { children } = await structure.getStructure()
    const examples = flatten(children).filter(isExample)
    // Skip items that are deleted with their parent.
    const nested = new Set(examples.flatMap((item) => flatten(item.children).map(({ id }) => id)))
    const ids = examples.map(({ id }) => id).filter((id) => !nested.has(id))
    await structure.delete(ids) // several items in one call
    return `Deleted with their children: ${ids.length}. The files stay in the project.`
  }

  // ---------- panel: only the user interface, nothing about the API ----------

  // The panel lives in a shadow root, so the styles of the IDE and of the panel do not mix.
  const createPanel = (title, left) => {
    const host = document.createElement('div')
    host.id = PANEL_ID
    host.style = `position: fixed; left: ${left}px; bottom: 40px; z-index: 10000`
    const root = host.attachShadow({ mode: 'open' })
    root.innerHTML = `
      <style>
        section { width: 300px; background: #fff; color: #222; border: 1px solid #999; border-radius: 6px;
          font: 13px/1.4 sans-serif; box-shadow: 0 2px 10px rgba(0, 0, 0, .3) }
        header { display: flex; justify-content: space-between; padding: 6px 10px; background: #2b4a6f;
          color: #fff; border-radius: 5px; cursor: move; user-select: none }
        header button { width: auto; margin: 0; padding: 0 6px }
        main { padding: 8px 10px }
        main[hidden] { display: none }
        button, select, textarea { box-sizing: border-box; width: 100%; margin: 0 0 5px; font: inherit }
        button { padding: 3px 6px; cursor: pointer }
        pre { max-height: 180px; margin: 5px 0 0; padding: 6px; overflow: auto; background: #f3f3f3;
          font: 11px/1.4 monospace; white-space: pre-wrap; overflow-wrap: anywhere }
      </style>
      <section>
        <header><span></span><button type="button" aria-label="Collapse">–</button></header>
        <main><div></div><pre role="status">Ready</pre></main>
      </section>`
    const header = root.querySelector('header')
    const main = root.querySelector('main')
    const controls = root.querySelector('main div')
    const output = root.querySelector('pre')
    header.querySelector('span').textContent = title

    const toggle = header.querySelector('button')
    toggle.onclick = () => {
      main.hidden = !main.hidden
      toggle.textContent = main.hidden ? '+' : '–'
      toggle.setAttribute('aria-label', main.hidden ? 'Expand' : 'Collapse')
    }

    // Pointer capture keeps the drag alive when the pointer is over an iframe of the IDE.
    header.onpointerdown = (event) => {
      if (event.target === toggle) {
        return
      }
      const { left: x, top: y } = host.getBoundingClientRect()
      const [dx, dy] = [event.clientX - x, event.clientY - y]
      header.setPointerCapture(event.pointerId)
      header.onpointermove = (move) => {
        host.style.left = `${move.clientX - dx}px`
        host.style.top = `${move.clientY - dy}px`
        host.style.bottom = 'auto'
      }
      header.onpointerup = () => {
        header.onpointermove = null
      }
    }

    // Without this the IDE treats typing in the panel as its keyboard shortcuts.
    ;['keydown', 'keypress', 'keyup'].forEach((type) =>
      host.addEventListener(type, (event) => event.stopPropagation())
    )

    const print = (value) => {
      output.textContent = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
    }

    // Runs a callback, prints what it returns or its error. One action at a time.
    const run = async (name, callback) => {
      const buttons = [...controls.querySelectorAll('button')]
      buttons.forEach((button) => (button.disabled = true))
      print(`${name}...`)
      try {
        const result = await callback()
        if (result !== undefined) {
          print(result)
        }
      } catch (error) {
        console.error(name, error)
        print(`Error: ${error?.message || error}`)
      } finally {
        buttons.forEach((button) => (button.disabled = false))
      }
    }

    const add = (tag, properties) => controls.appendChild(Object.assign(document.createElement(tag), properties))
    const addButton = (name, callback) =>
      add('button', { type: 'button', textContent: name, onclick: () => run(name, callback) })

    document.getElementById(PANEL_ID)?.remove()
    document.body.append(host)
    return { add, addButton, run }
  }

  const panel = createPanel('Guides structure API', 20)
  let items = []

  const refreshItems = async (selectedId = itemSelect.value) => {
    items = flatten((await structure.getStructure()).children)
    itemSelect.replaceChildren(
      ...items.map(({ id, title, depth }) => new Option(`${'\u00a0\u00a0'.repeat(depth)}${title}`, id))
    )
    itemSelect.value = items.some(({ id }) => id === selectedId) ? selectedId : items[0]?.id
  }

  const selectedItem = () => {
    const item = items.find(({ id }) => id === itemSelect.value)
    if (!item) {
      throw new Error('the guide is empty, add a page first')
    }
    return item
  }

  // Protects the pages that were not made by this example.
  const confirmForeign = (action) => {
    const item = selectedItem()
    if (!isExample(item) && !window.confirm(`${action} "${item.title}"? It was not made by this example.`)) {
      throw new Error('cancelled')
    }
  }

  // Selects the added page, opens it in the editor and returns its settings.
  const showPage = async ({ id, pageId }) => {
    guides.goToSection({ sectionId: pageId })
    await refreshItems(id)
    return structure.get(id)
  }

  const addAction = (name, callback, { needsEditor = true } = {}) =>
    panel.addButton(name, async () => {
      if (needsEditor || !(await isGuideLoaded())) {
        await openGuideEditor()
      }
      await refreshItems()
      try {
        return await callback()
      } finally {
        await refreshItems()
      }
    })

  addAction('Show structure', showStructure, { needsEditor: false })
  addAction('Add chapter, section and 2 pages', addChapter)
  addAction('Add page with files and terminal', addPageWithFiles)
  addAction('Add page with audio', addPageWithAudio)
  const itemSelect = panel.add('select', { ariaLabel: 'Guide item' })
  addAction('Show selected item', showItem, { needsEditor: false })
  addAction('Update selected item', updateItem)
  addAction('Delete selected item', deleteItem)
  addAction('Delete all examples', deleteExamples)

  refreshItems().catch(() => {}) // no guide in the project yet
})(window.codioIDE)
