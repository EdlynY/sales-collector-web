const STORAGE_KEY = 'salesRecords';

const GROUP_1 = [
  { name: '舒乐', price: 1780 },
  { name: '净灵', price: 3280 },
  { name: '普乐', price: 3280 },
  { name: '肽v', price: 3580 },
  { name: '乐维', price: 3980 },
  { name: '金结霜', price: 3980 },
  { name: '青春Q', price: 4800 },
  { name: '博恩', price: 12800 },
  { name: '颅腔套', price: 1680 },
  { name: '胸腔套', price: 1680 },
  { name: '致敬20', price: 980 },
  { name: '小分子肽', price: 1680 },
  { name: '三参饮', price: 2980 },
];
const GROUP_1_DISCOUNT = 0.28;

const GROUP_2 = [
  { name: '藏医药液', price: 158 },
];
const GROUP_2_DISCOUNT = 1;

const GROUP_3 = [
  { name: '小周天', price: 39800 },
];
const GROUP_3_DISCOUNT = 0.35;

const CUSTOM_PRODUCT_NAME = '私人订制';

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
const saleDateInput = document.getElementById('saleDate');
const notesInput = document.getElementById('notes');
const receiptInput = document.getElementById('receipt');
const autoCalcLink = document.getElementById('autoCalcLink');
const group1Grid = document.getElementById('group1Grid');
const group2Grid = document.getElementById('group2Grid');
const group3Grid = document.getElementById('group3Grid');
const group1DiscountInput = document.getElementById('group1Discount');
const group2DiscountInput = document.getElementById('group2Discount');
const group3DiscountInput = document.getElementById('group3Discount');
const customProductNameInput = document.getElementById('customProductName');
const customPriceInput = document.getElementById('customPrice');
const customQtyInput = document.getElementById('customQty');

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

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function createProductItem(p) {
  const item = document.createElement('div');
  item.className = 'product-item';
  item.dataset.product = p.name;
  item.innerHTML = `
    <div class="product-info">
      <span class="product-name">${escapeHtml(p.name)}</span>
      <span class="product-price">¥${formatMoney(p.price)}</span>
    </div>
    <div class="product-fields">
      <input type="number" class="product-qty" data-name="${escapeHtml(p.name)}" data-price="${p.price}" step="1" min="0" placeholder="数量" />
    </div>
  `;
  item.querySelectorAll('input').forEach(input => {
    input.addEventListener('input', calculateReceipt);
  });
  return item;
}

function renderProductGrid() {
  group1Grid.innerHTML = '';
  group2Grid.innerHTML = '';
  group3Grid.innerHTML = '';

  GROUP_1.forEach(p => group1Grid.appendChild(createProductItem(p)));
  GROUP_2.forEach(p => group2Grid.appendChild(createProductItem(p)));
  GROUP_3.forEach(p => group3Grid.appendChild(createProductItem(p)));
}

function findProduct(name) {
  return GROUP_1.find(p => p.name === name) ||
         GROUP_2.find(p => p.name === name) ||
         GROUP_3.find(p => p.name === name);
}

function setGridMode(mode, editRecord = null) {
  [group1Grid, group2Grid, group3Grid].forEach(grid => {
    const customCard = grid.querySelector('.product-item.custom');
    if (customCard) customCard.remove();

    grid.querySelectorAll('.product-item').forEach(item => {
      const qtyInput = item.querySelector('.product-qty');
      if (mode === 'add') {
        item.classList.remove('hidden');
        qtyInput.disabled = false;
        qtyInput.value = '';
      } else if (mode === 'edit' && editRecord) {
        if (item.dataset.product === editRecord.product) {
          item.classList.remove('hidden');
          qtyInput.disabled = false;
          qtyInput.value = editRecord.quantity;
        } else {
          item.classList.add('hidden');
          qtyInput.disabled = true;
          qtyInput.value = '';
        }
      }
    });
  });

}

function calculateGroupTotal(grid) {
  let total = 0;
  grid.querySelectorAll('.product-item:not(.hidden)').forEach(item => {
    const qtyInput = item.querySelector('.product-qty');
    if (qtyInput.disabled) return;
    const qty = parseFloat(qtyInput.value);
    const price = parseFloat(qtyInput.dataset.price);
    if (!isNaN(qty) && qty > 0 && !isNaN(price)) {
      total += qty * price;
    }
  });
  return total;
}

function getGroup3ProductQtyInput() {
  return group3Grid.querySelector('.product-qty');
}

function getGroupDiscount(input) {
  const value = parseFloat(input.value);
  return !isNaN(value) && value > 0 ? value : 1;
}

function calculateReceipt() {
  if (manualReceipt) return;
  const group1Discount = getGroupDiscount(group1DiscountInput);
  const group2Discount = getGroupDiscount(group2DiscountInput);
  const group3Discount = getGroupDiscount(group3DiscountInput);

  const group1Total = calculateGroupTotal(group1Grid) * group1Discount;
  const group2Total = calculateGroupTotal(group2Grid) * group2Discount;

  const productQtyInput = getGroup3ProductQtyInput();
  const productQty = parseFloat(productQtyInput.value);
  let group3ProductTotal = 0;
  if (!isNaN(productQty) && productQty > 0) {
    group3ProductTotal = productQty * GROUP_3[0].price * group3Discount;
  }

  const customPrice = parseFloat(customPriceInput.value) || 0;
  const customQty = parseFloat(customQtyInput.value) || 0;
  const group3CustomTotal = customPrice * customQty * group3Discount;

  receiptInput.value = formatMoney(group1Total + group2Total + group3ProductTotal + group3CustomTotal);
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

function render() {
  updateSummary();
  renderTable();
}

function resetForm() {
  form.reset();
  editIdInput.value = '';
  manualReceipt = false;
  saleDateInput.value = todayStr();
  group1DiscountInput.value = GROUP_1_DISCOUNT;
  group2DiscountInput.value = GROUP_2_DISCOUNT;
  group3DiscountInput.value = GROUP_3_DISCOUNT;
  customProductNameInput.value = '';
  customPriceInput.value = '';
  customQtyInput.value = '';
  receiptInput.value = '';
  setGridMode('add');
  updateAutoCalcHint();
  formTitle.textContent = '录入销售';
  submitBtn.textContent = '保存记录';
  cancelBtn.style.display = 'none';
}

function getGroupForProduct(name) {
  if (GROUP_1.some(p => p.name === name)) return 1;
  if (GROUP_2.some(p => p.name === name)) return 2;
  return 3;
}

function startEdit(id) {
  const r = records.find(item => item.id === id);
  if (!r) return;

  editIdInput.value = r.id;
  storeInput.value = r.store;
  saleDateInput.value = r.saleDate;
  notesInput.value = r.notes || '';
  receiptInput.value = r.receipt;
  manualReceipt = true;

  group1DiscountInput.value = GROUP_1_DISCOUNT;
  group2DiscountInput.value = GROUP_2_DISCOUNT;
  group3DiscountInput.value = GROUP_3_DISCOUNT;

  const group = getGroupForProduct(r.product);
  if (group === 1) group1DiscountInput.value = r.discount;
  if (group === 2) group2DiscountInput.value = r.discount;
  if (group === 3) group3DiscountInput.value = r.discount;

  setGridMode('edit', r);
  if (r.product === CUSTOM_PRODUCT_NAME || getGroupForProduct(r.product) === 3 && !GROUP_3.some(p => p.name === r.product)) {
    customProductNameInput.value = r.product === CUSTOM_PRODUCT_NAME ? '' : r.product;
    customPriceInput.value = r.price;
    customQtyInput.value = r.quantity;
  } else {
    customProductNameInput.value = '';
    customPriceInput.value = '';
    customQtyInput.value = '';
  }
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

function readGroupEntries(grid) {
  const entries = [];
  grid.querySelectorAll('.product-item:not(.hidden)').forEach(item => {
    const qtyInput = item.querySelector('.product-qty');
    const qty = parseFloat(qtyInput.value);
    if (!isNaN(qty) && qty > 0) {
      entries.push({
        product: qtyInput.dataset.name,
        price: parseFloat(qtyInput.dataset.price),
        quantity: qty
      });
    }
  });
  return entries;
}

function readGroup3Entries() {
  const group3Discount = getGroupDiscount(group3DiscountInput);
  const entries = [];

  const productQtyInput = getGroup3ProductQtyInput();
  const productQty = parseFloat(productQtyInput.value);
  if (!isNaN(productQty) && productQty > 0) {
    entries.push({
      product: GROUP_3[0].name,
      price: GROUP_3[0].price,
      quantity: productQty,
      discount: group3Discount
    });
  }

  const customPrice = parseFloat(customPriceInput.value);
  const customQty = parseFloat(customQtyInput.value);
  if (!isNaN(customPrice) && customPrice > 0 && !isNaN(customQty) && customQty > 0) {
    entries.push({
      product: customProductNameInput.value.trim() || CUSTOM_PRODUCT_NAME,
      price: customPrice,
      quantity: customQty,
      discount: group3Discount
    });
  }

  return entries;
}

function readProductEntries() {
  const group1Discount = getGroupDiscount(group1DiscountInput);
  const group2Discount = getGroupDiscount(group2DiscountInput);

  const entries = [
    ...readGroupEntries(group1Grid).map(e => ({ ...e, discount: group1Discount })),
    ...readGroupEntries(group2Grid).map(e => ({ ...e, discount: group2Discount })),
    ...readGroup3Entries()
  ];

  return entries;
}

function calculateEntryReceipt(entry) {
  return entry.quantity * entry.price * entry.discount;
}

function distributeReceipt(entries, totalReceipt) {
  const calculated = entries.map(e => ({ ...e, calc: calculateEntryReceipt(e) }));
  const totalCalc = calculated.reduce((s, e) => s + e.calc, 0);
  if (totalCalc === 0) return calculated.map(e => ({ ...e, receipt: 0 }));

  let remaining = totalReceipt;
  return calculated.map((e, i) => {
    if (i === calculated.length - 1) {
      return { ...e, receipt: Math.round(remaining * 100) / 100 };
    }
    const receipt = Math.round(totalReceipt * (e.calc / totalCalc) * 100) / 100;
    remaining -= receipt;
    return { ...e, receipt };
  });
}

function readFormValues() {
  const store = storeInput.value.trim();
  const saleDate = saleDateInput.value;
  const notes = notesInput.value.trim();
  const receiptTotalRaw = parseFloat(receiptInput.value);

  if (!store || !saleDate) {
    alert('请填写必填项（门店名称、销售日期）');
    return null;
  }

  const entries = readProductEntries();

  if (entries.length === 0) {
    alert('请至少填写一项产品数量或私人订制价格');
    return null;
  }

  const calculatedTotal = entries.reduce((s, e) => s + calculateEntryReceipt(e), 0);
  const useManualTotal = manualReceipt && !isNaN(receiptTotalRaw);
  const totalReceipt = useManualTotal ? receiptTotalRaw : calculatedTotal;

  let finalEntries;
  if (useManualTotal) {
    finalEntries = entries.length > 1
      ? distributeReceipt(entries, totalReceipt)
      : entries.map(e => ({ ...e, receipt: totalReceipt }));
  } else {
    finalEntries = entries.map(e => ({ ...e, receipt: calculateEntryReceipt(e) }));
  }

  return { store, saleDate, notes, entries: finalEntries, totalReceipt };
}

async function handleSubmit(e) {
  e.preventDefault();
  const values = readFormValues();
  if (!values) return;

  setLoading(true);

  if (editIdInput.value) {
    const entry = values.entries[0];
    if (!entry) {
      setLoading(false);
      alert('请填写该产品的销售数量');
      return;
    }
    const row = {
      store: values.store,
      product: entry.product,
      price: entry.price,
      discount: entry.discount,
      quantity: entry.quantity,
      receipt: entry.receipt,
      sale_date: values.saleDate,
      notes: values.notes
    };

    if (useSupabase) {
      const { error } = await db.from('sales').update(row).eq('id', editIdInput.value);
      if (error) {
        setLoading(false);
        alert('更新失败：' + error.message);
        return;
      }
    } else {
      const idx = records.findIndex(r => r.id === editIdInput.value);
      if (idx !== -1) {
        records[idx] = { ...records[idx], ...row, saleDate: values.saleDate };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      }
    }
  } else {
    const rows = values.entries.map(entry => ({
      store: values.store,
      product: entry.product,
      price: entry.price,
      discount: entry.discount,
      quantity: entry.quantity,
      receipt: entry.receipt,
      sale_date: values.saleDate,
      notes: values.notes
    }));

    if (useSupabase) {
      const { error } = await db.from('sales').insert(rows);
      if (error) {
        setLoading(false);
        alert('保存失败：' + error.message);
        return;
      }
    } else {
      rows.forEach(row => {
        records.push({
          id: crypto.randomUUID(),
          ...row,
          saleDate: values.saleDate,
          createdAt: new Date().toISOString()
        });
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    }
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

  const uniqueStores = [...new Set(records.map(r => r.store).filter(Boolean))];
  const storeName = uniqueStores.length === 0
    ? '销售数据'
    : uniqueStores.map(s => String(s).replace(/[\\/:*?"<>|+]/g, '_').trim()).join('+');
  const safeStoreName = storeName || '销售数据';

  a.download = `${safeStoreName}_${todayStr()}.csv`;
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

group1DiscountInput.addEventListener('input', calculateReceipt);
group2DiscountInput.addEventListener('input', calculateReceipt);
group3DiscountInput.addEventListener('input', calculateReceipt);
customProductNameInput.addEventListener('input', calculateReceipt);
customPriceInput.addEventListener('input', calculateReceipt);
customQtyInput.addEventListener('input', calculateReceipt);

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
renderProductGrid();
resetForm();
loadRecords();
