(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const api = window.CRDWorkspaceAPI
  const toggle = $('projects-toggle')
  const saveLocal = $('save-local')
  if (!api || !toggle || !saveLocal) return

  const folder = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/></svg>'
  const cloud = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18a5 5 0 1 1 .5-10 6 6 0 0 1 11 2 4 4 0 0 1-.5 8z"/></svg>'
  const file = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6M9 17h6"/></svg>'
  const add = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>'
  const dialog = document.createElement('dialog')
  dialog.id = 'projects-dialog'
  dialog.className = 'projects-dialog'
  dialog.setAttribute('aria-labelledby', 'projects-title')
  dialog.innerHTML = `
    <header class="projects-heading">
      <div><h2 id="projects-title">Dự án của tôi</h2><p>Quản lý sơ đồ trên thiết bị và đám mây.</p></div>
      <button id="projects-close" type="button" aria-label="Đóng thư viện">×</button>
    </header>
    <div class="projects-actions">
      <button id="projects-create" class="projects-primary" type="button">${add}Dự án mới</button>
      <button id="projects-import" type="button">${file}Mở tệp</button>
      <button id="projects-cloud" type="button">${cloud}Dự án đám mây</button>
    </div>
    <div class="projects-list-heading">
      <div><h3>Đã lưu trên thiết bị</h3><p id="projects-count"></p></div>
      <input id="projects-query" type="search" aria-label="Tìm dự án trên thiết bị" placeholder="Tìm dự án…" autocomplete="off">
    </div>
    <p id="projects-status" role="status" hidden></p>
    <div id="projects-list"></div>
    <section id="projects-empty" hidden>
      <span class="projects-empty-icon">${folder}</span>
      <h3 id="projects-empty-title">Chưa có dự án trên thiết bị</h3>
      <p id="projects-empty-body">Lưu sơ đồ đang mở để có thể tìm lại ngay tại đây.</p>
      <button id="projects-save-current" class="projects-primary" type="button">Lưu sơ đồ đang mở</button>
    </section>
    <footer>Chỉ hiện trong trình duyệt này. Mở dự án đám mây để làm việc trên thiết bị khác.</footer>
  `
  document.body.append(dialog)

  function createDialog(id, title, content) {
    const modal = document.createElement('dialog')
    modal.id = id
    modal.className = 'projects-dialog projects-small'
    modal.setAttribute('aria-labelledby', id + '-title')
    modal.innerHTML = '<h2 id="' + id + '-title">' + title + '</h2>' + content
    document.body.append(modal)
    return modal
  }
  const nameDialog = createDialog('projects-name-dialog', 'Lưu trên thiết bị',
    `<form><label for="projects-name">Tên dự án</label>
      <input id="projects-name" maxlength="120" required autofocus>
      <p id="projects-name-error" role="status" hidden></p>
      <div class="projects-actions">
        <button type="button" data-cancel>Hủy</button>
        <button type="submit" class="projects-primary">Lưu dự án</button>
      </div>
    </form>`)
  const deleteDialog = createDialog('projects-delete-dialog', 'Xóa dự án trên thiết bị',
    `<p id="projects-delete-message"></p><p id="projects-delete-error" role="status" hidden></p>
      <div class="projects-actions">
        <button type="button" data-cancel autofocus>Hủy</button>
        <button type="button" class="projects-danger" id="projects-delete-confirm">Xóa dự án</button>
      </div>`)
  for (const modal of [nameDialog, deleteDialog]) {
    modal.querySelector('[data-cancel]').addEventListener('click', () => modal.close())
  }

  const toast = document.createElement('p')
  toast.className = 'projects-toast'
  toast.setAttribute('role', 'status')
  toast.hidden = true
  document.body.append(toast)

  let databasePromise
  function database() {
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open('crd-studio-projects', 1)
        request.onupgradeneeded = () => {
          request.result.createObjectStore('metadata', { keyPath: 'id' })
          request.result.createObjectStore('snapshots')
        }
        request.onsuccess = () => {
          request.result.onversionchange = () => {
            request.result.close()
            databasePromise = null
          }
          resolve(request.result)
        }
        request.onerror = () => reject(request.error)
      }).catch(error => {
        databasePromise = null
        throw error
      })
    }
    return databasePromise
  }

  async function transaction(stores, mode, work) {
    const db = await database()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode)
      let result
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(tx.error || new Error('Không thể hoàn tất thao tác trên thiết bị.'))
      result = work(tx)
    })
  }

  let active = null
  const setLibraryName = name => window.dispatchEvent(new CustomEvent('crd:library-name',{detail:name}))
  const copy = document.createElement('button')
  copy.type = 'button'
  copy.id = 'save-local-copy'
  copy.textContent = 'Lưu bản sao trên máy'
  saveLocal.after(copy)
  copy.onclick = () => requestSave(true)
  let generation = 0
  let pending = false
  let projects = []
  let selection = null
  let noticeTimer
  for (const event of ['crd:document', 'crd:cloud-open', 'crd:cloud-saved']) {
    window.addEventListener(event, () => {
      active = null
      generation++
    })
  }
  const date = new Intl.DateTimeFormat('vi', { dateStyle: 'medium', timeStyle: 'short' })
  function normalize(value) {
    return value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
  }

  function status(id, message) {
    const output = $(id)
    output.hidden = !message
    output.textContent = message || ''
  }
  function notify(message) {
    clearTimeout(noticeTimer)
    toast.textContent = message
    toast.hidden = false
    noticeTimer = setTimeout(() => { toast.hidden = true }, 3600)
  }
  function errorMessage(error) {
    if (error?.name === 'QuotaExceededError') return 'Bộ nhớ trình duyệt đã đầy. Bạn có thể tải tệp CRD về máy.'
    return error?.message === 'missing' ? 'Dự án này đã bị xóa. Hãy lưu sơ đồ thành dự án mới.' :
      'Không thể truy cập bộ nhớ trình duyệt. Hãy thử lại hoặc tải tệp CRD về máy.'
  }

  function preview(layout) {
    if (!layout?.boxes.length) return ''
    const nodes = layout.boxes.slice(0, 700)
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    for (const node of nodes) {
      left = Math.min(left, node.x)
      top = Math.min(top, node.y)
      right = Math.max(right, node.x + node.w)
      bottom = Math.max(bottom, node.y + node.h)
    }
    const width = right - left
    const height = bottom - top
    const scale = Math.min(282 / Math.max(width, 1), 89 / Math.max(height, 1))
    const canvas = document.createElement('canvas')
    canvas.width = 320
    canvas.height = 120
    const ctx = canvas.getContext('2d')
    if (!ctx) return ''
    ctx.fillStyle = '#edf4f4'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.translate((320 - width * scale) / 2 - left * scale, (120 - height * scale) / 2 - top * scale)
    ctx.scale(scale, scale)
    ctx.fillStyle = '#dcebec'
    for (const frame of (layout.frames || []).slice(0, 220)) ctx.fillRect(frame.x, frame.y, frame.w, frame.h)
    ctx.strokeStyle = '#6e9c99'
    ctx.lineWidth = Math.max(1, .85 / scale)
    ctx.beginPath()
    for (const route of layout.routes.slice(0, 700)) {
      if (!route.points.length) continue
      ctx.moveTo(...route.points[0])
      for (const point of route.points.slice(1)) ctx.lineTo(...point)
    }
    ctx.stroke()
    ctx.fillStyle = '#245956'
    for (const box of nodes) ctx.fillRect(box.x, box.y, box.w, box.h)
    return canvas.toDataURL('image/webp', .78)
  }

  function renderProjects() {
    const query = normalize($('projects-query').value.trim())
    const visible = projects.filter(project => normalize(project.name).includes(query))
    $('projects-count').textContent = projects.length ? projects.length + ' dự án' : ''
    const list = $('projects-list')
    const fragment = document.createDocumentFragment()
    for (const project of visible) {
      const article = document.createElement('article')
      article.className = 'project-card'
      const open = document.createElement('button')
      open.type = 'button'
      open.className = 'project-open'
      open.dataset.localProject = project.id
      if (project.id === active?.id) open.setAttribute('aria-current', 'true')
      const thumb = document.createElement('span')
      thumb.className = 'project-thumb'
      if (project.preview) {
        const image = new Image()
        image.src = project.preview
        image.alt = ''
        image.loading = 'lazy'
        thumb.append(image)
      } else thumb.innerHTML = folder
      const info = document.createElement('span')
      info.className = 'project-info'
      const title = document.createElement('strong')
      title.textContent = project.name
      const stamp = document.createElement('time')
      stamp.dateTime = new Date(project.updated).toISOString()
      stamp.textContent = date.format(project.updated)
      info.append(title, stamp)
      if (project.id === active?.id) {
        const current = document.createElement('small')
        current.textContent = 'Đang mở'
        info.append(current)
      }
      open.append(thumb, info)
      open.addEventListener('click', () => openProject(project))
      const remove = document.createElement('button')
      remove.type = 'button'
      remove.className = 'project-remove'
      remove.setAttribute('aria-label', 'Xóa dự án ' + project.name)
      remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M8 7V4h8v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg>'
      remove.addEventListener('click', () => {
        selection = project
        $('projects-delete-message').textContent = 'Xóa “' + project.name + '” khỏi thư viện trong trình duyệt này?'
        status('projects-delete-error')
        deleteDialog.showModal()
      })
      article.append(open, remove)
      fragment.append(article)
    }
    list.replaceChildren(fragment)
    $('projects-empty').hidden = visible.length > 0
    $('projects-empty-title').textContent = projects.length ? 'Không tìm thấy dự án' : 'Chưa có dự án trên thiết bị'
    $('projects-empty-body').textContent = projects.length ? 'Thử từ khóa khác để tìm theo tên.' : 'Lưu sơ đồ đang mở để có thể tìm lại ngay tại đây.'
    $('projects-save-current').hidden = projects.length > 0
  }

  async function refresh() {
    status('projects-status', 'Đang tải thư viện…')
    try {
      const request = await transaction(['metadata'], 'readonly', tx => tx.objectStore('metadata').getAll())
      projects = request.result.sort((a, b) => b.updated - a.updated)
      renderProjects()
      status('projects-status')
    } catch (error) {
      status('projects-status', errorMessage(error))
    }
  }

  async function openProject(project) {
    if (pending) return
    if (project.id === active?.id) {
      dialog.close()
      return
    }
    pending = true
    status('projects-status', 'Đang mở “' + project.name + '”…')
    try {
      const request = await transaction(['snapshots'], 'readonly', tx => tx.objectStore('snapshots').get(project.id))
      if (!request.result) throw new Error('missing')
      if (!dialog.open) return
      const opened = await api.openSnapshot(request.result, { local: true })
      if (opened) {
        active = project
        setLibraryName(project.name)
        dialog.close()
      }
      status('projects-status')
    } catch (error) {
      status('projects-status', errorMessage(error))
    } finally {
      pending = false
    }
  }

  async function saveProject(name) {
    if (pending) return
    pending = true
    const naming = nameDialog.open
    const form = nameDialog.querySelector('form')
    const submit = form.querySelector('[type=submit]')
    const previousGeneration = generation
    const previous = naming ? null : active
    saveLocal.disabled = true
    submit.disabled = true
    try {
      const data = api.snapshot()
      const current = api.current
      const record = {
        id: previous?.id || crypto.randomUUID(),
        name,
        updated: Date.now(),
        revision: crypto.randomUUID(),
        preview: current?.ast?.lines?.map(line => line.raw).join('\n').trim() === data.source.trim() ? preview(current.layout) : ''
      }
      let conflict = false
      await transaction(['metadata', 'snapshots'], 'readwrite', tx => {
        const info = tx.objectStore('metadata')
        const snapshots = tx.objectStore('snapshots')
        const put = () => {
          info.put(record)
          snapshots.put(data, record.id)
        }
        if (!previous) { put(); return }
        const lookup = info.get(record.id)
        lookup.onsuccess = () => {
          const saved = lookup.result
          if (!saved || saved.revision !== previous.revision || saved.updated !== previous.updated) { conflict = true; return }
          put()
        }
      })
      if (conflict) {
        if (generation === previousGeneration) active = null
        naming ? status('projects-name-error', 'Dự án trên thiết bị đã thay đổi. Hãy thử lưu thành bản sao.') :
          notify('Dự án đã thay đổi ở tab khác. Hãy bấm Lưu để lưu thành bản sao.')
        return
      }
      if (generation === previousGeneration) {
        active = record
        if (api.current === current) api.markLocalSaved(data)
        setLibraryName(record.name)
      }
      if (naming) nameDialog.close()
      if (dialog.open) await refresh()
      notify('Đã lưu “' + name + '” trên thiết bị.')
    } catch (error) {
      if (naming) status('projects-name-error', errorMessage(error))
      else notify(errorMessage(error))
    } finally {
      saveLocal.disabled = false
      submit.disabled = false
      pending = false
    }
  }

  function requestSave(asCopy = false) {
    if (pending || nameDialog.open) return
    if (active && asCopy !== true) {
      saveProject(active.name)
      return
    }
    status('projects-name-error')
    $('projects-name').value = $('project-name')?.textContent?.trim() || 'Sơ đồ mới'
    if(asCopy === true) $('projects-name').value = ($('projects-name').value.slice(0,109)+' · Bản sao')
    nameDialog.showModal()
    $('projects-name').select()
  }

  toggle.setAttribute('aria-haspopup', 'dialog')
  toggle.addEventListener('click', () => {
    if (dialog.open) return
    $('projects-query').value = ''
    dialog.showModal()
    refresh()
  })
  saveLocal.addEventListener('click', requestSave)
  $('projects-save-current').addEventListener('click', requestSave)
  $('projects-close').addEventListener('click', () => dialog.close())
  $('projects-query').addEventListener('input', renderProjects)
  for (const [control, target] of [
    ['projects-create', 'new'], ['projects-import', 'open'], ['projects-cloud', 'cloud-account']
  ]) {
    $(control).addEventListener('click', () => {
      dialog.close()
      $(target)?.click()
    })
  }
  nameDialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault()
    const name = $('projects-name').value.trim()
    if (name) saveProject(name)
    else status('projects-name-error', 'Nhập tên dự án trước khi lưu.')
  })
  $('projects-delete-confirm').addEventListener('click', async () => {
    if (pending || !selection) return
    pending = true
    const project = selection
    const button = $('projects-delete-confirm')
    button.disabled = true
    try {
      await transaction(['metadata', 'snapshots'], 'readwrite', tx => {
        tx.objectStore('metadata').delete(project.id)
        tx.objectStore('snapshots').delete(project.id)
      })
      if (active?.id === project.id) {
        active = null
        setLibraryName('')
        if ($('draft-state')) $('draft-state').textContent = 'Chưa lưu trên thiết bị'
      }
      deleteDialog.close()
      await refresh()
      $('projects-query').focus()
    } catch (error) {
      status('projects-delete-error', errorMessage(error))
    } finally {
      button.disabled = false
      pending = false
    }
  })
})()
