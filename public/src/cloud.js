;(() => {
 'use strict'
 const trigger = document.getElementById('cloud-account')
 const quickSave = document.getElementById('cloud-quick-save')
 const cloud = window.CRDCloud
 const editor = window.CRDWorkspaceAPI
 if (!trigger || !editor || !cloud) return

 const dialog = document.createElement('dialog')
 const announcement = document.createElement('span')
 announcement.className = 'cloud-announcement'
 announcement.setAttribute('role', 'status')
 document.body.append(announcement)
 dialog.id = 'cloud-dialog'
 dialog.setAttribute('aria-labelledby', 'cloud-heading')
 dialog.innerHTML = `
  <header class="cloud-top">
   <span class="cloud-emblem" aria-hidden="true">
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a1.5 1.5 0 0 1 1.5-1.5H9l2 2h8.5A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z"/><path d="M8.5 14h7"/></svg>
   </span>
   <div class="cloud-title">
    <h2 id="cloud-heading">Dự án đám mây</h2>
    <p id="cloud-identity" class="cloud-secondary" hidden></p>
   </div>
   <button type="button" id="cloud-close" class="cloud-icon" aria-label="Đóng">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
   </button>
  </header>
  <p id="cloud-status" role="status" aria-live="polite" hidden></p>
  <form id="cloud-auth" class="cloud-form" hidden>
   <p id="cloud-auth-help" class="cloud-secondary">Đăng nhập để mở và chỉnh sửa sơ đồ trên nhiều thiết bị.</p>
   <label>Tên đăng nhập <input type="text" id="cloud-username" autocomplete="username" autocapitalize="none" spellcheck="false" minlength="3" maxlength="32" required></label>
   <label>Mật khẩu <input type="password" id="cloud-password" autocomplete="current-password" required></label>
   <div class="cloud-actions">
    <button id="cloud-auth-submit" class="cloud-primary" type="submit">Đăng nhập</button>
    <button id="cloud-auth-mode" class="cloud-button" type="button">Tạo tài khoản</button>
   </div>
  </form>
  <section id="cloud-library" aria-label="Dự án đã lưu" hidden>
   <div class="cloud-current">
    <div>
     <p id="cloud-active-note" class="cloud-secondary"></p>
     <strong id="cloud-active-name"></strong>
    </div>
    <button id="cloud-save" class="cloud-primary" type="button">Lưu lên đám mây</button>
   </div>
   <div class="cloud-list-heading">
    <h3>Dự án đã lưu</h3>
    <button type="button" id="cloud-refresh" class="cloud-link">Tải lại</button>
   </div>
   <label id="cloud-filter" hidden><span class="cloud-announcement">Tìm dự án đã lưu</span><input type="search" id="cloud-query" placeholder="Tìm dự án…" autocomplete="off"></label>
   <ul id="cloud-projects"></ul>
   <p id="cloud-empty" class="cloud-empty" hidden>Chưa có dự án. Lưu sơ đồ đang mở để tìm lại ở đây.</p>
   <footer class="cloud-footer">
    <button id="cloud-save-copy" class="cloud-link" type="button" hidden>Lưu thành bản sao</button>
    <button id="cloud-signout" class="cloud-link" type="button">Đăng xuất</button>
   </footer>
  </section>
  <form id="cloud-name-form" class="cloud-form" hidden>
   <label>Tên dự án <input id="cloud-name" maxlength="120" required></label>
   <div class="cloud-actions">
    <button id="cloud-name-submit" class="cloud-primary" type="submit">Lưu dự án mới</button>
    <button id="cloud-name-cancel" class="cloud-button" type="button">Quay lại</button>
   </div>
  </form>
  <section id="cloud-delete-form" class="cloud-form" hidden>
   <p id="cloud-delete-message"></p>
   <div class="cloud-actions">
    <button id="cloud-delete-confirm" class="cloud-danger" type="button">Xóa dự án</button>
    <button id="cloud-delete-cancel" class="cloud-button" type="button">Quay lại</button>
   </div>
  </section>
 `
 document.body.append(dialog)
 const find = id => dialog.querySelector('#cloud-' + id)
 const views = ['auth', 'library', 'name-form', 'delete-form']
 const date = new Intl.DateTimeFormat('vi', { dateStyle: 'medium', timeStyle: 'short' })
 let account = null
 let active = null
 let selectedForDeletion = null
 let projects = []
 let projectsLoaded = false
 let documentRevision = 0
 let busy = false
 let registering = false
 let saveAfterLogin = false
 let currentView = null
 let readingSession

 function readSession() {
  if (!readingSession) {
   readingSession = (async () => {
    const next = await cloud.session()
    if (account && account.id !== next?.id) clearAccount()
    account = next
    updateTrigger()
   })().finally(() => { readingSession = null })
  }
  return readingSession
 }
 function updateTrigger() {
  trigger.textContent = account ? 'Đám mây' : 'Đăng nhập'
  trigger.setAttribute('aria-haspopup', 'dialog')
  trigger.setAttribute('aria-controls', dialog.id)
  trigger.title = account ? 'Dự án đám mây · ' + account.username : 'Đăng nhập để lưu dự án'
 }
 function displayStatus(message = '', style = '') {
  const status = find('status')
  status.textContent = message
  status.dataset.kind = style
  status.hidden = !message
 }
 function showView(view) {
  currentView = view
  for (const id of views) find(id).hidden = id !== view
  const identity = find('identity')
  identity.hidden = !account
  identity.textContent = account?.username || ''
 }
 function updateAuth() {
  find('heading').textContent = registering ? 'Tạo tài khoản' : 'Đăng nhập'
  find('auth-help').textContent = registering
   ? 'Dùng 3–32 ký tự a–z, 0–9, dấu - hoặc _. Mật khẩu từ 8 ký tự. Hãy lưu mật khẩu vì chưa có cách khôi phục qua email.'
   : 'Đăng nhập để mở và chỉnh sửa sơ đồ trên nhiều thiết bị.'
  find('auth-submit').textContent = registering ? 'Tạo tài khoản' : 'Đăng nhập'
  find('auth-mode').textContent = registering ? 'Đã có tài khoản' : 'Tạo tài khoản'
  find('password').autocomplete = registering ? 'new-password' : 'current-password'
  if (registering) find('password').minLength = 8
  else find('password').removeAttribute('minlength')
  find('password').value = ''
  showView('auth')
 }
 function setBusy(value) {
  busy = value
  dialog.setAttribute('aria-busy', String(value))
  for (const control of dialog.querySelectorAll('button, input')) control.disabled = value
 }
 async function run(action, pending, onError) {
  if (busy) return
  setBusy(true)
  if (pending) displayStatus(pending)
  let focus
  try {
   focus = await action()
  } catch (error) {
   onError?.(error)
   if ([401, '401', 'AUTH', 'UNAUTHENTICATED'].includes(error?.code)) {
    const resumeSave = saveAfterLogin
    clearAccount()
    saveAfterLogin = resumeSave
    updateAuth()
    focus = find('username')
   }
   displayStatus(error?.code === 'CONFLICT'
    ? 'Dự án đã thay đổi trên thiết bị khác. Mở bản mới nhất từ danh sách hoặc lưu sơ đồ đang chỉnh thành bản sao.'
    : error?.message || 'Không thể kết nối. Vui lòng thử lại.', 'error')
   if (error?.code === 'CONFLICT' && currentView !== 'library') renderProjects()
  } finally {
   setBusy(false)
   if (dialog.open) focus?.focus()
  }
 }
 function clearAccount() {
  account = null
  active = null
  projects = []
  projectsLoaded = false
  selectedForDeletion = null
  find('username').value = ''
  find('password').value = ''
  find('name').value = ''
  find('active-name').textContent = ''
  find('delete-message').textContent = ''
  find('projects').replaceChildren()
  registering = false
  saveAfterLogin = false
  updateTrigger()
 }
 function documentName() {
  const decoded = String(editor.source || '').match(/\bdiagram\s+("(?:\\.|[^"\\])*")/)
  if (decoded) {
   try { return JSON.parse(decoded[1]).trim().slice(0, 120) || 'Sơ đồ mới' } catch {}
  }
  return 'Sơ đồ mới'
 }
 function makeButton(label, className, action) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = className
  button.textContent = label
  button.disabled = busy
  button.addEventListener('click', action)
  return button
 }
 function renderProjects() {
  find('heading').textContent = 'Dự án đám mây'
  find('active-name').textContent = active?.name || documentName()
  find('active-note').textContent = active ? 'Dự án đang mở' : 'Sơ đồ trên thiết bị này'
  find('save').textContent = active ? 'Lưu thay đổi' : 'Lưu lên đám mây'
  find('save-copy').hidden = !active
  find('filter').hidden = projects.length < 5
  if (find('filter').hidden) find('query').value = ''
  renderProjectList()
  showView('library')
 }
 function renderProjectList() {
  const query = find('query').value.trim().toLocaleLowerCase('vi')
  const visible = projects.filter(project => project.name.toLocaleLowerCase('vi').includes(query))
  const list = document.createDocumentFragment()
  for (const project of visible) {
   const row = document.createElement('li')
   const open = makeButton(project.name, 'cloud-project-open', () => openProject(project))
   const label = document.createElement('span')
   const title = document.createElement('strong')
   title.textContent = project.name
   label.append(title)
   const stamp = new Date(project.updated_at)
   if (Number.isFinite(stamp.getTime())) {
    const updated = document.createElement('time')
    updated.dateTime = stamp.toISOString()
    updated.textContent = date.format(stamp)
    label.append(updated)
   }
   open.replaceChildren(label)
   open.dataset.projectId = project.id
   if (active?.id === project.id) open.setAttribute('aria-current', 'true')
   const remove = makeButton('Xóa', 'cloud-link cloud-remove', () => confirmDelete(project))
   remove.dataset.deleteId = project.id
   remove.setAttribute('aria-label', 'Xóa dự án ' + project.name)
   row.append(open, remove)
   list.append(row)
  }
  find('projects').replaceChildren(list)
  find('empty').textContent = projects.length ? 'Không tìm thấy dự án phù hợp.' : 'Các sơ đồ bạn lưu lên đám mây sẽ xuất hiện ở đây.'
  find('empty').hidden = visible.length > 0
 }
 async function loadProjects() {
  projects = await cloud.list()
  projectsLoaded = true
  renderProjects()
 }
 async function openPanel(forSave = false) {
  if (dialog.open || busy) return
  saveAfterLogin = forSave
  dialog.showModal()
  displayStatus('Đang kiểm tra phiên đăng nhập…')
  await run(async () => {
   try {
    await readSession()
   } catch (error) {
    if (account) renderProjects()
    else updateAuth()
    throw error
   }
   if (!account) {
    updateAuth()
    displayStatus()
    return find('username')
   }
   saveAfterLogin = false
   if (forSave) return promptName()
   renderProjects()
   await loadProjects()
   displayStatus()
   return find('save')
  })
 }
 async function openProject(project) {
  await run(async () => {
   const revision = documentRevision
   const source = editor.source
   const latest = await cloud.get(project.id)
   if (revision !== documentRevision || source !== editor.source) {
    displayStatus('Sơ đồ đang mở vừa thay đổi. Hãy chọn dự án lại.', 'error')
    return find('refresh')
   }
   if (await editor.openSnapshot(latest.data)) {
    active = { id: latest.id, name: latest.name, version: latest.version }
    window.dispatchEvent(new CustomEvent('crd:library-name',{detail:active.name}))
    renderProjects()
    displayStatus()
    dialog.close()
   } else {
    displayStatus()
   }
  }, 'Đang mở dự án…')
 }
 function chooseName() {
  if (!account || busy) return
  promptName().focus()
  find('name').select()
 }
 function promptName() {
  find('heading').textContent = 'Lưu dự án mới'
  find('name').value = active ? active.name.slice(0, 110) + ' (bản sao)' : documentName()
  displayStatus()
  showView('name-form')
  return find('name')
 }
 async function saveProject(project, name, direct = false) {
  if (direct && quickSave) {
   quickSave.disabled = true
   quickSave.setAttribute('aria-busy', 'true')
  }
  const draft = document.getElementById('draft-state')
  if (direct && draft) draft.textContent = 'Đang lưu lên đám mây…'
  announcement.textContent = ''
  const revision = documentRevision
  await run(async () => {
   const data = await editor.snapshot()
   if (revision !== documentRevision) {
    throw new Error('Sơ đồ đang mở vừa thay đổi. Hãy lưu lại.')
   }
   const saved = await cloud.save({ id: project?.id, name, version: project?.version, data })
   const updated = {
    id: saved.id,
    name: saved.name,
    version: saved.version,
    updated_at: saved.updated_at || new Date().toISOString()
   }
   if (revision === documentRevision) {
    active = updated
    editor.markSaved?.(data)
    window.dispatchEvent(new CustomEvent('crd:library-name',{detail:active.name}))
   }
   projects = [updated, ...projects.filter(item => item.id !== saved.id)]
   if (!direct && !projectsLoaded) {
    try { await loadProjects() } catch { renderProjects() }
   } else renderProjects()
   displayStatus('Đã lưu lên đám mây.', 'success')
   if (direct) announcement.textContent = 'Đã lưu lên đám mây.'
   return find('save')
  }, 'Đang lưu dự án…', error => {
   if (!direct) return
   if (draft && revision === documentRevision) draft.textContent = 'Chưa lưu lên đám mây'
   if (!dialog.open && !document.querySelector('dialog[open]')) dialog.showModal()
   if (!dialog.open) announcement.textContent = error?.message || 'Không thể lưu dự án. Vui lòng thử lại.'
   saveAfterLogin = true
   renderProjects()
  })
  if (direct && quickSave) {
   quickSave.disabled = false
   quickSave.removeAttribute('aria-busy')
  }
 }
 function confirmDelete(project) {
  selectedForDeletion = project
  find('heading').textContent = 'Xóa dự án'
  find('delete-message').textContent = 'Xóa “' + project.name + '” khỏi đám mây? Sơ đồ đang mở trên thiết bị vẫn được giữ.'
  displayStatus()
  showView('delete-form')
  find('delete-cancel').focus()
 }
 function backToProjects() {
  selectedForDeletion = null
  displayStatus()
  renderProjects()
  find('save').focus()
  if (!projectsLoaded) run(async () => {
   await loadProjects()
   displayStatus()
   return find('save')
  }, 'Đang tải dự án…')
 }

 function requestSave() {
  if (busy || document.querySelector('dialog[open]')) return
  if (account && active) saveProject(active, active.name, true)
  else openPanel(true)
 }
 trigger.addEventListener('click', () => openPanel())
 quickSave?.addEventListener('click', requestSave)
 find('close').addEventListener('click', () => dialog.close())
 dialog.addEventListener('cancel', event => {
  if (busy) event.preventDefault()
 })
 dialog.addEventListener('close', () => {
  find('password').value = ''
  selectedForDeletion = null
  saveAfterLogin = false
  find('query').value = ''
 })
 find('auth-mode').addEventListener('click', () => {
  registering = !registering
  displayStatus()
  updateAuth()
  find('username').focus()
 })
 find('auth').addEventListener('submit', async event => {
  event.preventDefault()
  const username = find('username').value.trim()
  const password = find('password').value
  const create = registering
  await run(async () => {
   try {
    account = create ? await cloud.signup(username, password) : await cloud.login(username, password)
   } finally {
    find('password').value = ''
   }
   updateTrigger()
   if (!account) {
    registering = false
    updateAuth()
    displayStatus('Chưa thể đăng nhập. Hãy thử lại sau.', 'error')
    return find('password')
   }
   if (saveAfterLogin) {
    saveAfterLogin = false
    return promptName()
   }
   renderProjects()
   await loadProjects()
   displayStatus()
   return find('save')
  }, create ? 'Đang tạo tài khoản…' : 'Đang đăng nhập…')
 })
 find('signout').addEventListener('click', () => run(async () => {
  if(editor.cloudDocument&&!editor.replace('diagram "Sơ đồ mới" {\n  characters {\n  }\n  organizations {\n  }\n  relationships {\n  }\n}\n',false))return find('signout')
  await cloud.logout()
  clearAccount()
  updateAuth()
  displayStatus('Đã đăng xuất.', 'success')
  return find('username')
 }, 'Đang đăng xuất…'))
 find('refresh').addEventListener('click', () => run(async () => {
  await loadProjects()
  displayStatus()
  return find('refresh')
 }, 'Đang tải dự án…'))
 find('query').addEventListener('input', renderProjectList)
 find('save').addEventListener('click', () => {
  if (active) saveProject(active, active.name)
  else chooseName()
 })
 find('save-copy').addEventListener('click', chooseName)
 find('name-cancel').addEventListener('click', backToProjects)
 find('name-form').addEventListener('submit', event => {
  event.preventDefault()
  const name = find('name').value.trim()
  if (!name) {
   displayStatus('Nhập tên dự án.', 'error')
   find('name').focus()
   return
  }
  saveProject(null, name)
 })
 find('delete-cancel').addEventListener('click', backToProjects)
 find('delete-confirm').addEventListener('click', () => {
  const project = selectedForDeletion
  if (!project) return
  run(async () => {
   await cloud.remove(project.id, project.version)
   if (active?.id === project.id) active = null
   projects = projects.filter(item => item.id !== project.id)
   selectedForDeletion = null
   renderProjects()
   displayStatus('Đã xóa dự án trên đám mây.', 'success')
   return find('save')
  }, 'Đang xóa dự án…')
 })
 window.addEventListener('crd:local-saved',()=>{active=null;documentRevision++})
 window.addEventListener('crd:document', () => {
  documentRevision++
  active = null
  if (dialog.open && currentView === 'library') renderProjects()
 })
 document.addEventListener('keydown', event => {
  if (!(event.ctrlKey || event.metaKey) || !event.shiftKey || event.key.toLowerCase() !== 's') return
  if (dialog.open || document.querySelector('dialog[open]')) return
  event.preventDefault()
  event.stopImmediatePropagation()
  requestSave()
 }, true)
 updateTrigger()
 readSession().catch(() => {})
})()
