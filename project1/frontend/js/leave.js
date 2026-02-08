/**
 * Leave application, balance display, history. Uses LeaveCalc for balances.
 */

var LeaveStore = (function () {
  var KEY = 'hr_leave_applications';
  var idKey = 'hr_leave_id';

  function nextId() {
    var n = parseInt(localStorage.getItem(idKey) || '0', 10) + 1;
    localStorage.setItem(idKey, String(n));
    return n;
  }

  function getAll() {
    var raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  }

  function saveAll(list) {
    localStorage.setItem(KEY, JSON.stringify(list));
  }

  function add(record) {
    var list = getAll();
    record.id = nextId();
    record.status = 'approved';
    list.push(record);
    saveAll(list);
    return record;
  }

  return { getAll: getAll, add: add };
})();

(function () {
  var balanceContent = document.getElementById('leave-balance-content');
  var historyTbody = document.getElementById('leave-history-tbody');
  var employeeSelect = document.getElementById('leave-employee-select');
  var leaveFormModal = document.getElementById('leave-form-modal');
  var leaveForm = document.getElementById('leave-form');
  var leaveEmployeeSelect = document.getElementById('leave-employee');
  var leaveTypeSelect = document.getElementById('leave-type');
  var leaveFromInput = document.getElementById('leave-from');
  var leaveToInput = document.getElementById('leave-to');
  var leaveDaysPreview = document.getElementById('leave-days-preview');
  var currentYear = new Date().getFullYear();

  function escapeHtml(s) {
    var div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function fillEmployeeOptions(selectEl, includeEmpty) {
    var list = window.Employees ? window.Employees.getList() : [];
    var active = list.filter(function (e) { return e.status === 'active' || e.status === 'onboarding'; });
    selectEl.innerHTML = includeEmpty ? '<option value="">Select employee</option>' : '';
    active.forEach(function (e) {
      var opt = document.createElement('option');
      opt.value = e.id;
      opt.textContent = e.name + ' (' + e.id + ')';
      selectEl.appendChild(opt);
    });
  }

  function getPolicies() {
    if (window.HR_API && window.HR_API.useApi && window.HR_API.policiesCache.length) return window.HR_API.policiesCache;
    return LeaveCalc.getPolicies();
  }

  function fillLeaveTypeOptions() {
    var policies = getPolicies();
    leaveTypeSelect.innerHTML = '';
    policies.forEach(function (p) {
      var opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      leaveTypeSelect.appendChild(opt);
    });
  }

  function renderBalance(employeeId) {
    if (!employeeId) {
      balanceContent.innerHTML = '<p class="muted">Select an employee to view balance.</p>';
      return;
    }
    if (window.HR_API && window.HR_API.useApi) {
      balanceContent.innerHTML = '<p class="muted">Loading...</p>';
      window.HR_API.getBalance(employeeId, currentYear).then(function (rows) {
        if (!rows.length) {
          balanceContent.innerHTML = '<p class="muted">No leave types configured.</p>';
          return;
        }
        var html = '<table><thead><tr><th>Type</th><th>Entitlement</th><th>Carried</th><th>Used</th><th>Available</th></tr></thead><tbody>';
        rows.forEach(function (r) {
          html += '<tr><td>' + escapeHtml(r.typeName) + '</td><td>' + r.entitlement + '</td><td>' + r.carriedIn + '</td><td>' + r.used + '</td><td>' + r.available + '</td></tr>';
        });
        html += '</tbody></table>';
        balanceContent.innerHTML = html;
      }).catch(function (err) {
        balanceContent.innerHTML = '<p class="muted">Error: ' + escapeHtml(err.message) + '</p>';
      });
      return;
    }
    var emp = window.Employees && window.Employees.getById(employeeId);
    if (!emp) {
      balanceContent.innerHTML = '<p class="muted">Employee not found.</p>';
      return;
    }
    var rows = LeaveCalc.getBalanceForEmployee(employeeId, currentYear, emp.joinDate);
    if (!rows.length) {
      balanceContent.innerHTML = '<p class="muted">No leave types configured.</p>';
      return;
    }
    var html = '<table><thead><tr><th>Type</th><th>Entitlement</th><th>Carried</th><th>Used</th><th>Available</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      html += '<tr><td>' + escapeHtml(r.typeName) + '</td><td>' + r.entitlement + '</td><td>' + r.carriedIn + '</td><td>' + r.used + '</td><td>' + r.available + '</td></tr>';
    });
    html += '</tbody></table>';
    balanceContent.innerHTML = html;
  }

  function renderHistory(employeeId) {
    if (window.HR_API && window.HR_API.useApi) {
      window.HR_API.getLeaveHistory(employeeId).then(function (list) {
        renderHistoryRows(list, employeeId);
      }).catch(function (err) {
        historyTbody.innerHTML = '<tr><td colspan="6" class="muted">Error: ' + escapeHtml(err.message) + '</td></tr>';
      });
      return;
    }
    var list = LeaveStore.getAll();
    if (employeeId) list = list.filter(function (r) { return r.employeeId === employeeId; });
    list.sort(function (a, b) { return new Date(b.fromDate) - new Date(a.fromDate); });
    renderHistoryRows(list);
  }

  function renderHistoryRows(list, filterEmployeeId) {
    historyTbody.innerHTML = '';
    var employees = window.Employees ? window.Employees.getList() : [];
    function empName(id) {
      var e = employees.find(function (x) { return x.id === id; });
      return e ? e.name : id;
    }
    list.forEach(function (r) {
      var empId = r.employeeId || r.employee_id;
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + escapeHtml(empName(empId)) + '</td>' +
        '<td>' + escapeHtml(r.typeName || r.leaveTypeId || r.leave_type_id) + '</td>' +
        '<td>' + escapeHtml(r.fromDate || r.from_date) + '</td>' +
        '<td>' + escapeHtml(r.toDate || r.to_date) + '</td>' +
        '<td>' + r.days + '</td>' +
        '<td><span class="badge badge-' + (r.status || 'approved') + '">' + escapeHtml(r.status || 'approved') + '</span></td>';
      historyTbody.appendChild(tr);
    });
  }

  function updateLeaveDaysPreview() {
    var from = leaveFromInput.value;
    var to = leaveToInput.value;
    if (!from || !to) {
      leaveDaysPreview.textContent = '0 days';
      return;
    }
    var days = LeaveCalc.workingDaysBetween(from, to);
    leaveDaysPreview.textContent = days + ' day(s)';
  }

  leaveFromInput.addEventListener('change', updateLeaveDaysPreview);
  leaveToInput.addEventListener('change', updateLeaveDaysPreview);

  leaveForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var employeeId = leaveEmployeeSelect.value;
    var leaveTypeId = leaveTypeSelect.value;
    var from = leaveFromInput.value;
    var to = leaveToInput.value;
    if (!employeeId || !leaveTypeId || !from || !to) return;
    var days = LeaveCalc.workingDaysBetween(from, to);
    if (days <= 0) return;
    if (window.HR_API && window.HR_API.useApi) {
      window.HR_API.applyLeave({ employeeId: employeeId, leaveTypeId: leaveTypeId, fromDate: from, toDate: to })
        .then(function () {
          leaveFormModal.classList.add('hidden');
          leaveForm.reset();
          leaveDaysPreview.textContent = '0 days';
          renderBalance(employeeSelect.value);
          renderHistory(employeeSelect.value);
          if (typeof window.onLeaveChange === 'function') window.onLeaveChange();
        })
        .catch(function (err) {
          alert(err.message || 'Request failed');
        });
      return;
    }
    var emp = window.Employees && window.Employees.getById(employeeId);
    if (!emp) return;
    var policy = getPolicies().find(function (p) { return p.id === leaveTypeId; });
    var typeName = policy ? policy.name : leaveTypeId;
    var year = new Date(from).getFullYear();
    var consumed = LeaveCalc.consumeLeave(employeeId, leaveTypeId, days, year);
    if (!consumed) {
      alert('Insufficient leave balance.');
      return;
    }
    LeaveStore.add({
      employeeId: employeeId,
      leaveTypeId: leaveTypeId,
      typeName: typeName,
      fromDate: from,
      toDate: to,
      days: days
    });
    leaveFormModal.classList.add('hidden');
    leaveForm.reset();
    leaveDaysPreview.textContent = '0 days';
    renderBalance(employeeSelect.value);
    renderHistory(employeeSelect.value);
    if (typeof window.onLeaveChange === 'function') window.onLeaveChange();
  });

  document.getElementById('btn-apply-leave').addEventListener('click', function () {
    fillEmployeeOptions(leaveEmployeeSelect, false);
    fillLeaveTypeOptions();
    leaveForm.reset();
    leaveDaysPreview.textContent = '0 days';
    leaveFormModal.classList.remove('hidden');
  });

  document.getElementById('btn-cancel-leave').addEventListener('click', function () {
    leaveFormModal.classList.add('hidden');
  });

  employeeSelect.addEventListener('change', function () {
    renderBalance(employeeSelect.value);
    renderHistory(employeeSelect.value);
  });

  leaveFormModal.addEventListener('click', function (e) {
    if (e.target === leaveFormModal) leaveFormModal.classList.add('hidden');
  });

  function refresh() {
    fillEmployeeOptions(employeeSelect, true);
    fillLeaveTypeOptions();
    renderBalance(employeeSelect.value);
    renderHistory(employeeSelect.value);
  }

  window.refreshLeavePage = refresh;
  window.LeaveStore = LeaveStore;
})();
