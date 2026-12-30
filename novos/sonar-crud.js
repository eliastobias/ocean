// Configuração da estrutura exata da tabela `sonar` (oceandb)
const API_URL = 'api.php';

const SONAR_COLUMNS = [
  { name: 'COL 1', max: 7 },
  { name: 'COL 2', max: 24 },
  { name: 'COL 3', max: 17 },
  { name: 'COL 4', max: 11 },
  { name: 'COL 5', max: 14 },
  { name: 'COL 6', max: 20 },
  { name: 'COL 7', max: 16 },
  { name: 'COL 8', max: 13 },
  { name: 'COL 9', max: 19 },
  { name: 'COL 10', max: 22 },
  { name: 'COL 11', max: 13 },
  { name: 'COL 12', max: 17 }
];

// Estado global da aplicação
let allRecords = [];
let filteredRecords = [];
let currentPage = 1;
let rowsPerPage = 10;
let sortCol = null;
let sortAsc = true;

// Referências do DOM
const dynamicFields = document.getElementById('dynamicFields');
const sonarForm = document.getElementById('sonarForm');
const recordIdInput = document.getElementById('recordId');
const formTitle = document.getElementById('formTitle');
const saveBtn = document.getElementById('saveBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const statusMessage = document.getElementById('statusMessage');
const searchInput = document.getElementById('searchInput');
const rowsPerPageSelect = document.getElementById('rowsPerPage');
const refreshBtn = document.getElementById('refreshBtn');

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
  buildFormFields();
  fetchRecords();
});

// Gera os 12 campos respeitando o tamanho VARCHAR do MySQL
function buildFormFields() {
  dynamicFields.innerHTML = '';
  SONAR_COLUMNS.forEach((col, index) => {
    const group = document.createElement('div');
    group.className = 'control-group';

    const inputId = `field_${index + 1}`;
    const label = document.createElement('label');
    label.setAttribute('for', inputId);
    label.innerHTML = `${col.name} <span>(máx. ${col.max})</span>`;

    const input = document.createElement('input');
    input.type = 'text';
    input.id = inputId;
    input.name = col.name;
    input.maxLength = col.max;
    input.placeholder = `Digite ${col.name}...`;

    group.appendChild(label);
    group.appendChild(input);
    dynamicFields.appendChild(group);
  });
}

function setStatus(text, type = 'normal') {
  statusMessage.textContent = text;
  statusMessage.className = 'status-text';
  if (type === 'error') statusMessage.classList.add('status-error');
  if (type === 'success') statusMessage.classList.add('status-success');
}

// ==========================================
// OPERAÇÕES CRUD (FETCH API)
// ==========================================

// READ - Buscar todos os registros
async function fetchRecords() {
  setStatus('Carregando registros...');
  try {
    const response = await fetch(`${API_URL}?action=list`);
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Erro ao buscar dados.');
    }

    allRecords = result.data || [];
    applyFilter();
    setStatus(`${allRecords.length} registro(s) carregado(s).`);
  } catch (err) {
    console.error(err);
    setStatus(`Falha na conexão: ${err.message}`, 'error');
  }
}

// CREATE & UPDATE - Salvar formulário
sonarForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = recordIdInput.value.trim();
  const payload = {};

  SONAR_COLUMNS.forEach((col, index) => {
    const val = document.getElementById(`field_${index + 1}`).value.trim();
    payload[col.name] = val === '' ? null : val;
  });

  const action = id ? 'update' : 'create';
  if (id) payload.id = id;

  saveBtn.disabled = true;
  setStatus(id ? 'Atualizando registro...' : 'Salvando novo registro...');

  try {
    const response = await fetch(`${API_URL}?action=${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Erro ao salvar registro.');
    }

    resetForm();
    await fetchRecords();
    setStatus(id ? 'Registro atualizado com sucesso!' : 'Registro criado com sucesso!', 'success');
  } catch (err) {
    console.error(err);
    setStatus(`Erro: ${err.message}`, 'error');
  } finally {
    saveBtn.disabled = false;
  }
});

// Prepara o formulário para edição
function startEdit(record) {
  recordIdInput.value = record.id;
  formTitle.textContent = `Editando Registro #${record.id}`;
  saveBtn.textContent = 'Atualizar Registro';
  cancelEditBtn.style.display = 'inline-block';

  SONAR_COLUMNS.forEach((col, index) => {
    const input = document.getElementById(`field_${index + 1}`);
    input.value = record[col.name] ?? '';
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
  setStatus(`Editando registro #${record.id}.`);
}

function resetForm() {
  sonarForm.reset();
  recordIdInput.value = '';
  formTitle.textContent = 'Novo Registro';
  saveBtn.textContent = 'Salvar Registro';
  cancelEditBtn.style.display = 'none';
}

cancelEditBtn.addEventListener('click', () => {
  resetForm();
  setStatus('Edição cancelada.');
});

// DELETE - Excluir registro
async function deleteRecord(id) {
  if (!confirm(`Tem certeza que deseja excluir o registro #${id}?`)) return;

  setStatus(`Excluindo registro #${id}...`);
  try {
    const response = await fetch(`${API_URL}?action=delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Erro ao excluir registro.');
    }

    if (recordIdInput.value === String(id)) {
      resetForm();
    }

    await fetchRecords();
    setStatus(`Registro #${id} excluído com sucesso!`, 'success');
  } catch (err) {
    console.error(err);
    setStatus(`Erro ao excluir: ${err.message}`, 'error');
  }
}

// ==========================================
// BUSCA, ORDENAÇÃO E PAGINAÇÃO
// ==========================================
searchInput.addEventListener('input', () => {
  currentPage = 1;
  applyFilter();
});

rowsPerPageSelect.addEventListener('change', () => {
  rowsPerPage = parseInt(rowsPerPageSelect.value, 10);
  currentPage = 1;
  renderTable();
});

refreshBtn.addEventListener('click', fetchRecords);

function applyFilter() {
  const term = searchInput.value.toLowerCase().trim();
  if (!term) {
    filteredRecords = [...allRecords];
  } else {
    filteredRecords = allRecords.filter(row =>
      Object.values(row).some(val => String(val ?? '').toLowerCase().includes(term))
    );
  }
  renderTable();
}

function sortByColumn(colName) {
  if (sortCol === colName) {
    sortAsc = !sortAsc;
  } else {
    sortCol = colName;
    sortAsc = true;
  }

  filteredRecords.sort((a, b) => {
    const valA = a[colName] ?? '';
    const valB = b[colName] ?? '';

    if (colName === 'id') {
      return sortAsc ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
    }

    return sortAsc
      ? String(valA).localeCompare(String(valB), 'pt-BR', { numeric: true })
      : String(valB).localeCompare(String(valA), 'pt-BR', { numeric: true });
  });

  renderTable();
}

function renderTable() {
  const thead = document.getElementById('tableHead');
  const tbody = document.getElementById('tableBody');
  thead.innerHTML = '';
  tbody.innerHTML = '';

  // Cabeçalho
  const trHead = document.createElement('tr');
  const displayCols = ['id', ...SONAR_COLUMNS.map(c => c.name)];

  displayCols.forEach(colName => {
    const th = document.createElement('th');
    const arrow = sortCol === colName ? (sortAsc ? ' ▲' : ' ▼') : '';
    th.textContent = (colName === 'id' ? 'ID' : colName) + arrow;
    th.addEventListener('click', () => sortByColumn(colName));
    trHead.appendChild(th);
  });

  const thActions = document.createElement('th');
  thActions.textContent = 'Ações';
  thActions.className = 'no-sort';
  trHead.appendChild(thActions);
  thead.appendChild(trHead);

  // Paginação
  const totalItems = filteredRecords.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / rowsPerPage));
  if (currentPage > totalPages) currentPage = totalPages;

  const startIdx = (currentPage - 1) * rowsPerPage;
  const endIdx = Math.min(startIdx + rowsPerPage, totalItems);
  const pageRows = filteredRecords.slice(startIdx, endIdx);

  if (pageRows.length === 0) {
    const trEmpty = document.createElement('tr');
    const tdEmpty = document.createElement('td');
    tdEmpty.colSpan = displayCols.length + 1;
    tdEmpty.style.textAlign = 'center';
    tdEmpty.style.color = '#64748b';
    tdEmpty.textContent = 'Nenhum registro encontrado.';
    trEmpty.appendChild(tdEmpty);
    tbody.appendChild(trEmpty);
  } else {
    pageRows.forEach(row => {
      const tr = document.createElement('tr');

      displayCols.forEach(colName => {
        const td = document.createElement('td');
        td.textContent = row[colName] ?? '';
        tr.appendChild(td);
      });

      // Botões Editar e Excluir
      const tdActions = document.createElement('td');
      tdActions.className = 'actions-cell';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn-edit';
      editBtn.textContent = 'Editar';
      editBtn.addEventListener('click', () => startEdit(row));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-danger';
      delBtn.textContent = 'Excluir';
      delBtn.addEventListener('click', () => deleteRecord(row.id));

      tdActions.appendChild(editBtn);
      tdActions.appendChild(delBtn);
      tr.appendChild(tdActions);

      tbody.appendChild(tr);
    });
  }

  // Sumário e botões centralizados
  const summaryEl = document.getElementById('paginationSummary');
  summaryEl.textContent = totalItems === 0
    ? 'Mostrando 0 resultados'
Use o código com cuidado.
: Mostrando ${startIdx + 1} a ${endIdx} de ${totalItems} resultados;
renderPaginationButtons(totalPages);
}
function renderPaginationButtons(totalPages) {
const container = document.getElementById('paginationPages');
container.innerHTML = '';
const createBtn = (label, page, disabled = false, active = false) => {
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'page-btn' + (active ? ' active' : '');
btn.textContent = label;
btn.disabled = disabled;
btn.addEventListener('click', () => {
currentPage = page;
renderTable();
});
return btn;
};
container.appendChild(createBtn('Anterior', currentPage - 1, currentPage === 1));
const maxButtons = 5;
let startPage = Math.max(1, currentPage - Math.floor(maxButtons / 2));
let endPage = Math.min(totalPages, startPage + maxButtons - 1);
if (endPage - startPage + 1 < maxButtons) {
startPage = Math.max(1, endPage - maxButtons + 1);
}
for (let p = startPage; p <= endPage; p++) {
container.appendChild(createBtn(String(p), p, false, p === currentPage));
}
container.appendChild(createBtn('Próximo', currentPage + 1, currentPage === totalPages));
}