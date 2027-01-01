const SECTIONS = [
  { key: 'cashPurchase', title: 'Cash Purchase', sub: 'কোম্পানি থেকে কেনা', icon: 'ti-building-store', nameLabel: 'কোম্পানি', sign: -1, hue: 'blue' },
  { key: 'creditPurchase', title: 'Credit Purchase', sub: 'কোম্পানি থেকে বাকি কেনা', icon: 'ti-file-invoice', nameLabel: 'কোম্পানি', sign: 0, hue: 'violet' },
  { key: 'creditPayment', title: 'Credit পরিশোধ', sub: 'কোম্পানিকে আগের বাকি শোধ', icon: 'ti-receipt-refund', nameLabel: 'কোম্পানি', sign: -1, hue: 'magenta' },
  { key: 'creditSale', title: 'বাকি বিক্রি', sub: 'কাস্টমারকে বাকিতে বিক্রি', icon: 'ti-notebook', nameLabel: 'কাস্টমারের নাম', sign: 0, hue: 'orange' },
  { key: 'customerPayment', title: 'বাকি পরিশোধ', sub: 'কাস্টমারের কাছ থেকে আদায়', icon: 'ti-hand-click', nameLabel: 'কাস্টমারের নাম', sign: 1, hue: 'green' },
  { key: 'receivedFromOthers', title: 'অন্যের থেকে পেলাম', sub: '', icon: 'ti-arrow-down-circle', nameLabel: 'নাম', sign: 1, hue: 'aqua' },
  { key: 'givenToOthers', title: 'অন্যকে দিলাম', sub: '', icon: 'ti-arrow-up-circle', nameLabel: 'নাম', sign: -1, hue: 'red' },
  { key: 'expenses', title: 'দোকানের খরচ', sub: '', icon: 'ti-shopping-cart', nameLabel: 'খরচের নাম', sign: -1, hue: 'yellow' },
];

function today(){ const d=new Date(); return new Date(d - d.getTimezoneOffset()*60000).toISOString().slice(0,10); }
function esc(s){ return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function clean(s){ return String(s).trim().replace(/\s+/g,' '); }
const STORAGE_PREFIX = 'kamal-pharmacy-ledger:';
let currentDate = today();
let data = null;

function emptyData(){
  const d = { openingCash: 0, cashSale: 0 };
  SECTIONS.forEach(s => d[s.key] = []);
  return d;
}
function fmt(n){
  const r = Math.round(n);
  return (r < 0 ? '-৳' : '৳') + Math.abs(r).toLocaleString('en-US');
}
function badge(hue, icon){
  return `<div class="badge" style="background:var(--bg-tint-${hue});">
    <i class="ti ${icon}" style="font-size:16px; color:var(--text-tint-${hue});"></i>
  </div>`;
}
function safeGet(key){
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; }
  catch(e){ return null; }
}
function safeSet(key, val){
  try { localStorage.setItem(key, JSON.stringify(val)); } catch(e){ alert('সেভ হয়নি! ফোনের জায়গা পরীক্ষা করুন।'); }
}
function allKeys(){
  const out = [];
  for(let i=0;i<localStorage.length;i++){
    const k = localStorage.key(i);
    if(k && k.startsWith(STORAGE_PREFIX)) out.push(k);
  }
  return out;
}

const dateInput = document.getElementById('dateInput');
const todayBtn = document.getElementById('todayBtn');
const openingCashInput = document.getElementById('openingCash');
const sectionsEl = document.getElementById('sections');
const closingCashEl = document.getElementById('closingCash');
const closingCard = document.getElementById('closingCard');
const tabDaily = document.getElementById('tabDaily');
const tabBalance = document.getElementById('tabBalance');
const tabMonthly = document.getElementById('tabMonthly');
const dailyView = document.getElementById('dailyView');
const balanceView = document.getElementById('balanceView');
const monthlyView = document.getElementById('monthlyView');
const balanceContent = document.getElementById('balanceContent');
const historyResult = document.getElementById('historyResult');
const nameSearch = document.getElementById('nameSearch');
const monthInput = document.getElementById('monthInput');
const monthlyContent = document.getElementById('monthlyContent');

dateInput.value = currentDate;
monthInput.value = currentDate.slice(0,7);

function setTab(tab){
  const tabs = { daily: [dailyView, tabDaily], balance: [balanceView, tabBalance], monthly: [monthlyView, tabMonthly] };
  Object.entries(tabs).forEach(([key, [view, btn]]) => {
    if(key === tab){ view.style.display = 'block'; btn.classList.add('tab-active'); }
    else { view.style.display = 'none'; btn.classList.remove('tab-active'); }
  });
  if(tab === 'balance'){ historyResult.innerHTML = ''; nameSearch.value = ''; loadBalances(); }
  if(tab === 'monthly') loadMonthly();
}
tabDaily.addEventListener('click', () => setTab('daily'));
tabBalance.addEventListener('click', () => setTab('balance'));
tabMonthly.addEventListener('click', () => setTab('monthly'));

function loadData(date){
  data = safeGet(STORAGE_PREFIX + date);
  if(!data){
    data = emptyData();
    const prev = getAllLedgers().find(x => x.date < date);
    if(prev) data.openingCash = closingOf(prev.d);
  }
  SECTIONS.forEach(s => { if(!data[s.key]) data[s.key] = []; });
  if(typeof data.cashSale !== 'number') data.cashSale = 0;
  if(typeof data.openingCash !== 'number') data.openingCash = 0;
  openingCashInput.value = data.openingCash || '';
  document.getElementById('countedCash').value = typeof data.countedCash === 'number' ? data.countedCash : '';
  renderAll();
}
function save(){ safeSet(STORAGE_PREFIX + currentDate, data); }
function sumList(list){ return list.reduce((a,e) => a + e.amount, 0); }
function computeClosing(){ return closingOf(data); }
function closingOf(data){
  let cash = data.openingCash || 0;
  cash += data.cashSale || 0;
  SECTIONS.forEach(s => { if(s.sign !== 0) cash += s.sign * sumList(data[s.key] || []); });
  return cash;
}
function renderAll(){
  sectionsEl.innerHTML = '';
  const saleBlock = document.createElement('div');
  saleBlock.className = 'card';
  saleBlock.style.background = 'var(--bg-tint-green)';
  saleBlock.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
      ${badge('green', 'ti-cash-banknote')}
      <p style="font-size:14px; font-weight:500; margin:0; color:var(--text-tint-green);">নগদ বিক্রি</p>
    </div>
    <input type="number" id="cashSaleInput" placeholder="৳০" value="${data.cashSale || ''}" />`;
  sectionsEl.appendChild(saleBlock);
  document.getElementById('cashSaleInput').addEventListener('input', (e) => {
    data.cashSale = parseFloat(e.target.value) || 0;
    save(); updateClosing();
  });
  SECTIONS.forEach(s => renderSection(s));
  updateClosing();
}
function updateClosing(){
  const val = computeClosing();
  closingCashEl.textContent = fmt(val);
  closingCard.style.background = val >= 0 ? 'var(--bg-success)' : 'var(--bg-danger)';
  const color = val >= 0 ? 'var(--text-success)' : 'var(--text-danger)';
  closingCashEl.style.color = color;
  closingCard.querySelector('span').style.color = color;
  updateCount();
}

const countedInput = document.getElementById('countedCash');
function updateCount(){
  const out = document.getElementById('countResult');
  if(typeof data.countedCash !== 'number'){ out.textContent = ''; return; }
  const diff = Math.round(data.countedCash - computeClosing());
  out.textContent = diff === 0 ? '✅ হিসাব মিলে গেছে' : diff < 0 ? '❌ ' + fmt(-diff) + ' কম আছে' : '⚠️ ' + fmt(diff) + ' বেশি আছে';
  out.style.color = diff === 0 ? 'var(--text-success)' : 'var(--text-danger)';
}
countedInput.addEventListener('input', () => {
  const v = countedInput.value;
  if(v === '') delete data.countedCash; else data.countedCash = Number(v);
  save(); updateCount();
});
function knownNames(key){
  const groups = [['cashPurchase','creditPurchase','creditPayment'],['creditSale','customerPayment']];
  const keys = groups.find(g => g.includes(key)) || [key];
  const set = new Set();
  getAllLedgers().forEach(({d}) => keys.forEach(k => (d[k] || []).forEach(e => set.add(e.name))));
  return [...set];
}
const openSections = new Set();
function renderSection(s){
  const wrap = document.createElement('div');
  wrap.className = 'card section' + (openSections.has(s.key) ? ' open' : '');
  wrap.style.borderLeft = `3px solid var(--text-tint-${s.hue})`;
  const total = sumList(data[s.key]);
  wrap.innerHTML = `
    <div class="head" role="button" tabindex="0">
      <div style="display:flex; align-items:center; gap:10px; min-width:0;">
        ${badge(s.hue, s.icon)}
        <div style="min-width:0;">
          <p style="font-size:14px; font-weight:500; margin:0;">${s.title}</p>
          ${s.sub ? `<p style="font-size:11px; color:var(--text-secondary); margin:1px 0 0;">${s.sub}</p>` : ''}
        </div>
      </div>
      <span class="pill" style="color:var(--text-tint-${s.hue}); background:var(--bg-tint-${s.hue});">${fmt(total)}</span>
    </div>
    <div class="body">
    <div class="listArea"></div>
    <div class="addRow">
      <input type="text" class="nameIn" list="names-${s.key}" placeholder="${s.nameLabel}" style="flex:1.4;" />
      <input type="number" inputmode="decimal" class="amtIn" placeholder="টাকা" style="flex:1;" />
      <button class="addRowBtn" style="flex-shrink:0; padding:0 12px;" aria-label="যোগ করো">যোগ করুন</button>
    </div>
    <div class="err"></div></div>
    <datalist id="names-${s.key}">${knownNames(s.key).map(n => `<option value="${esc(n)}">`).join('')}</datalist>`;
  const head = wrap.querySelector('.head');
  const toggle = () => { wrap.classList.toggle('open') ? openSections.add(s.key) : openSections.delete(s.key); };
  head.addEventListener('click', toggle);
  head.addEventListener('keydown', e => { if(e.key === 'Enter') toggle(); });
  const listArea = wrap.querySelector('.listArea');
  const list = data[s.key];
  if(list.length === 0){
    listArea.innerHTML = '<p class="muted" style="margin:4px 0;">কোনো এন্ট্রি নেই</p>';
  } else {
    listArea.innerHTML = list.map((item, i) => `
      <div class="row">
        <span style="font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; margin-right:8px;">${esc(item.name)}</span>
        <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
          <span style="font-size:13px; font-weight:500;">${fmt(item.amount)}</span>
          <button class="editRowBtn" data-idx="${i}" style="padding:2px 6px; border:none; height:auto;" aria-label="ঠিক করো">✏️</button>
          <button class="delRowBtn" data-idx="${i}" style="padding:2px 6px; border:none; height:auto;" aria-label="মুছে ফেলো"><i class="ti ti-trash" style="font-size:14px; color:var(--text-secondary);"></i></button>
        </div>
      </div>`).join('');
    listArea.querySelectorAll('.editRowBtn').forEach(btn => {
      btn.addEventListener('click', () => {
        const it = data[s.key][Number(btn.dataset.idx)];
        const name = prompt('নাম', it.name); if(name === null) return;
        const amt = prompt('টাকা (ইংরেজি সংখ্যায়)', it.amount); if(amt === null) return;
        const amount = Number(amt);
        if(!clean(name) || !(amount > 0)){ alert('নাম ও সঠিক টাকার পরিমাণ দিন।'); return; }
        it.name = clean(name); it.amount = amount;
        save(); renderAll();
      });
    });
    listArea.querySelectorAll('.delRowBtn').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-idx'));
        const it = data[s.key][idx];
        if(!confirm(it.name + ' — ' + fmt(it.amount) + ' মুছে ফেলবেন?')) return;
        data[s.key].splice(idx, 1);
        save(); renderAll();
      });
    });
  }
  const nameIn = wrap.querySelector('.nameIn');
  const amtIn = wrap.querySelector('.amtIn');
  const errEl = wrap.querySelector('.err');
  wrap.querySelector('.addRowBtn').addEventListener('click', () => {
    const name = clean(nameIn.value);
    const amount = parseFloat(amtIn.value);
    if(!name || !amtIn.value || isNaN(amount) || amount <= 0){
      errEl.textContent = 'নাম ও সঠিক টাকার পরিমাণ লিখো।';
      errEl.style.display = 'block';
      return;
    }
    errEl.style.display = 'none';
    data[s.key].push({ name, amount });
    save(); renderAll();
  });
  nameIn.addEventListener('input', () => { errEl.style.display = 'none'; });
  amtIn.addEventListener('input', () => { errEl.style.display = 'none'; });
  sectionsEl.appendChild(wrap);
}

openingCashInput.addEventListener('input', (e) => {
  data.openingCash = parseFloat(e.target.value) || 0;
  save(); updateClosing();
});
dateInput.addEventListener('change', () => { currentDate = dateInput.value; loadData(currentDate); });
todayBtn.addEventListener('click', () => {
  currentDate = today();
  dateInput.value = currentDate;
  loadData(currentDate);
});

function getAllLedgers(){
  const out = allKeys().map(k => ({ date: k.replace(STORAGE_PREFIX, ''), d: safeGet(k) })).filter(x => x.d);
  out.sort((a,b) => a.date < b.date ? 1 : -1);
  return out;
}

const PHONE_KEY = 'kamal-phones';
function getPhones(){ return safeGet(PHONE_KEY) || {}; }
function askPhone(name){
  const phones = getPhones();
  const input = prompt(name + ' এর WhatsApp নম্বর (01XXXXXXXXX)', phones[name] ? phones[name].slice(2) : '');
  if(input === null) return null;
  let n = input.replace(/[০-৯]/g, c => '০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/\D/g, '');
  if(n.startsWith('01')) n = '88' + n;
  if(!/^8801\d{9}$/.test(n)){ alert('১১ সংখ্যার সঠিক মোবাইল নম্বর দিন।'); return null; }
  phones[name] = n; safeSet(PHONE_KEY, phones);
  return n;
}

function loadBalances(){
  const all = getAllLedgers();
  const companyBalance = {};
  const customerBalance = {};
  all.forEach(({d}) => {
    (d.creditPurchase || []).forEach(e => { companyBalance[e.name] = (companyBalance[e.name]||0) + e.amount; });
    (d.creditPayment || []).forEach(e => { companyBalance[e.name] = (companyBalance[e.name]||0) - e.amount; });
    (d.creditSale || []).forEach(e => { customerBalance[e.name] = (customerBalance[e.name]||0) + e.amount; });
    (d.customerPayment || []).forEach(e => { customerBalance[e.name] = (customerBalance[e.name]||0) - e.amount; });
  });

  function renderGroup(title, hue, icon, obj, note){
    const rows = Object.entries(obj).filter(([n,a]) => Math.abs(a) > 0.5).sort((a,b) => b[1]-a[1]);
    const total = rows.reduce((a,[,amt]) => a+amt, 0);
    let html = `<div class="card" style="border-left:3px solid var(--text-tint-${hue});">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
        <div style="display:flex; align-items:center; gap:10px;">${badge(hue, icon)}<p style="font-size:14px; font-weight:500; margin:0;">${title}</p></div>
        <span class="pill" style="color:var(--text-tint-${hue}); background:var(--bg-tint-${hue});">${fmt(total)}</span>
      </div>`;
    if(rows.length === 0){ html += `<p class="muted" style="margin:4px 0;">কোনো বাকি নেই</p>`; }
    else {
      html += rows.map(([name, amt]) => `
        <div class="row balRow" data-name="${esc(name)}" style="cursor:pointer;">
          <span style="font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; margin-right:8px;">${esc(name)}</span>
          <span style="font-size:13px; font-weight:500; margin-left:auto;">${fmt(amt)}</span>
          ${hue === 'orange' && amt > 0 ? `<button class="waBtn" data-name="${esc(name)}" data-amt="${amt}">WhatsApp</button><button class="phoneBtn" data-name="${esc(name)}" aria-label="নম্বর বদলান">📞</button>` : ''}
        </div>`).join('');
    }
    html += `<p class="muted" style="margin:8px 0 0;">${note}</p></div>`;
    return html;
  }
  balanceContent.innerHTML =
    renderGroup('কোম্পানিকে বাকি', 'violet', 'ti-building-store', companyBalance, 'দোকান থেকে যে কোম্পানিকে যা টাকা দিতে হবে') +
    renderGroup('কাস্টমারের কাছে পাওনা', 'orange', 'ti-users', customerBalance, 'যেসব কাস্টমারের কাছ থেকে দোকানের টাকা পাওয়ার কথা');

  balanceContent.querySelectorAll('.waBtn').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const name = b.dataset.name;
    const phone = getPhones()[name] || askPhone(name);
    if(!phone) return;
    const msg = `আসসালামু আলাইকুম ${name}, কামাল ফার্মেসীতে আপনার বাকি ${fmt(Number(b.dataset.amt))}। সুবিধামতো পরিশোধ করলে উপকৃত হব। ধন্যবাদ।`;
    window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(msg), '_blank');
  }));
  balanceContent.querySelectorAll('.phoneBtn').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); askPhone(b.dataset.name); }));
  balanceContent.querySelectorAll('.balRow').forEach(row => {
    row.addEventListener('click', () => showHistory(row.getAttribute('data-name'), all));
  });
}

function showHistory(name, allLedgers){
  const all = allLedgers || getAllLedgers();
  const rows = [];
  all.forEach(({date, d}) => {
    SECTIONS.forEach(s => {
      (d[s.key] || []).forEach(e => {
        if(e.name === name) rows.push({ date, type: s.title, amount: e.amount, hue: s.hue });
      });
    });
  });
  if(rows.length === 0){
    historyResult.innerHTML = `<p class="muted" style="padding:0.5rem 0;">"${esc(name)}" নামে কোনো লেনদেন পাওয়া যায়নি।</p>`;
    return;
  }
  historyResult.innerHTML = `<div class="card" style="border:0.5px solid var(--fill-accent);">
    <p style="font-size:14px; font-weight:500; margin:0 0 8px;"><i class="ti ti-history" style="margin-right:6px; color:var(--text-accent);"></i>${esc(name)} — হিস্ট্রি</p>
    ${rows.map(r => `
      <div class="row">
        <div>
          <p style="font-size:13px; margin:0; color:var(--text-tint-${r.hue});">${r.type}</p>
          <p class="muted" style="margin:2px 0 0;">${r.date}</p>
        </div>
        <span style="font-size:13px; font-weight:500;">${fmt(r.amount)}</span>
      </div>`).join('')}
  </div>`;
}

nameSearch.addEventListener('input', () => {
  const q = clean(nameSearch.value).normalize('NFC').toLowerCase();
  if(!q){ historyResult.innerHTML = ''; return; }
  const names = new Set();
  getAllLedgers().forEach(({d}) => SECTIONS.forEach(s => (d[s.key] || []).forEach(e => names.add(e.name))));
  const found = [...names].filter(n => n.normalize('NFC').toLowerCase().includes(q));
  if(found.length === 1){ showHistory(found[0]); return; }
  historyResult.innerHTML = found.length
    ? '<div class="chips">' + found.map(n => `<button data-name="${esc(n)}">${esc(n)}</button>`).join('') + '</div>'
    : '<p class="muted">এই নামে কিছু পাওয়া যায়নি।</p>';
  historyResult.querySelectorAll('button').forEach(b => b.addEventListener('click', () => showHistory(b.dataset.name)));
});

function loadMonthly(){
  const month = monthInput.value;
  const all = getAllLedgers();
  const inMonth = all.filter(({date}) => date.startsWith(month));
  if(inMonth.length === 0){
    monthlyContent.innerHTML = '<p class="muted" style="text-align:center; padding:1rem 0;">এই মাসে কোনো হিসাব লেখা হয়নি।</p>';
    return;
  }
  const totals = {};
  SECTIONS.forEach(s => totals[s.key] = 0);
  let cashSale = 0;
  inMonth.forEach(({d}) => {
    cashSale += d.cashSale || 0;
    SECTIONS.forEach(s => { totals[s.key] += sumList(d[s.key] || []); });
  });
  const income = cashSale + totals.customerPayment + totals.receivedFromOthers;
  const outflow = totals.cashPurchase + totals.creditPayment + totals.givenToOthers + totals.expenses;
  const net = income - outflow;
  const sortedDays = [...inMonth].sort((a,b) => a.date < b.date ? -1 : 1);
  const openingFirst = sortedDays[0].d.openingCash || 0;

  function metric(label, val, hue){
    return `<div class="metric" style="background:var(--bg-tint-${hue});">
      <p style="color:var(--text-tint-${hue});">${label}</p>
      <p style="color:var(--text-tint-${hue});">${fmt(val)}</p>
    </div>`;
  }

  monthlyContent.innerHTML = `
    <p class="muted" style="margin:0 0 0.75rem;">${inMonth.length} দিনের হিসাব পাওয়া গেছে</p>
    <div class="grid2" style="margin-bottom:1rem;">
      ${metric('শুরুর ক্যাশ', openingFirst, 'aqua')}
      ${metric('নগদ বিক্রি', cashSale, 'green')}
      ${metric('Cash Purchase', totals.cashPurchase, 'blue')}
      ${metric('Credit Purchase', totals.creditPurchase, 'violet')}
      ${metric('Credit পরিশোধ', totals.creditPayment, 'magenta')}
      ${metric('বাকি বিক্রি', totals.creditSale, 'orange')}
      ${metric('বাকি পরিশোধ পেলাম', totals.customerPayment, 'green')}
      ${metric('অন্যের থেকে পেলাম', totals.receivedFromOthers, 'aqua')}
      ${metric('অন্যকে দিলাম', totals.givenToOthers, 'red')}
      ${metric('দোকানের খরচ', totals.expenses, 'yellow')}
    </div>
    <div class="card" style="background:${net >= 0 ? 'var(--bg-success)' : 'var(--bg-danger)'}; display:flex; align-items:center; justify-content:space-between;">
      <span style="font-size:15px; font-weight:500; color:${net >= 0 ? 'var(--text-success)' : 'var(--text-danger)'};">মাসের নিট ক্যাশ পরিবর্তন</span>
      <span style="font-size:18px; font-weight:500; color:${net >= 0 ? 'var(--text-success)' : 'var(--text-danger)'};">${fmt(net)}</span>
    </div>
  `;
}
monthInput.addEventListener('change', loadMonthly);

loadData(currentDate);

document.getElementById('backupBtn').addEventListener('click', () => {
  const all = {};
  allKeys().forEach(k => all[k] = safeGet(k));
  all[PHONE_KEY] = getPhones();
  safeSet('kamal-last-backup', Date.now());
  document.getElementById('backupAlert').style.display = 'none';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(all)], {type:'application/json'}));
  a.download = 'kamal-backup-' + today() + '.json';
  a.click();
});
document.getElementById('restoreInput').addEventListener('change', async e => {
  const file = e.target.files[0]; if(!file) return;
  try {
    const all = JSON.parse(await file.text());
    const entries = Object.entries(all).filter(([k,d]) => k.startsWith(STORAGE_PREFIX) && d && typeof d === 'object');
    if(!entries.length) throw new Error('empty');
    if(confirm(entries.length + ' দিনের হিসাব ফিরিয়ে আনবেন? একই তারিখের বর্তমান হিসাব বদলে যাবে।')){
      entries.forEach(([k,d]) => {
        d.openingCash = Number(d.openingCash) || 0; d.cashSale = Number(d.cashSale) || 0;
        SECTIONS.forEach(s => d[s.key] = (Array.isArray(d[s.key]) ? d[s.key] : []).map(x => ({name:String(x.name), amount:Number(x.amount) || 0})));
        safeSet(k, d);
      });
      if(all[PHONE_KEY]) safeSet(PHONE_KEY, Object.assign(getPhones(), all[PHONE_KEY]));
      loadData(currentDate); alert('ফিরিয়ে আনা হয়েছে।');
    }
  } catch(err){ alert('এই ফাইলটি সঠিক ব্যাকআপ নয়।'); }
  e.target.value = '';
});
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

(function backupReminder(){
  let since = safeGet('kamal-last-backup');
  if(!since){ since = Date.now(); safeSet('kamal-last-backup', since); }
  if(allKeys().length && Date.now() - since > 7*24*60*60*1000) document.getElementById('backupAlert').style.display = 'block';
})();
document.getElementById('alertBackupBtn').addEventListener('click', () => document.getElementById('backupBtn').click());
