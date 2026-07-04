const STORAGE_KEY = 'salesRecords';

let records = [];
let manualReceipt = false;
let db = null;
let useSupabase = false;

const form = document.getElementById('saleForm');
const formTitle = document.getElementById('formTitle');
const submitBtn = document.getElementById('submitBtn');
const cancelBtn = document.getElementById('cancelBtn');
const editIdInput = document.getElementById('editId');

const storeInput = document.getElementById('store');
const productInput = document.getElementById('product');
const priceInput = document.getElementById('price');
const discountInput = document.getElementById('discount');
const quantityInput = document.getElementById('quantity');
const receiptInput = document.getElementById('receipt');
const saleDateInput = document.getElementById('saleDate');
const notesInput = document.getElementById('notes');
const autoCalcLink = document.getElementById('autoCalcLink');

const searchInput = document.getElementById('search');
const recordsTableBody = document.querySelector('#recordsTable tbody');

function initBackend() {
  if (typeof SUPABASE_URL === 'string' && SUPABASE_URL.startsWith('http') &&
      typeof SUPABASE_ANON_KEY === 'string' && SUPABASE_ANON_KEY.length > 0) {
    try {
      db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      useSupabase = true;
      console.log('使用 Supabase 后端');
    } catch (err) {
      console.error('Supabase 初始化失败', err);
      useSupabase = false;
    }
  } else {
    console.log('未配置 Supabase，使用 localStorage');
    useSupabase = false;
  }
}

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatMoney(num) {
  return Number(num).toFixed(2);
}

function formatDateTime(iso) {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${min}`;
}

function calculateReceipt() {
  const price = parseFloat(priceInput.value);
  const discount = parseFloat(discountInput.value);
  const qty = parseFloat(quantityInput.value);

  if (!isNaN(price) && !isNaN(qty) && !manualReceipt) {
    const d = !isNaN(discount) && discount > 0 ? discount : 1;
    receiptInput.value = formatMoney(price * d * qty);
  }
  updateAutoCalcHint();
}

function updateAutoCalcHint() {
  autoCalcLink.style.display = manualReceipt ? 'inline' : 'none';
}

function getFilteredRecords() {
  const keyword = searchInput.value.trim().toLowerCase();
  return records.filter(r =>
    r.store.toLowerCase().includes(keyword) ||
    r.product.toLowerCase().includes(keyword)
  );
}

function updateSummary() {
  const filtered = getFilteredRecords();
  const totalReceipt = filtered.reduce((sum, r) => sum + Number(r.receipt), 0);
  const totalQty = filtered.reduce((sum, r) => sum + Number(r.quantity), 0);

  document.getElementById('totalReceipt').textContent = formatMoney(totalReceipt);
  document.getElementById('totalQty').textContent = totalQty;
  document.getElementById('recordCount').textContent = filtered.length;
}

function renderTable() {
  const filtered = getFilteredRecords();
  recordsTableBody.innerHTML = '';

  if (filtered.length === 0) {
    recordsTableBody.innerHTML = '<tr class="empty-row"><td colspan="10">暂无记录</td></tr>';
    return;
  }

  filtered.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${escapeHtml(r.store)}</td>
      <td>${escapeHtml(r.product)}</td>
      <td>${formatMoney(r.price)}</td>
      <td>${formatMoney(r.discount)}</td>
      <td>${r.quantity}</td>
      <td>${formatMoney(r.receipt)}</td>
      <td>${r.saleDate}</td>
      <td>${escapeHtml(r.notes || '')}</td>
      <td>${formatDateTime(r.createdAt)}</td>
      <td>
        <div class="action-btns">
          <button class="btn btn-secondary">编辑</button>
          <button class="btn btn-danger">删除</button>
        </div>
      </td>
    `;
    const [editBtn, deleteBtn] = tr.querySelectorAll('button');
    editBtn.addEventListener('click', () => startEdit(r.id));
    deleteBtn.addEventListener('click', () => deleteRecord(r.id));
    recordsTableBody.appendChild(tr);
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function render() {
  updateSummary();
  renderTable();
}

function resetForm() {
  form.reset();
  editIdInput.value = '';
  manualReceipt = false;
  saleDateInput.value = todayStr();
  updateAutoCalcHint();
  formTitle.textContent = '录入销售';
  submitBtn.textContent = '保存记录';
  cancelBtn.style.display = 'none';
}

function startEdit(id) {
  const r = records.find(item => item.id === id);
  if (!r) return;

  editIdInput.value = r.id;
  storeInput.value = r.store;
  productInput.value = r.product;
  priceInput.value = r.price;
  discountInput.value = r.discount;
  quantityInput.value = r.quantity;
  receiptInput.value = r.receipt;
  saleDateInput.value = r.saleDate;
  notesInput.value = r.notes || '';
  manualReceipt = true;
  updateAutoCalcHint();

  formTitle.textContent = '编辑销售';
  submitBtn.textContent = '更新记录';
  cancelBtn.style.display = 'inline-flex';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function deleteRecord(id) {
  if (!confirm('确定要删除这条记录吗？')) return;

  if (useSupabase) {
    setLoading(true);
    const { error } = await db.from('sales').delete().eq('id', id);
    setLoading(false);
    if (error) {
      alert('删除失败：' + error.message);
      return;
    }
  } else {
    records = records.filter(r => r.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  }
  await loadRecords();
}

function readFormValues() {
  const store = storeInput.value.trim();
  const product = productInput.value.trim();
  const price = parseFloat(priceInput.value);
  const discountRaw = parseFloat(discountInput.value);
  const discount = !isNaN(discountRaw) && discountRaw > 0 ? discountRaw : 1;
  const quantity = parseFloat(quantityInput.value);
  const receiptRaw = parseFloat(receiptInput.value);
  const receipt = !isNaN(receiptRaw) ? receiptRaw : Math.round(price * discount * quantity * 100) / 100;
  const saleDate = saleDateInput.value;
  const notes = notesInput.value.trim();

  if (!store || !product || isNaN(price) || isNaN(quantity) || !saleDate) {
    alert('请填写必填项');
    return null;
  }

  return { store, product, price, discount, quantity, receipt, saleDate, notes };
}

async function handleSubmit(e) {
  e.preventDefault();
  const values = readFormValues();
  if (!values) return;

  setLoading(true);

  if (useSupabase) {
    const row = {
      store: values.store,
      product: values.product,
      price: values.price,
      discount: values.discount,
      quantity: values.quantity,
      receipt: values.receipt,
      sale_date: values.saleDate,
      notes: values.notes
    };

    if (editIdInput.value) {
      const { error } = await db.from('sales').update(row).eq('id', editIdInput.value);
      if (error) {
        setLoading(false);
        alert('更新失败：' + error.message);
        return;
      }
    } else {
      const { error } = await db.from('sales').insert([row]);
      if (error) {
        setLoading(false);
        alert('保存失败：' + error.message);
        return;
      }
    }
  } else {
    const id = editIdInput.value || crypto.randomUUID();
    if (editIdInput.value) {
      const idx = records.findIndex(r => r.id === id);
      if (idx !== -1) {
        records[idx] = { ...records[idx], id, ...values };
      }
    } else {
      records.push({ id, ...values, createdAt: new Date().toISOString() });
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  }

  setLoading(false);
  resetForm();
  await loadRecords();
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  submitBtn.textContent = isLoading ? '处理中...' : (editIdInput.value ? '更新记录' : '保存记录');
}

async function loadRecords() {
  if (useSupabase) {
    const { data, error } = await db
      .from('sales')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      alert('加载数据失败：' + error.message);
      records = [];
    } else {
      records = (data || []).map(r => ({
        id: r.id,
        store: r.store,
        product: r.product,
        price: r.price,
        discount: r.discount,
        quantity: r.quantity,
        receipt: r.receipt,
        saleDate: r.sale_date,
        notes: r.notes,
        createdAt: r.created_at
      }));
    }
  } else {
    const stored = localStorage.getItem(STORAGE_KEY);
    records = stored ? JSON.parse(stored) : [];
    records.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  render();
}

function exportCSV() {
  if (records.length === 0) {
    alert('没有数据可导出');
    return;
  }

  const headers = ['门店名称', '产品名称', '产品标价', '产品折扣', '销售数量', '实际收款', '销售日期', '备注', '记录时间'];
  const rows = records.map(r => [
    r.store,
    r.product,
    formatMoney(r.price),
    formatMoney(r.discount),
    r.quantity,
    formatMoney(r.receipt),
    r.saleDate,
    r.notes || '',
    formatDateTime(r.createdAt)
  ]);

  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `销售数据_${todayStr()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function clearAll() {
  if (!confirm('确定要清空所有数据吗？此操作不可恢复。')) return;

  if (useSupabase) {
    alert('已连接 Supabase，不支持一键清空。如需删除全部数据，请在 Supabase 控制台操作。');
    return;
  }

  records = [];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  render();
}

[priceInput, discountInput, quantityInput].forEach(input => {
  input.addEventListener('input', calculateReceipt);
});

receiptInput.addEventListener('input', () => {
  manualReceipt = receiptInput.value !== '';
  updateAutoCalcHint();
});

autoCalcLink.addEventListener('click', (e) => {
  e.preventDefault();
  manualReceipt = false;
  calculateReceipt();
});

form.addEventListener('submit', handleSubmit);
cancelBtn.addEventListener('click', resetForm);
searchInput.addEventListener('input', render);
document.getElementById('exportBtn').addEventListener('click', exportCSV);
document.getElementById('clearBtn').addEventListener('click', clearAll);

initBackend();
loadRecords();
