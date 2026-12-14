// File Uploader — direct uploads to Vercel Blob via @vercel/blob/client
import { upload } from '@vercel/blob/client';

const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const browseBtn = document.getElementById('browseBtn');
const fileList = document.getElementById('fileList');
const filesUl = document.getElementById('files');
const uploadAllBtn = document.getElementById('uploadAllBtn');
const clearBtn = document.getElementById('clearBtn');
const toast = document.getElementById('toast');

let items = []; // { id, file, status, url }
let idCounter = 0;
let toastTimer = null;

function showToast(msg) {
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
}

function formatSize(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
}

function fileIcon(file) {
  if (file.type.startsWith('image/')) {
    const url = URL.createObjectURL(file);
    return `<img src="${url}" alt="">`;
  }
  const icons = {
    pdf: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
    zip: '<path d="M21 8v13H3V8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/>',
    video: '<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/>',
    audio: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>'
  };
  let key = 'doc';
  if (file.type.includes('pdf')) key = 'pdf';
  else if (file.type.includes('zip') || file.type.includes('rar') || file.type.includes('7z')) key = 'zip';
  else if (file.type.startsWith('video/')) key = 'video';
  else if (file.type.startsWith('audio/')) key = 'audio';
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`;
}

function render() {
  fileList.hidden = items.length === 0;
  filesUl.innerHTML = '';

  items.forEach(item => {
    const li = document.createElement('li');
    li.className = 'file-item';
    li.dataset.id = item.id;

    const statusText =
      item.status === 'done' ? 'تم الرفع ✓' :
      item.status === 'uploading' ? 'جارٍ الرفع…' :
      item.status === 'error' ? 'فشل الرفع' : 'جاهز';

    li.innerHTML = `
      <div class="file-thumb">${fileIcon(item.file)}</div>
      <div class="file-info">
        <div class="file-name" title="${item.file.name.replace(/"/g, '&quot;')}">${item.file.name}</div>
        <div class="file-meta">${formatSize(item.file.size)} · <span class="status-text ${item.status === 'done' ? 'ok' : item.status === 'error' ? 'err' : ''}">${statusText}</span></div>
        <div class="progress"><div class="progress-bar ${item.status === 'done' ? 'done' : item.status === 'error' ? 'error' : ''}" style="width:${item.progress || 0}%"></div></div>
      </div>
      <div class="file-actions">
        ${item.status === 'done' ? `
          <button type="button" class="icon-btn copy" title="نسخ الرابط" data-action="copy">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          </button>
          <a class="icon-btn" title="فتح الرابط" href="${item.url}" target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          </a>` : `
          <button type="button" class="icon-btn" title="${item.status === 'error' ? 'إعادة المحاولة' : 'رفع'}" data-action="upload" ${item.status === 'uploading' ? 'disabled' : ''}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          </button>`}
        <button type="button" class="icon-btn remove" title="إزالة" data-action="remove" ${item.status === 'uploading' ? 'disabled' : ''}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>`;

    li.querySelectorAll('[data-action]').forEach(btn => {
      btn.addEventListener('click', () => handleAction(item, btn.dataset.action));
    });

    filesUl.appendChild(li);
  });

  const pending = items.some(i => i.status === 'queued' || i.status === 'error');
  uploadAllBtn.disabled = !pending || items.some(i => i.status === 'uploading');
}

function handleAction(item, action) {
  if (action === 'upload') uploadFile(item);
  else if (action === 'remove') {
    items = items.filter(i => i.id !== item.id);
    render();
  } else if (action === 'copy') {
    navigator.clipboard.writeText(item.url)
      .then(() => showToast('تم نسخ الرابط ✓'))
      .catch(() => showToast('تعذّر النسخ — انسخ الرابط يدوياً'));
  }
}

async function uploadFile(item) {
  if (item.status === 'uploading') return;
  item.status = 'uploading';
  item.progress = 0;
  render();

  try {
    const blob = await upload(item.file.name, item.file, {
      access: 'public',
      handleUploadUrl: '/api/token',
      multipart: item.file.size > 100 * 1024 * 1024,
      onUploadProgress: ({ percentage }) => {
        item.progress = Math.round(percentage);
        const bar = filesUl.querySelector(`[data-id="${item.id}"] .progress-bar`);
        if (bar) bar.style.width = item.progress + '%';
      },
    });

    item.url = blob.url;
    item.status = 'done';
    item.progress = 100;
    showToast('تم رفع ' + item.file.name + ' ✓');
  } catch (err) {
    console.error('Upload error:', err);
    item.status = 'error';
    showToast('فشل رفع ' + item.file.name + ' — تأكد من إعداد Vercel Blob');
  }
  render();
}

function addFiles(fileList) {
  if (!fileList.length) return;

  [...fileList].forEach(file => {
    if (file.size > 512 * 1024 * 1024) {
      showToast(file.name + ' أكبر من الحد الأقصى (512 ميجا)');
      return;
    }
    items.push({ id: ++idCounter, file, status: 'queued', progress: 0, url: null });
  });
  render();
  // Auto-upload sequentially
  const queue = items.filter(i => i.status === 'queued');
  let chain = Promise.resolve();
  queue.forEach(item => {
    chain = chain.then(() => new Promise(resolve => {
      const check = setInterval(() => {
        if (item.status !== 'uploading') { clearInterval(check); resolve(); }
      }, 300);
      uploadFile(item);
    }));
  });
}

// Events
browseBtn.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
dropzone.addEventListener('click', () => fileInput.click());
dropzone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
fileInput.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });

['dragenter', 'dragover'].forEach(evt => dropzone.addEventListener(evt, e => { e.preventDefault(); dropzone.classList.add('dragging'); }));
['dragleave', 'drop'].forEach(evt => dropzone.addEventListener(evt, e => { e.preventDefault(); dropzone.classList.remove('dragging'); }));
dropzone.addEventListener('drop', e => addFiles(e.dataTransfer.files));

// Prevent browser from opening dropped files
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => e.preventDefault());

uploadAllBtn.addEventListener('click', () => {
  items.filter(i => i.status === 'queued' || i.status === 'error').forEach(uploadFile);
});

clearBtn.addEventListener('click', () => {
  items = [];
  render();
});
