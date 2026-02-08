/**
 * Employee management: onboarding to retirement lifecycle.
 */

var Employees = (function () {
  var STORAGE_KEY = 'hr_employees';
  var idCounterKey = 'hr_employee_id';

  function nextId() {
    var n = parseInt(localStorage.getItem(idCounterKey) || '0', 10) + 1;
    localStorage.setItem(idCounterKey, String(n));
    return 'E' + n;
  }

  function getList() {
    if (window.HR_API && window.HR_API.useApi) return window.HR_API.employeesCache.slice();
    var raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  }

  function saveList(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  function add(employee) {
    var list = getList();
    var emp = {
      id: employee.id || nextId(),
      name: employee.name.trim(),
      joinDate: employee.joinDate,
      status: employee.status || 'onboarding'
    };
    list.push(emp);
    saveList(list);
    return emp;
  }

  function update(id, data) {
    var list = getList();
    var idx = list.findIndex(function (e) { return e.id === id; });
    if (idx === -1) return null;
    list[idx] = Object.assign({}, list[idx], {
      name: data.name !== undefined ? data.name.trim() : list[idx].name,
      joinDate: data.joinDate !== undefined ? data.joinDate : list[idx].joinDate,
      status: data.status !== undefined ? data.status : list[idx].status
    });
    saveList(list);
    return list[idx];
  }

  function getById(id) {
    return getList().find(function (e) { return e.id === id; });
  }

  function filterByStatus(list, status) {
    if (!status) return list;
    return list.filter(function (e) { return e.status === status; });
  }

  return {
    getList: getList,
    add: add,
    update: update,
    getById: getById,
    filterByStatus: filterByStatus
  };
})();

(function () {
  var tbody = document.getElementById('employee-tbody');
  var filterSelect = document.getElementById('filter-status');
  var modal = document.getElementById('employee-form-modal');
  var form = document.getElementById('employee-form');
  var formTitle = document.getElementById('employee-form-title');
  var empIdInput = document.getElementById('employee-id');
  var empNameInput = document.getElementById('emp-name');
  var empJoinInput = document.getElementById('emp-join-date');
  var empStatusSelect = document.getElementById('emp-status');

  function renderTable() {
    var list = Employees.getList();
    var status = filterSelect.value;
    list = Employees.filterByStatus(list, status);
    tbody.innerHTML = '';
    list.forEach(function (emp) {
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + escapeHtml(emp.id) + '</td>' +
        '<td>' + escapeHtml(emp.name) + '</td>' +
        '<td>' + escapeHtml(emp.joinDate) + '</td>' +
        '<td><span class="badge badge-' + emp.status + '">' + escapeHtml(emp.status) + '</span></td>' +
        '<td><button type="button" class="btn btn-sm btn-secondary edit-emp" data-id="' + escapeHtml(emp.id) + '">Edit</button></td>';
      tbody.appendChild(tr);
    });
    tbody.querySelectorAll('.edit-emp').forEach(function (btn) {
      btn.addEventListener('click', function () { openEdit(btn.getAttribute('data-id')); });
    });
  }

  function escapeHtml(s) {
    var div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function openAdd() {
    empIdInput.value = '';
    empNameInput.value = '';
    empJoinInput.value = '';
    empStatusSelect.value = 'onboarding';
    formTitle.textContent = 'Add employee';
    modal.classList.remove('hidden');
  }

  function openEdit(id) {
    var emp = Employees.getById(id);
    if (!emp) return;
    empIdInput.value = emp.id;
    empNameInput.value = emp.name;
    empJoinInput.value = emp.joinDate;
    empStatusSelect.value = emp.status;
    formTitle.textContent = 'Edit employee';
    modal.classList.remove('hidden');
  }

  function closeModal() {
    modal.classList.add('hidden');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var id = empIdInput.value;
    var name = empNameInput.value.trim();
    var joinDate = empJoinInput.value;
    var status = empStatusSelect.value;
    if (!name || !joinDate) return;
    if (window.HR_API && window.HR_API.useApi) {
      var promise = id ? window.HR_API.updateEmployee(id, { name: name, joinDate: joinDate, status: status }) : window.HR_API.addEmployee({ name: name, joinDate: joinDate, status: status });
      promise.then(function () { return window.HR_API.fetchEmployees(); }).then(function () {
        closeModal();
        renderTable();
        if (typeof window.onEmployeesChange === 'function') window.onEmployeesChange();
      }).catch(function (err) {
        alert(err.message || 'Request failed');
      });
      return;
    }
    if (id) {
      Employees.update(id, { name: name, joinDate: joinDate, status: status });
    } else {
      Employees.add({ name: name, joinDate: joinDate, status: status });
    }
    closeModal();
    renderTable();
    if (typeof window.onEmployeesChange === 'function') window.onEmployeesChange();
  });

  document.getElementById('btn-add-employee').addEventListener('click', openAdd);
  document.getElementById('btn-cancel-employee').addEventListener('click', closeModal);
  filterSelect.addEventListener('change', renderTable);

  modal.addEventListener('click', function (e) {
    if (e.target === modal) closeModal();
  });

  window.renderEmployeesTable = renderTable;
  window.Employees = Employees;
})();
