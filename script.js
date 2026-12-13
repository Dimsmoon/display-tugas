const API_BASE = '/api';
const TASKS_API = `${API_BASE}/tasks`;

// Konfigurasi Supabase Storage
const SUPABASE_URL = 'https://dudfwajweyqkahnnopcr.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR1ZGZ3YWp3ZXlxa2Fobm5vcGNyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI4MzE0MzAsImV4cCI6MjEwODQwNzQzMH0.KWYRb-qbB8XE-CSXHT68Brhkch1AVoHuyMOJmHT7z_4';
const STORAGE_BUCKET = 'task-files';
const MAX_FILE_BYTES = 45 * 1024 * 1024;

let supabaseStorageClient = null;
if (window.supabase && SUPABASE_URL && SUPABASE_ANON_KEY) {
  supabaseStorageClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

function resolveFileUrl(task) {
  if (task && task.file_url) return task.file_url;
  if (task && task.file_path && supabaseStorageClient) {
    const { data } = supabaseStorageClient.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(task.file_path);
    if (data && data.publicUrl) return data.publicUrl;
  }
  return '';
}

function resolveFileName(task) {
  if (task && task.file_name) return task.file_name;
  const rawSource = (task && (task.file_path || task.file_url)) || '';
  const clean = rawSource.split('?')[0].split('/').pop() || '';
  return clean || 'berkas-tugas';
}

// State aplikasi
let allTasks = [];
let filteredTasks = [];
let selectedTaskId = null;
let pendingDeleteTaskId = null;
let lastFocusedTrigger = null;

// Elemen utama
const taskForm = document.getElementById('task-form');
const formSection = document.getElementById('form-section');
const formHeading = document.getElementById('form-heading');
const taskIdInput = document.getElementById('task-id');
const titleInput = document.getElementById('title');
const courseInput = document.getElementById('course');
const descriptionInput = document.getElementById('description');
const fileInput = document.getElementById('file');
const fileSelectionInfo = document.getElementById('file-selection-info');
const editFileHint = document.getElementById('edit-file-hint');
const uploadProgressText = document.getElementById('upload-progress-text');
const submitTaskBtn = document.getElementById('submit-task-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');

const listSection = document.getElementById('list-section');
const taskListEl = document.getElementById('task-list');
const taskSummaryText = document.getElementById('task-summary-text');
const searchInput = document.getElementById('search-input');
const courseFilter = document.getElementById('course-filter');

// Elemen detail langsung di halaman
const detailSection = document.getElementById('detail-section');
const backToListBtn = document.getElementById('back-to-list-btn');
const detailAdminActions = document.getElementById('detail-admin-actions');
const detailEditBtn = document.getElementById('detail-edit-btn');
const detailDeleteBtn = document.getElementById('detail-delete-btn');
const detailCourse = document.getElementById('detail-course');
const detailDate = document.getElementById('detail-date');
const detailTitle = document.getElementById('detail-title');
const detailDescription = document.getElementById('detail-description');
const detailFileName = document.getElementById('detail-file-name');
const detailFileSize = document.getElementById('detail-file-size');
const detailPreviewToggleBtn = document.getElementById('detail-preview-toggle-btn');
const detailDownloadLink = document.getElementById('detail-download-link');
const detailPreviewBox = document.getElementById('detail-preview-box');

// Elemen komentar
const commentForm = document.getElementById('comment-form');
const commentAuthorInput = document.getElementById('comment-author');
const commentBodyInput = document.getElementById('comment-body');
const submitCommentBtn = document.getElementById('submit-comment-btn');
const commentListEl = document.getElementById('comment-list');
const commentCountEl = document.getElementById('comment-count');

// Elemen admin & modal
const adminToggleBtn = document.getElementById('admin-toggle-btn');
const adminBtnLabel = document.getElementById('admin-btn-label');
const adminModal = document.getElementById('admin-modal');
const adminPinInput = document.getElementById('admin-pin-input');
const cancelAdminModalBtn = document.getElementById('cancel-admin-modal-btn');
const submitAdminPinBtn = document.getElementById('submit-admin-pin-btn');

const logoutModal = document.getElementById('logout-modal');
const cancelLogoutBtn = document.getElementById('cancel-logout-btn');
const confirmLogoutBtn = document.getElementById('confirm-logout-btn');

const deleteModal = document.getElementById('delete-modal');
const cancelDeleteBtn = document.getElementById('cancel-delete-btn');
const confirmDeleteBtn = document.getElementById('confirm-delete-btn');

const noticeModal = document.getElementById('notice-modal');
const noticeModalTitle = document.getElementById('notice-modal-title');
const noticeModalMessage = document.getElementById('notice-modal-message');
const closeNoticeBtn = document.getElementById('close-notice-btn');

const themeToggleBtn = document.getElementById('theme-toggle-btn');
const themeBtnLabel = document.getElementById('theme-btn-label');
const iconSun = document.getElementById('icon-sun');
const iconMoon = document.getElementById('icon-moon');

function getAdminPin() {
  return sessionStorage.getItem('admin_pin') || '';
}

function isAdmin() {
  return Boolean(getAdminPin());
}

function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (!num) return 'Ukuran tidak tercatat';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function escapeText(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function openDialog(dialogEl, triggerEl = null) {
  if (!dialogEl) return;
  lastFocusedTrigger = triggerEl || document.activeElement;
  dialogEl.classList.remove('hidden');
  const firstFocusable = dialogEl.querySelector('input, button');
  if (firstFocusable) firstFocusable.focus();
}

function closeDialog(dialogEl) {
  if (!dialogEl) return;
  dialogEl.classList.add('hidden');
  if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
    lastFocusedTrigger.focus();
    lastFocusedTrigger = null;
  }
}

function showNotice(message, title = 'Pemberitahuan', triggerEl = null) {
  if (noticeModalTitle) noticeModalTitle.textContent = title;
  if (noticeModalMessage) noticeModalMessage.textContent = message;
  openDialog(noticeModal, triggerEl);
}

closeNoticeBtn.addEventListener('click', () => closeDialog(noticeModal));

// Tema Gelap / Terang
function syncThemeUI() {
  const darkActive = document.documentElement.classList.contains('dark');
  if (themeBtnLabel) themeBtnLabel.textContent = darkActive ? 'Mode Terang' : 'Mode Gelap';
  if (iconSun) iconSun.classList.toggle('hidden', !darkActive);
  if (iconMoon) iconMoon.classList.toggle('hidden', darkActive);
}

themeToggleBtn.addEventListener('click', () => {
  document.documentElement.classList.toggle('dark');
  const darkActive = document.documentElement.classList.contains('dark');
  localStorage.setItem('theme', darkActive ? 'dark' : 'light');
  syncThemeUI();
});

// Status Admin
function syncAdminUI() {
  const active = isAdmin();
  formSection.classList.toggle('hidden', !active);
  detailAdminActions.classList.toggle('hidden', !active || !selectedTaskId);
  adminBtnLabel.textContent = active ? 'Keluar Admin' : 'Masuk Admin';
  renderTaskCards();
  if (selectedTaskId) {
    renderCommentsForSelectedTask();
  }
}

adminToggleBtn.addEventListener('click', () => {
  if (isAdmin()) {
    openDialog(logoutModal, adminToggleBtn);
  } else {
    adminPinInput.value = '';
    openDialog(adminModal, adminToggleBtn);
  }
});

cancelAdminModalBtn.addEventListener('click', () => closeDialog(adminModal));
cancelLogoutBtn.addEventListener('click', () => closeDialog(logoutModal));

submitAdminPinBtn.addEventListener('click', async () => {
  const pin = adminPinInput.value.trim();
  if (!pin) {
    showNotice('Masukkan PIN Admin terlebih dahulu.', 'Validasi PIN', submitAdminPinBtn);
    return;
  }

  submitAdminPinBtn.disabled = true;
  submitAdminPinBtn.textContent = 'Memeriksa...';

  try {
    const res = await fetch(`${API_BASE}/admin/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'PIN Admin tidak valid.');
    }

    sessionStorage.setItem('admin_pin', pin);
    adminPinInput.value = '';
    closeDialog(adminModal);
    syncAdminUI();
  } catch (err) {
    showNotice(err.message, 'PIN Ditolak', adminPinInput);
  } finally {
    submitAdminPinBtn.disabled = false;
    submitAdminPinBtn.textContent = 'Masuk';
  }
});

confirmLogoutBtn.addEventListener('click', () => {
  sessionStorage.removeItem('admin_pin');
  resetTaskForm();
  closeDialog(logoutModal);
  syncAdminUI();
});

// Upload langsung ke Supabase Storage
async function uploadFileToStorage(file) {
  if (!supabaseStorageClient) {
    throw new Error('Konfigurasi Supabase Storage belum diisi di script.js.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${Date.now()}-${safeName}`;

  if (uploadProgressText) {
    uploadProgressText.classList.remove('hidden');
    uploadProgressText.textContent = `Mengunggah ${file.name} (${formatFileSize(file.size)}) ke Supabase Storage...`;
  }

  const { error } = await supabaseStorageClient.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false
    });

  if (error) {
    throw new Error(`Gagal mengunggah ke Storage: ${error.message}`);
  }

  const { data: urlData } = supabaseStorageClient.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(storagePath);

  return {
    file_name: file.name,
    file_size: file.size,
    file_url: urlData.publicUrl,
    file_path: storagePath
  };
}

async function removeFileFromStorage(storagePath) {
  if (!supabaseStorageClient || !storagePath) return;
  await supabaseStorageClient.storage.from(STORAGE_BUCKET).remove([storagePath]);
}

// Validasi pemilihan file
fileInput.addEventListener('change', () => {
  const file = fileInput.files && fileInput.files[0];
  if (!file) {
    fileSelectionInfo.textContent = 'Belum ada berkas dipilih.';
    return;
  }

  if (file.size > MAX_FILE_BYTES) {
    showNotice('Ukuran berkas melebihi batas maksimal 45 MB.', 'Ukuran Berkas');
    fileInput.value = '';
    fileSelectionInfo.textContent = 'Berkas ditolak karena melebihi batas ukuran.';
    return;
  }

  fileSelectionInfo.textContent = `Berkas terpilih: ${file.name} (${formatFileSize(file.size)})`;
});

function resetTaskForm() {
  taskForm.reset();
  taskIdInput.value = '';
  formHeading.textContent = 'Unggah Tugas Baru';
  submitTaskBtn.textContent = 'Simpan Tugas';
  cancelEditBtn.classList.add('hidden');
  editFileHint.classList.add('hidden');
  fileSelectionInfo.textContent = 'Belum ada berkas dipilih.';
  if (uploadProgressText) {
    uploadProgressText.classList.add('hidden');
    uploadProgressText.textContent = '';
  }
}

cancelEditBtn.addEventListener('click', resetTaskForm);

function startEditTask(task) {
  if (!isAdmin() || !task) return;
  const fileName = resolveFileName(task);
  taskIdInput.value = String(task.id);
  titleInput.value = task.title;
  courseInput.value = task.course;
  descriptionInput.value = task.description || '';
  fileInput.value = '';
  formHeading.textContent = `Edit Tugas: ${task.title}`;
  submitTaskBtn.textContent = 'Perbarui Tugas';
  cancelEditBtn.classList.remove('hidden');
  editFileHint.classList.remove('hidden');
  fileSelectionInfo.textContent = `Berkas saat ini: ${fileName} (${formatFileSize(task.file_size)})`;
  formSection.classList.remove('hidden');
  formSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  titleInput.focus();
}

// Submit Create atau Edit Tugas
taskForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!isAdmin()) {
    showNotice('Silakan masuk ke mode Admin terlebih dahulu.', 'Akses Terbatas', adminToggleBtn);
    return;
  }

  const title = titleInput.value.trim();
  const course = courseInput.value.trim();
  const description = descriptionInput.value.trim();
  const editingId = taskIdInput.value.trim();
  const chosenFile = fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;

  if (!title || !course) {
    showNotice('Judul tugas dan mata kuliah wajib diisi.', 'Data Belum Lengkap');
    return;
  }

  if (!editingId && !chosenFile) {
    showNotice('Pilih berkas tugas terlebih dahulu.', 'Berkas Wajib Ada');
    return;
  }

  if (chosenFile && chosenFile.size > MAX_FILE_BYTES) {
    showNotice('Ukuran berkas melebihi batas maksimal 45 MB.', 'Ukuran Berkas');
    return;
  }

  submitTaskBtn.disabled = true;
  submitTaskBtn.textContent = 'Menyimpan...';

  let newlyUploadedPath = null;

  try {
    let filePayload = null;
    if (chosenFile) {
      filePayload = await uploadFileToStorage(chosenFile);
      newlyUploadedPath = filePayload.file_path;
    }

    const pin = getAdminPin();

    if (editingId) {
      const bodyData = {
        title,
        course,
        description,
        ...(filePayload || {})
      };

      const res = await fetch(`${TASKS_API}/${editingId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': pin
        },
        body: JSON.stringify(bodyData)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memperbarui tugas.');
      }

      if (data.previousFilePath) {
        await removeFileFromStorage(data.previousFilePath);
      }
      newlyUploadedPath = null;
    } else {
      const res = await fetch(TASKS_API, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-pin': pin
        },
        body: JSON.stringify({
          title,
          course,
          description,
          ...filePayload
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan data tugas.');
      }
      newlyUploadedPath = null;
    }

    resetTaskForm();
    await loadTasks();
    if (selectedTaskId) {
      const updated = allTasks.find((item) => item.id === selectedTaskId);
      if (updated) {
        renderTaskDetail(updated);
      } else {
        closeTaskDetail();
      }
    }
  } catch (err) {
    if (newlyUploadedPath) {
      await removeFileFromStorage(newlyUploadedPath);
    }
    showNotice(err.message, 'Gagal Menyimpan');
  } finally {
    submitTaskBtn.disabled = false;
    submitTaskBtn.textContent = taskIdInput.value ? 'Perbarui Tugas' : 'Simpan Tugas';
    if (uploadProgressText) {
      uploadProgressText.classList.add('hidden');
      uploadProgressText.textContent = '';
    }
  }
});

// Hapus Tugas
detailDeleteBtn.addEventListener('click', () => {
  if (!selectedTaskId) return;
  pendingDeleteTaskId = selectedTaskId;
  openDialog(deleteModal, detailDeleteBtn);
});

cancelDeleteBtn.addEventListener('click', () => {
  pendingDeleteTaskId = null;
  closeDialog(deleteModal);
});

confirmDeleteBtn.addEventListener('click', async () => {
  if (!pendingDeleteTaskId) return;

  confirmDeleteBtn.disabled = true;
  confirmDeleteBtn.textContent = 'Menghapus...';

  try {
    const res = await fetch(`${TASKS_API}/${pendingDeleteTaskId}`, {
      method: 'DELETE',
      headers: { 'x-admin-pin': getAdminPin() }
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menghapus tugas.');
    }

    if (data.file_path) {
      await removeFileFromStorage(data.file_path);
    }

    closeDialog(deleteModal);
    pendingDeleteTaskId = null;
    closeTaskDetail();
    await loadTasks();
  } catch (err) {
    showNotice(err.message, 'Gagal Menghapus');
  } finally {
    confirmDeleteBtn.disabled = false;
    confirmDeleteBtn.textContent = 'Hapus Permanen';
  }
});

// Muat Daftar Tugas, Filter Mata Kuliah & Pencarian
function populateCourseFilter(tasks) {
  const prevValue = courseFilter.value || 'ALL';
  const courses = [...new Set(tasks.map((t) => t.course).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'id')
  );

  courseFilter.innerHTML = '<option value="ALL">Semua Mata Kuliah</option>';
  courses.forEach((courseName) => {
    const opt = document.createElement('option');
    opt.value = courseName;
    opt.textContent = courseName;
    courseFilter.appendChild(opt);
  });

  if (courses.includes(prevValue)) {
    courseFilter.value = prevValue;
  } else {
    courseFilter.value = 'ALL';
  }
}

function applyClientFilters() {
  const query = (searchInput.value || '').trim().toLowerCase();
  const chosenCourse = courseFilter.value || 'ALL';

  filteredTasks = allTasks.filter((task) => {
    const matchCourse = chosenCourse === 'ALL' || task.course === chosenCourse;
    const matchText =
      !query ||
      String(task.title || '').toLowerCase().includes(query) ||
      String(task.course || '').toLowerCase().includes(query) ||
      String(task.description || '').toLowerCase().includes(query) ||
      String(resolveFileName(task)).toLowerCase().includes(query);
    return matchCourse && matchText;
  });

  taskSummaryText.textContent = `Menampilkan ${filteredTasks.length} dari ${allTasks.length} tugas`;
  renderTaskCards();
}

function renderLoadingCards() {
  taskSummaryText.textContent = 'Memuat daftar tugas...';
  taskListEl.innerHTML = [1, 2, 3, 4]
    .map(
      () => `
      <div class="copper-card p-5 space-y-3 animate-pulse">
        <div class="h-4 w-28 bg-[#D6D2C7]/60 dark:bg-[#334155]/70 rounded"></div>
        <div class="h-6 w-3/4 bg-[#D6D2C7]/70 dark:bg-[#334155]/80 rounded"></div>
        <div class="h-4 w-full bg-[#D6D2C7]/50 dark:bg-[#334155]/50 rounded"></div>
        <div class="h-4 w-2/3 bg-[#D6D2C7]/50 dark:bg-[#334155]/50 rounded"></div>
      </div>
    `
    )
    .join('');
}

function renderErrorCards(message) {
  taskSummaryText.textContent = 'Terjadi kendala saat memuat data';
  taskListEl.innerHTML = `
    <div class="md:col-span-2 copper-panel p-6 space-y-3">
      <p class="font-bold text-[#DC2626] dark:text-[#EF4444]">Gagal memuat tugas</p>
      <p class="text-sm text-[#525866] dark:text-[#CBD5E1]">${escapeText(message)}</p>
      <button type="button" id="retry-load-tasks-btn" class="h-9 px-4 text-xs sm:text-sm btn-copper-primary">
        Muat Ulang
      </button>
    </div>
  `;
  const retryBtn = document.getElementById('retry-load-tasks-btn');
  if (retryBtn) retryBtn.addEventListener('click', loadTasks);
}

function createPreviewIconSvg() {
  return `<svg class="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>`;
}

function createDownloadIconSvg() {
  return `<svg class="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>`;
}

function createEditIconSvg() {
  return `<svg class="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>`;
}

function createDeleteIconSvg() {
  return `<svg class="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>`;
}

function renderTaskCards() {
  if (!filteredTasks.length) {
    const hasFilter = Boolean((searchInput.value || '').trim()) || courseFilter.value !== 'ALL';
    taskListEl.innerHTML = `
      <div class="md:col-span-2 copper-panel p-6 space-y-2">
        <p class="font-bold text-lg">
          ${hasFilter ? 'Tidak ada tugas yang cocok dengan pencarian' : 'Belum ada tugas tersimpan'}
        </p>
        <p class="text-sm text-[#525866] dark:text-[#CBD5E1]">
          ${
            hasFilter
              ? 'Ubah kata kunci pencarian atau pilih "Semua Mata Kuliah" untuk melihat arsip lainnya.'
              : isAdmin()
              ? 'Gunakan panel unggah di atas untuk menambahkan berkas tugas pertama.'
              : 'Masuk ke mode Admin untuk mulai mengunggah berkas tugas.'
          }
        </p>
      </div>
    `;
    return;
  }

  taskListEl.innerHTML = '';

  filteredTasks.forEach((task) => {
    const fileUrl = resolveFileUrl(task);
    const fileName = resolveFileName(task);

    const card = document.createElement('article');
    card.className = 'copper-card p-5 flex flex-col justify-between gap-4';

    const topMeta = document.createElement('div');
    topMeta.className = 'space-y-2.5';

    const metaRow = document.createElement('div');
    metaRow.className = 'flex items-center justify-between gap-2';

    const courseBadge = document.createElement('span');
    courseBadge.className = 'font-mono text-xs font-medium px-2.5 py-0.5 rounded-[6px] bg-[#C08532]/15 text-[#9A651D] dark:text-[#E0A854] border border-[#C08532]/35';
    courseBadge.textContent = task.course;

    const dateSpan = document.createElement('span');
    dateSpan.className = 'font-mono text-xs text-[#525866] dark:text-[#CBD5E1]';
    dateSpan.textContent = formatDate(task.created_at);

    metaRow.append(courseBadge, dateSpan);

    const heading = document.createElement('h3');
    heading.className = 'text-base sm:text-lg font-bold leading-snug';
    heading.textContent = task.title;

    const desc = document.createElement('p');
    desc.className = 'text-xs sm:text-sm text-[#525866] dark:text-[#CBD5E1] line-clamp-2 leading-relaxed';
    desc.textContent = task.description || 'Tidak ada deskripsi tambahan.';

    const fileBox = document.createElement('div');
    fileBox.className = 'px-3 py-1.5 rounded-[7px] bg-[#F2F1ED] dark:bg-[#111827] border border-[#D6D2C7] dark:border-[#334155]';

    const fileMeta = document.createElement('p');
    fileMeta.className = 'font-mono text-xs font-medium text-[#9A651D] dark:text-[#E0A854] truncate';
    fileMeta.textContent = `${fileName} (${formatFileSize(task.file_size)})`;
    fileBox.appendChild(fileMeta);

    topMeta.append(metaRow, heading, desc, fileBox);

    const actionsRow = document.createElement('div');
    actionsRow.className = 'pt-3.5 border-t border-[#D6D2C7] dark:border-[#334155] flex flex-wrap items-center justify-between gap-2.5';

    const detailBtn = document.createElement('button');
    detailBtn.type = 'button';
    detailBtn.className = 'btn-copper-secondary whitespace-nowrap shrink-0';
    detailBtn.textContent = 'Detail & Komentar';
    detailBtn.addEventListener('click', () => openTaskDetail(task.id, detailBtn));

    const rightControls = document.createElement('div');
    rightControls.className = 'flex items-center gap-1.5 shrink-0';

    const previewBtn = document.createElement('button');
    previewBtn.type = 'button';
    previewBtn.className = 'btn-icon-action';
    previewBtn.setAttribute('aria-label', `Pratinjau ${task.title}`);
    previewBtn.setAttribute('title', 'Pratinjau berkas');
    previewBtn.innerHTML = createPreviewIconSvg();
    previewBtn.addEventListener('click', async () => {
      await openTaskDetail(task.id, previewBtn);
      if (detailPreviewBox.classList.contains('hidden')) {
        detailPreviewToggleBtn.click();
      }
    });

    const downloadLink = document.createElement('a');
    downloadLink.href = fileUrl || '#';
    downloadLink.target = '_blank';
    downloadLink.rel = 'noopener noreferrer';
    downloadLink.download = fileName;
    downloadLink.className = 'btn-icon-action';
    downloadLink.setAttribute('aria-label', `Unduh ${fileName}`);
    downloadLink.setAttribute('title', 'Unduh berkas');
    downloadLink.innerHTML = createDownloadIconSvg();
    if (!fileUrl) {
      downloadLink.addEventListener('click', (e) => {
        e.preventDefault();
        showNotice('URL berkas tidak tersedia.', 'Berkas Tidak Ditemukan', downloadLink);
      });
    }

    rightControls.append(previewBtn, downloadLink);

    if (isAdmin()) {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn-icon-action';
      editBtn.setAttribute('aria-label', `Edit tugas ${task.title}`);
      editBtn.setAttribute('title', 'Edit tugas');
      editBtn.innerHTML = createEditIconSvg();
      editBtn.addEventListener('click', () => startEditTask(task));

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-icon-action btn-icon-delete';
      deleteBtn.setAttribute('aria-label', `Hapus tugas ${task.title}`);
      deleteBtn.setAttribute('title', 'Hapus tugas');
      deleteBtn.innerHTML = createDeleteIconSvg();
      deleteBtn.addEventListener('click', () => {
        pendingDeleteTaskId = task.id;
        openDialog(deleteModal, deleteBtn);
      });

      rightControls.append(editBtn, deleteBtn);
    }

    actionsRow.append(detailBtn, rightControls);
    card.append(topMeta, actionsRow);
    taskListEl.appendChild(card);
  });
}

async function loadTasks() {
  renderLoadingCards();
  try {
    const res = await fetch(TASKS_API);
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal mengambil data tugas.');
    }
    allTasks = Array.isArray(data) ? data : [];
    populateCourseFilter(allTasks);
    applyClientFilters();
  } catch (err) {
    renderErrorCards(err.message);
  }
}

searchInput.addEventListener('input', applyClientFilters);
courseFilter.addEventListener('change', applyClientFilters);

// Detail Langsung di Halaman + Komentar
function renderPreviewContent(url, fileName) {
  if (!url) {
    detailPreviewBox.innerHTML = `<p class="font-mono text-xs sm:text-sm p-3">URL berkas tidak tersedia untuk pratinjau.</p>`;
    return;
  }

  const ext = String(fileName || url || '').split('.').pop().split('?')[0].toLowerCase();
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) {
    detailPreviewBox.innerHTML = `<img src="${escapeText(url)}" alt="${escapeText(fileName)}" class="max-h-[480px] w-auto mx-auto rounded-[8px]">`;
  } else if (ext === 'pdf') {
    detailPreviewBox.innerHTML = `<iframe src="${escapeText(url)}" title="Pratinjau ${escapeText(fileName)}" class="w-full h-[460px] rounded-[8px]" frameborder="0"></iframe>`;
  } else {
    detailPreviewBox.innerHTML = `<p class="font-mono text-xs sm:text-sm p-3">Pratinjau langsung tersedia untuk berkas gambar dan PDF. Gunakan ikon Unduh untuk mengunduh ${escapeText(fileName)}.</p>`;
  }
}

function renderTaskDetail(task) {
  const fileUrl = resolveFileUrl(task);
  const fileName = resolveFileName(task);

  selectedTaskId = task.id;
  detailCourse.textContent = task.course;
  detailDate.textContent = formatDate(task.created_at);
  detailTitle.textContent = task.title;
  detailDescription.textContent = task.description || 'Tidak ada deskripsi tugas.';
  detailFileName.textContent = fileName;
  detailFileSize.textContent = formatFileSize(task.file_size);
  detailDownloadLink.href = fileUrl || '#';
  detailDownloadLink.setAttribute('download', fileName);

  detailPreviewBox.classList.add('hidden');
  detailPreviewBox.innerHTML = '';
  detailPreviewToggleBtn.setAttribute('aria-label', 'Pratinjau berkas');
  detailPreviewToggleBtn.setAttribute('title', 'Pratinjau berkas');

  detailAdminActions.classList.toggle('hidden', !isAdmin());
  detailSection.classList.remove('hidden');
  listSection.classList.add('hidden');

  detailEditBtn.onclick = () => startEditTask(task);
  detailPreviewToggleBtn.onclick = () => {
    const willOpen = detailPreviewBox.classList.contains('hidden');
    if (willOpen) {
      renderPreviewContent(fileUrl, fileName);
      detailPreviewBox.classList.remove('hidden');
      detailPreviewToggleBtn.setAttribute('aria-label', 'Tutup pratinjau berkas');
      detailPreviewToggleBtn.setAttribute('title', 'Tutup pratinjau');
    } else {
      detailPreviewBox.classList.add('hidden');
      detailPreviewBox.innerHTML = '';
      detailPreviewToggleBtn.setAttribute('aria-label', 'Pratinjau berkas');
      detailPreviewToggleBtn.setAttribute('title', 'Pratinjau berkas');
    }
  };
}

async function openTaskDetail(taskId, triggerEl = null) {
  const found = allTasks.find((t) => t.id === taskId);
  if (!found) return;
  lastFocusedTrigger = triggerEl;
  renderTaskDetail(found);
  detailSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  await loadComments(taskId);
}

function closeTaskDetail() {
  selectedTaskId = null;
  detailSection.classList.add('hidden');
  detailPreviewBox.classList.add('hidden');
  detailPreviewBox.innerHTML = '';
  listSection.classList.remove('hidden');
  if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
    lastFocusedTrigger.focus();
    lastFocusedTrigger = null;
  }
}

backToListBtn.addEventListener('click', closeTaskDetail);

async function loadComments(taskId) {
  commentListEl.innerHTML = '<p class="font-mono text-xs">Memuat komentar...</p>';
  try {
    const res = await fetch(`${TASKS_API}/${taskId}/comments`);
    const rows = await res.json();
    if (!res.ok) throw new Error(rows.error || 'Gagal memuat komentar.');
    renderComments(Array.isArray(rows) ? rows : []);
  } catch (err) {
    commentListEl.innerHTML = `<p class="text-xs text-[#DC2626] dark:text-[#EF4444]">${escapeText(err.message)}</p>`;
  }
}

function renderComments(comments) {
  commentCountEl.textContent = String(comments.length);
  if (!comments.length) {
    commentListEl.innerHTML = '<p class="text-xs sm:text-sm text-[#525866] dark:text-[#CBD5E1]">Belum ada komentar pada tugas ini.</p>';
    return;
  }

  commentListEl.innerHTML = '';
  comments.forEach((item) => {
    const box = document.createElement('div');
    box.className = 'p-4 rounded-[8px] border border-[#D6D2C7] dark:border-[#334155] bg-[#F2F1ED] dark:bg-[#111827] space-y-2';

    const header = document.createElement('div');
    header.className = 'flex items-center justify-between gap-2';

    const author = document.createElement('span');
    author.className = 'text-xs sm:text-sm font-bold';
    author.textContent = item.author_name;

    const rightSide = document.createElement('div');
    rightSide.className = 'flex items-center gap-2';

    const dateTag = document.createElement('span');
    dateTag.className = 'font-mono text-xs text-[#525866] dark:text-[#CBD5E1]';
    dateTag.textContent = formatDate(item.created_at);
    rightSide.appendChild(dateTag);

    if (isAdmin()) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-icon-action btn-icon-delete';
      delBtn.setAttribute('aria-label', 'Hapus komentar');
      delBtn.setAttribute('title', 'Hapus komentar');
      delBtn.innerHTML = createDeleteIconSvg();
      delBtn.addEventListener('click', async () => {
        try {
          const res = await fetch(`${API_BASE}/comments/${item.id}`, {
            method: 'DELETE',
            headers: { 'x-admin-pin': getAdminPin() }
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Gagal menghapus komentar.');
          await loadComments(selectedTaskId);
        } catch (err) {
          showNotice(err.message, 'Gagal Menghapus Komentar');
        }
      });
      rightSide.appendChild(delBtn);
    }

    header.append(author, rightSide);

    const bodyText = document.createElement('p');
    bodyText.className = 'text-xs sm:text-sm leading-relaxed whitespace-pre-line';
    bodyText.textContent = item.body;

    box.append(header, bodyText);
    commentListEl.appendChild(box);
  });
}

function renderCommentsForSelectedTask() {
  if (selectedTaskId) {
    loadComments(selectedTaskId);
  }
}

commentForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!selectedTaskId) return;

  const authorName = commentAuthorInput.value.trim();
  const body = commentBodyInput.value.trim();

  if (!authorName || !body) {
    showNotice('Nama dan isi komentar wajib diisi.', 'Komentar Belum Lengkap');
    return;
  }

  submitCommentBtn.disabled = true;
  submitCommentBtn.textContent = 'Mengirim...';

  try {
    const res = await fetch(`${TASKS_API}/${selectedTaskId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author_name: authorName, body })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mengirim komentar.');

    commentAuthorInput.value = '';
    commentBodyInput.value = '';
    await loadComments(selectedTaskId);
  } catch (err) {
    showNotice(err.message, 'Gagal Mengirim Komentar');
  } finally {
    submitCommentBtn.disabled = false;
    submitCommentBtn.textContent = 'Kirim Komentar';
  }
});

// Tutup dialog aktif dengan tombol Escape
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!noticeModal.classList.contains('hidden')) {
    closeDialog(noticeModal);
  } else if (!deleteModal.classList.contains('hidden')) {
    pendingDeleteTaskId = null;
    closeDialog(deleteModal);
  } else if (!logoutModal.classList.contains('hidden')) {
    closeDialog(logoutModal);
  } else if (!adminModal.classList.contains('hidden')) {
    closeDialog(adminModal);
  }
});

// Inisialisasi
syncThemeUI();
syncAdminUI();
loadTasks();