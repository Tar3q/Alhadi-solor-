/* ============================================================
   ALHADI SOLAR INVOICE APP — JAVASCRIPT  (v3 – full fix)
   ============================================================ */
'use strict';

let currentRows = [];
let savedInvoices = JSON.parse(localStorage.getItem('alhadi_invoices') || '[]');
let itemsDB = JSON.parse(localStorage.getItem('alhadi_items') || '[]');
let activeInputEl = null;
let currentInvoiceId = null;
let isExporting = false;

const DEFAULT_ROWS = 13;

// Initialize icons
window.addEventListener('load', () => {
  feather.replace();
});

// ── INIT ────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setTodayDate();
  setNextInvoiceNo();
  initRows(DEFAULT_ROWS);
  renderSavedList();
  renderItemsList();

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#autocomplete-dropdown') &&
      !e.target.classList.contains('td-desc-input')) {
      hideAutocomplete();
    }
  });
});

function setTodayDate() {
  const d = new Date();
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  document.getElementById('inv-date').value = `${yy}-${mm}-${dd}`;
}

function setNextInvoiceNo() {
  if (!savedInvoices.length) {
    document.getElementById('inv-no').value = '001';
    return;
  }
  const last = savedInvoices[0];
  const num = parseInt(last.no) || 0;
  document.getElementById('inv-no').value = String(num + 1).padStart(3, '0');
}

// ── SCREEN NAV ───────────────────────────────────────────────
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('screen-' + name).classList.add('active');
  document.getElementById('btn-' + name).classList.add('active');
  if (name === 'saved') renderSavedList();
  if (name === 'items') renderItemsList();
}

// ── ROW MANAGEMENT ───────────────────────────────────────────
function initRows(count) {
  currentRows = [];
  for (let i = 0; i < count; i++) {
    currentRows.push({ desc: '', qty: 0, price: 0, total: 0 });
  }
  renderTable();
}

function addRow() {
  currentRows.push({ desc: '', qty: 0, price: 0, total: 0 });
  renderTable();
  setTimeout(() => {
    document.getElementById('inv-tbody').lastElementChild
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 100);
}

function renderTable() {
  const tbody = document.getElementById('inv-tbody');
  tbody.innerHTML = '';

  currentRows.forEach((row, i) => {
    const tr = document.createElement('tr');
    // alternating background
    tr.className = i % 2 === 0 ? 'row-odd' : 'row-even';
    tr.innerHTML = `
      <td class="row-num-cell">${i + 1}</td>
      <td class="td-desc-cell">
        <input type="text"
               class="td-input td-desc-input"
               data-row="${i}" data-field="desc"
               value="${escHtml(row.desc)}"
               autocomplete="off"
               id="desc-${i}"/>
      </td>
      <td class="td-center-cell">
        <input type="number"
               class="td-input td-num-input"
               data-row="${i}" data-field="qty"
               value="${row.qty}"
               min="0"
               id="qty-${i}" 
               />
      </td>
      <td class="td-center-cell">
        <input type="number"
               class="td-input td-num-input"
               data-row="${i}" data-field="price"
               value="${row.price !== undefined ? parseFloat(row.price || 0) : ''}"
               min="0" step="0.01"
               id="price-${i}"/>
      </td>
      <td class="td-total-val" id="rowtotal-${i}">${fmtNum(row.total)}</td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll('.td-input').forEach(inp => {
    inp.addEventListener('input', onCellInput);
    inp.addEventListener('change', onCellChange);
  });
  tbody.querySelectorAll('.td-desc-input').forEach(inp => {
    inp.addEventListener('focus', onDescFocus);
    inp.addEventListener('input', onDescInput);
  });
  tbody.querySelectorAll('.td-num-input').forEach(inp => {
    inp.addEventListener('focus', onNumFocus);
    inp.addEventListener('blur', onNumBlur);
  });

  updateGrandTotal();
}

function onNumFocus(e) {
  // Store the old value and clear the input
  e.target.dataset.oldValue = e.target.value;
  e.target.value = '';
}

function onNumBlur(e) {
  // If left empty, restore the old value
  if (e.target.value === '') {
    e.target.value = e.target.dataset.oldValue || '';
    const row = parseInt(e.target.dataset.row);
    const field = e.target.dataset.field;
    currentRows[row][field] = e.target.value;
    calcRowTotal(row);
    updateGrandTotal();
  }
}

function onCellChange(e) {
  const row = parseInt(e.target.dataset.row);
  const field = e.target.dataset.field;
  currentRows[row][field] = e.target.value;
  calcRowTotal(row);
  updateGrandTotal();
}

function onCellInput(e) {
  const row = parseInt(e.target.dataset.row);
  const field = e.target.dataset.field;
  currentRows[row][field] = e.target.value;
  if (field === 'qty' || field === 'price') {
    calcRowTotal(row);
    updateGrandTotal();
  }
}

function calcRowTotal(rowIdx) {
  const row = currentRows[rowIdx];
  const qty = parseFloat(row.qty) || 0;
  const price = parseFloat(row.price) || 0;
  row.total = qty * price;
  const cell = document.getElementById(`rowtotal-${rowIdx}`);
  if (cell) cell.textContent = fmtNum(row.total);
}

function updateGrandTotal() {
  const grand = currentRows.reduce((s, r) => s + (r.total || 0), 0);
  const fmt = fmtNum(grand);
  const el1 = document.getElementById('grand-total');
  const el2 = document.getElementById('grand-banner-val');
  if (el1) el1.textContent = fmt;
  if (el2) el2.textContent = fmt + ' ج.س';
}

// ── AUTOCOMPLETE ────────────────────────────────────────────
function onDescFocus(e) { activeInputEl = e.target; showSuggestions(e.target.value, e.target); }
function onDescInput(e) { activeInputEl = e.target; showSuggestions(e.target.value, e.target); }

function showSuggestions(query, inputEl) {
  const dropdown = document.getElementById('autocomplete-dropdown');
  if (!itemsDB.length) { hideAutocomplete(); return; }
  const q = query.trim().toLowerCase();
  const matches = q
    ? itemsDB.filter(it => it.name.toLowerCase().includes(q) || (it.desc && it.desc.toLowerCase().includes(q)))
    : itemsDB;
  if (!matches.length) { hideAutocomplete(); return; }

  dropdown.innerHTML = '';
  matches.forEach(item => {
    const div = document.createElement('div');
    div.className = 'ac-item';
    div.innerHTML = `<span class="ac-item-name">${escHtml(item.name)}</span>
                     <span class="ac-item-price">السعر: ${fmtNum(item.price)} ج.س</span>`;
    div.addEventListener('mousedown', ev => { ev.preventDefault(); applyAutocomplete(item); });
    div.addEventListener('touchstart', ev => { ev.preventDefault(); applyAutocomplete(item); }, { passive: false });
    dropdown.appendChild(div);
  });

  const rect = inputEl.getBoundingClientRect();
  dropdown.style.top = (rect.bottom + window.scrollY + 2) + 'px';
  dropdown.style.left = rect.left - 30 + 'px';
  dropdown.style.width = Math.max(rect.width, 200) + 'px';
  dropdown.classList.remove('hidden');
}

function applyAutocomplete(item) {
  if (!activeInputEl) return;
  const row = parseInt(activeInputEl.dataset.row);
  currentRows[row].desc = item.name + (item.desc ? ' - ' + item.desc : '');
  activeInputEl.value = currentRows[row].desc;
  const priceInp = document.getElementById(`price-${row}`);
  if (priceInp && (!currentRows[row].price || parseFloat(currentRows[row].price) === 0)) {
    currentRows[row].price = item.price;
    priceInp.value = parseFloat(item.price || 0);
  }
  calcRowTotal(row);
  updateGrandTotal();
  hideAutocomplete();
  const qtyInp = document.getElementById(`qty-${row}`);
  if (qtyInp) qtyInp.focus();
  if (qtyInp.value == "0") {
    qtyInp.value = "";
  }
}
function hideAutocomplete() {
  const dd = document.getElementById('autocomplete-dropdown');
  if (dd) dd.classList.add('hidden');
}

// ── COLLECT DATA ─────────────────────────────────────────────
function collectInvoiceData() {
  return {
    date: document.getElementById('inv-date').value,
    no: document.getElementById('inv-no').value,
    customer: document.getElementById('inv-customer').value,
    payType: document.querySelector('input[name="pay"]:checked')?.value || 'نقد',
    sigReceiver: document.getElementById('sig-receiver').value,
    allRows: JSON.parse(JSON.stringify(currentRows)),
    savedAt: new Date().toLocaleString('ar-SD'),
    grand: currentRows.reduce((s, r) => s + (r.total || 0), 0),
  };
}

// ── SAVE ──────────────────────────────────────────────────────
function saveInvoice() {
  const data = collectInvoiceData();
  if (currentInvoiceId !== null) {
    const idx = savedInvoices.findIndex(inv => inv.id === currentInvoiceId);
    if (idx !== -1) {
      savedInvoices[idx] = { ...data, id: currentInvoiceId };
      persistInvoices();
      showToast('<i data-feather="check-circle" style="width:16px;height:16px;margin-bottom:-3px;"></i> تم تحديث الفاتورة بنجاح');
      return;
    }
  }
  const id = Date.now();
  currentInvoiceId = id;
  savedInvoices.unshift({ ...data, id });
  persistInvoices();
  showToast('<i data-feather="check-circle" style="width:16px;height:16px;margin-bottom:-3px;"></i> تم حفظ الفاتورة بنجاح');
}

function persistInvoices() {
  try {
    localStorage.setItem('alhadi_invoices', JSON.stringify(savedInvoices));
  } catch (e) {
    showToast('<i data-feather="alert-triangle" style="width:16px;height:16px;margin-bottom:-3px;"></i> فشل الحفظ: المساحة ممتلئة');
  }
}

// ── RESET ─────────────────────────────────────────────────────
function resetInvoice() {
  if (!confirm('هل تريد مسح الفاتورة الحالية؟')) return;
  currentInvoiceId = null;
  setTodayDate();
  setNextInvoiceNo();
  document.getElementById('inv-customer').value = '';
  document.getElementById('sig-receiver').value = '';
  document.getElementById('pay-cash').checked = true;
  initRows(DEFAULT_ROWS);
  showToast('<i data-feather="trash-2" style="width:16px;height:16px;margin-bottom:-3px;"></i> تم مسح الفاتورة');
}

// ── LOAD INVOICE ─────────────────────────────────────────────
function loadInvoice(id) {
  const inv = savedInvoices.find(i => i.id === id);
  if (!inv) return;
  currentInvoiceId = id;
  document.getElementById('inv-date').value = inv.date || '';
  document.getElementById('inv-no').value = inv.no || '';
  document.getElementById('inv-customer').value = inv.customer || '';
  document.getElementById('sig-receiver').value = inv.sigReceiver || '';
  document.querySelectorAll('input[name="pay"]').forEach(r => { r.checked = r.value === inv.payType; });

  const rows = inv.allRows || [];
  currentRows = rows.map(r => ({
    desc: r.desc || '',
    qty: parseFloat(r.qty) || 0,
    price: parseFloat(r.price) || 0,
    total: parseFloat(r.total) || 0,
  }));
  while (currentRows.length < DEFAULT_ROWS) {
    currentRows.push({ desc: '', qty: 0, price: 0, total: 0 });
  }
  renderTable();
  showScreen('new');
  showToast('<i data-feather="file-text" style="width:16px;height:16px;margin-bottom:-3px;"></i> تم تحميل الفاتورة للتعديل');
}

function deleteInvoice(id) {
  if (!confirm('هل تريد حذف هذه الفاتورة نهائياً؟')) return;
  savedInvoices = savedInvoices.filter(i => i.id !== id);
  persistInvoices();
  renderSavedList();
  showToast('<i data-feather="trash-2" style="width:16px;height:16px;margin-bottom:-3px;"></i> تم حذف الفاتورة');
}

// ── RENDER SAVED LIST ────────────────────────────────────────
function renderSavedList() {
  const container = document.getElementById('saved-list');
  if (!savedInvoices.length) {
    container.innerHTML = `<div class="empty-state"><i data-feather="folder" class="empty-icon"></i><p>لا توجد فواتير محفوظة بعد</p></div>`;
    feather.replace();
    return;
  }
  container.innerHTML = savedInvoices.map(inv => `
    <div class="saved-card">
      <div class="saved-card-header">
        <span class="saved-card-title">${escHtml(inv.customer || 'بدون اسم عميل')}</span>
        <span class="saved-card-date">${escHtml(inv.date || '')}</span>
      </div>
      <div class="saved-card-body">
        <div>رقم: <strong>${escHtml(inv.no || '—')}</strong> &nbsp;|&nbsp; ${escHtml(inv.payType || 'نقد')}</div>
        <div class="saved-card-total">الإجمالي: ${fmtNum(inv.grand)} ج.س</div>
        <div class="saved-card-meta">${escHtml(inv.savedAt || '')}</div>
      </div>
      <div class="saved-card-actions">
        <button class="saved-action-btn sa-load"   onclick="loadInvoice(${inv.id})"><i data-feather="edit-2" style="width:14px;height:14px;margin-bottom:-2px;"></i> تعديل</button>
        <button class="saved-action-btn sa-pdf"    onclick="exportSavedPDF(${inv.id})"><i data-feather="file" style="width:14px;height:14px;margin-bottom:-2px;"></i> PDF</button>
        <button class="saved-action-btn sa-jpg"    onclick="exportSavedJPG(${inv.id})"><i data-feather="image" style="width:14px;height:14px;margin-bottom:-2px;"></i> صورة</button>
        <button class="saved-action-btn sa-share"  onclick="shareSaved(${inv.id})"><i data-feather="share-2" style="width:14px;height:14px;margin-bottom:-2px;"></i> مشاركة</button>
        <button class="saved-action-btn sa-delete" onclick="deleteInvoice(${inv.id})"><i data-feather="trash-2" style="width:14px;height:14px;margin-bottom:-2px;"></i></button>
      </div>
    </div>`).join('');
  feather.replace();
}

// ── ITEMS DB ──────────────────────────────────────────────────
let editingItemId = null;

function addItem() {
  const name = document.getElementById('new-item-name').value.trim();
  const desc = document.getElementById('new-item-desc').value.trim();
  const price = parseFloat(document.getElementById('new-item-price').value) || 0;
  if (!name) { showToast('يرجى إدخال اسم الصنف'); return; }

  if (editingItemId) {
    const idx = itemsDB.findIndex(i => i.id === editingItemId);
    if (idx !== -1) itemsDB[idx] = { id: editingItemId, name, desc, price };
    editingItemId = null;
    showToast('تم تعديل الصنف');
  } else {
    itemsDB.unshift({ id: Date.now(), name, desc, price });
    showToast('تم إضافة الصنف');
  }

  localStorage.setItem('alhadi_items', JSON.stringify(itemsDB));
  document.getElementById('new-item-name').value = '';
  document.getElementById('new-item-desc').value = '';
  document.getElementById('new-item-price').value = '';
  document.querySelector('.add-item-btn').innerHTML = '<i data-feather="plus"></i> إضافة صنف';
  feather.replace();
  renderItemsList();
}

function editItem(id) {
  const item = itemsDB.find(i => i.id === id);
  if (!item) return;
  document.getElementById('new-item-name').value = item.name;
  document.getElementById('new-item-desc').value = item.desc || '';
  document.getElementById('new-item-price').value = item.price || '';
  editingItemId = id;
  document.querySelector('.add-item-btn').innerHTML = '<i data-feather="save"></i> حفظ التعديلات';
  feather.replace();
  document.getElementById('new-item-name').focus();
}

function deleteItem(id) {
  itemsDB = itemsDB.filter(i => i.id !== id);
  localStorage.setItem('alhadi_items', JSON.stringify(itemsDB));
  renderItemsList();
  showToast('تم حذف الصنف');
}

function renderItemsList() {
  const container = document.getElementById('items-list');
  if (!itemsDB.length) {
    container.innerHTML = `<div class="empty-state"><i data-feather="package" class="empty-icon" style="width:48px;height:48px;"></i><p>لا توجد أصناف مضافة بعد</p></div>`;
    feather.replace();
    return;
  }
  container.innerHTML = itemsDB.map(item => `
    <div class="item-card">
      <div class="item-info">
        <div class="item-name">${escHtml(item.name)}</div>
        ${item.desc ? `<div class="item-desc">${escHtml(item.desc)}</div>` : ''}
        <div class="item-price">السعر: ${fmtNum(item.price)} ج.س</div>
      </div>
      <div style="display:flex; gap:6px;">
        <button class="item-edit-btn" onclick="editItem(${item.id})"><i data-feather="edit-2" style="width:16px;height:16px;"></i></button>
        <button class="item-del-btn" onclick="deleteItem(${item.id})"><i data-feather="trash-2" style="width:16px;height:16px;"></i></button>
      </div>
    </div>`).join('');
  feather.replace();
}

// ══════════════════════════════════════════════════════════════
//  EXPORT CORE — captureInvoice
//  Renders the invoice into a clean off-screen clone then captures
// ══════════════════════════════════════════════════════════════
async function captureInvoice() {
  const original = document.getElementById('invoice');

  // Clone the invoice element
  const clone = original.cloneNode(true);
  clone.style.cssText = `
    position: fixed;
    left: -9999px;
    top: 0;
    width: 430px;
    background: #fff;
    direction: rtl;
    font-family: Cairo, Tajawal, sans-serif;
    z-index: -999;
  `;
  document.body.appendChild(clone);

  // ── Replace inputs with plain text in the clone ──
  const originalInputs = original.querySelectorAll('input[type="text"], input[type="date"], input[type="number"]');
  clone.querySelectorAll('input[type="text"], input[type="date"], input[type="number"]').forEach((inp, idx) => {
    const span = document.createElement('span');
    span.style.cssText = 'display:inline-block;font-family:inherit;font-size:inherit;color:inherit;text-align:inherit;width:100%;padding:4px 3px;';
    span.textContent = originalInputs[idx].value || '';
    inp.parentNode.replaceChild(span, inp);
  });

  // ── Replace radio buttons: show selected as bullet ──
  const selectedPay = document.querySelector('input[name="pay"]:checked')?.value || 'نقد';
  clone.querySelectorAll('.pay-types').forEach(pt => {
    const span = document.createElement('span');
    span.style.cssText = 'font-size:11px;font-weight:700;color:#1a6b1f;';
    span.textContent = '● ' + selectedPay;
    pt.replaceWith(span);
  });

  // Logo is already base64 in the DOM, no need to fix it.

  // ── Remove empty rows in clone to make PDF compact (optional: keep all) ──
  // (we keep all rows so layout matches the original)

  await wait(150);

  const canvas = await html2canvas(clone, {
    scale: 4,
    useCORS: true,
    allowTaint: false,
    backgroundColor: '#ffffff',
    logging: false,
    width: clone.scrollWidth,
    height: clone.scrollHeight,
  });

  document.body.removeChild(clone);
  return canvas;
}



// ── EXPORT PDF ────────────────────────────────────────────────
async function exportPDF() {
  if (isExporting) return;
  isExporting = true;
  showProgress('⏳ جاري إنشاء ملف PDF...');
  try {
    const canvas = await captureInvoice();
    const { jsPDF } = window.jspdf;
    const imgData = canvas.toDataURL('image/png');
    // A4 proportional
    const pxPerMm = canvas.width / 210;
    const mmW = 210;
    const mmH = canvas.height / pxPerMm;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [mmW, mmH] });
    pdf.addImage(imgData, 'PNG', 0, 0, mmW, mmH);
    const fname = `فاتورة_${document.getElementById('inv-no').value || Date.now()}.pdf`;
    pdf.save(fname);
    showToast('<i data-feather="check-circle" style="width:16px;height:16px;margin-bottom:-3px;"></i> تم تصدير PDF بنجاح');
  } catch (e) {
    console.error('exportPDF:', e);
    showToast('<i data-feather="x-circle" style="width:16px;height:16px;margin-bottom:-3px;"></i> فشل تصدير PDF: ' + e.message);
  } finally {
    hideProgress();
    isExporting = false;
  }
}

// ── EXPORT JPG ────────────────────────────────────────────────
async function exportJPG() {
  if (isExporting) return;
  isExporting = true;
  showProgress('⏳ جاري إنشاء الصورة...');
  try {
    const canvas = await captureInvoice();
    const link = document.createElement('a');
    link.download = `فاتورة_${document.getElementById('inv-no').value || Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('<i data-feather="check-circle" style="width:16px;height:16px;margin-bottom:-3px;"></i> تم تصدير الصورة بنجاح');
  } catch (e) {
    console.error('exportJPG:', e);
    showToast('<i data-feather="x-circle" style="width:16px;height:16px;margin-bottom:-3px;"></i> فشل تصدير الصورة: ' + e.message);
  } finally {
    hideProgress();
    isExporting = false;
  }
}

// ── SHARE ─────────────────────────────────────────────────────
async function shareInvoice() {
  if (isExporting) return;
  isExporting = true;
  showProgress('⏳ جاري تجهيز الفاتورة للمشاركة...');
  try {
    const canvas = await captureInvoice();
    const no = document.getElementById('inv-no').value || Date.now();
    const cust = document.getElementById('inv-customer').value || 'عميل';

    canvas.toBlob(async (blob) => {
      let shareData;
      try {
        const file = new File([blob], `فاتورة_${no}.png`, { type: 'image/png' });
        shareData = {
          title: `فاتورة بيع - ${cust}`,
          text: 'الهادي للطاقة الشمسية\nAlhadi Soler Energy \nــــــــــــــــــــــــــــــــــــــــــــــــــــــــــ\nhttps://www.facebook.com/share/1DY8a8RVDU/\n0119160155   \n\n0912730232  \n\n0921310083',
        };
        
        if (navigator.share) {
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            shareData.files = [file];
          }
          await navigator.share(shareData);
          showToast('<i data-feather="check-circle" style="width:16px;height:16px;margin-bottom:-3px;"></i> تمت المشاركة بنجاح');
        } else {
          // Fallback: download
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `فاتورة_${no}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          showToast('<i data-feather="download" style="width:16px;height:16px;margin-bottom:-3px;"></i> تم تنزيل الفاتورة');
        }
      } catch (e) {
        console.error('Share error:', e);
        if (e.name === 'NotAllowedError' && shareData) {
          showShareModal(shareData, blob, no);
        } else if (e.name !== 'AbortError') {
          showToast('<i data-feather="x-circle" style="width:16px;height:16px;margin-bottom:-3px;"></i> فشل المشاركة: ' + e.name + ' - ' + e.message);
        }
      } finally {
        hideProgress();
        isExporting = false;
      }
    }, 'image/png');
  } catch (e) {
    console.error('shareInvoice:', e);
    showToast('<i data-feather="x-circle" style="width:16px;height:16px;margin-bottom:-3px;"></i> خطأ: ' + e.message);
    hideProgress();
    isExporting = false;
  }
}

function showShareModal(shareData, blob, no) {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.7);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;';

  const modal = document.createElement('div');
  modal.style.cssText = 'background:#fff;border-radius:12px;padding:20px;text-align:center;width:100%;max-width:320px;box-shadow:0 10px 25px rgba(0,0,0,0.2);';

  const title = document.createElement('h3');
  title.style.cssText = 'margin:0 0 15px 0;color:#1a6b1f;font-size:18px;font-family:inherit;';
  title.textContent = 'الفاتورة جاهزة للمشاركة';

  const preview = document.createElement('img');
  preview.src = URL.createObjectURL(blob);
  preview.style.cssText = 'max-width:100%;max-height:200px;object-fit:contain;margin-bottom:15px;border:1px solid #ddd;border-radius:6px;';

  const btnShare = document.createElement('button');
  btnShare.className = 'action-btn teal';
  btnShare.style.cssText = 'width:100%;justify-content:center;margin-bottom:10px;padding:12px;font-size:16px;';
  btnShare.innerHTML = '<i data-feather="share-2" style="width:18px;height:18px;margin-left:6px;margin-bottom:-4px;"></i> مشاركة عبر واتساب';
  btnShare.onclick = async () => {
    try {
      await navigator.share(shareData);
      document.body.removeChild(overlay);
      showToast('<i data-feather="check-circle" style="width:16px;height:16px;margin-bottom:-3px;"></i> تمت المشاركة بنجاح');
    } catch(e) {
      if (e.name !== 'AbortError') showToast('<i data-feather="x-circle" style="width:16px;height:16px;margin-bottom:-3px;"></i> فشل المشاركة: ' + e.message);
    }
  };

  const btnDown = document.createElement('button');
  btnDown.className = 'action-btn';
  btnDown.style.cssText = 'width:100%;justify-content:center;margin-bottom:10px;background:#333;color:#fff;padding:12px;font-size:16px;';
  btnDown.innerHTML = '<i data-feather="download" style="width:18px;height:18px;margin-left:6px;margin-bottom:-4px;"></i> حفظ في الجهاز';
  btnDown.onclick = () => {
    const link = document.createElement('a');
    link.href = preview.src;
    link.download = `فاتورة_${no}.png`;
    link.click();
    document.body.removeChild(overlay);
  };

  const btnCancel = document.createElement('button');
  btnCancel.className = 'action-btn red';
  btnCancel.style.cssText = 'width:100%;justify-content:center;padding:12px;font-size:16px;';
  btnCancel.innerHTML = '<i data-feather="x" style="width:18px;height:18px;margin-left:6px;margin-bottom:-4px;"></i> إغلاق';
  btnCancel.onclick = () => document.body.removeChild(overlay);

  modal.appendChild(title);
  modal.appendChild(preview);
  modal.appendChild(btnShare);
  modal.appendChild(btnDown);
  modal.appendChild(btnCancel);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
  
  if (typeof feather !== 'undefined') feather.replace();
}

// ── EXPORT FROM SAVED LIST ────────────────────────────────────
async function exportSavedPDF(id) {
  loadInvoice(id);
  await wait(600);
  await exportPDF();
}
async function exportSavedJPG(id) {
  loadInvoice(id);
  await wait(600);
  await exportJPG();
}
async function shareSaved(id) {
  loadInvoice(id);
  await wait(600);
  await shareInvoice();
}

// ── PROGRESS UI ───────────────────────────────────────────────
function showProgress(msg) {
  const ov = document.getElementById('progress-overlay');
  const pm = document.getElementById('progress-msg');
  if (pm) pm.textContent = msg;
  if (ov) ov.classList.remove('hidden');
}
function hideProgress() {
  const ov = document.getElementById('progress-overlay');
  if (ov) ov.classList.add('hidden');
}

// ── TOAST ─────────────────────────────────────────────────────
let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.innerHTML = msg;
  feather.replace();
  t.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
}

// ── UTILS ─────────────────────────────────────────────────────
function fmtNum(n) {
  return parseFloat(n || 0).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

// addEventListener("click", () => {
//   alert();
// });