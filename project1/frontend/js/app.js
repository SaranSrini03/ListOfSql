/**
 * Navigation, dashboard stats, policies table, carry forward.
 */

(function () {
  var pages = document.querySelectorAll('.page');
  var navBtns = document.querySelectorAll('.nav-btn');

  function showPage(pageId) {
    pages.forEach(function (p) {
      p.classList.toggle('active', p.id === 'page-' + pageId);
    });
    navBtns.forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-page') === pageId);
    });
    if (pageId === 'employees' && typeof window.renderEmployeesTable === 'function') {
      window.renderEmployeesTable();
    }
    if (pageId === 'leave' && typeof window.refreshLeavePage === 'function') {
      window.refreshLeavePage();
    }
    if (pageId === 'policies') {
      renderPoliciesTable();
    }
    if (pageId === 'dashboard') {
      updateDashboard();
    }
  }

  function updateDashboard() {
    var list = window.Employees ? window.Employees.getList() : [];
    var onboarding = list.filter(function (e) { return e.status === 'onboarding'; }).length;
    var active = list.filter(function (e) { return e.status === 'active'; }).length;
    document.getElementById('stat-total-employees').textContent = list.length;
    document.getElementById('stat-onboarding').textContent = onboarding;
    document.getElementById('stat-active').textContent = active;

    function setRecentActivity(leaveList) {
      var recent = document.getElementById('recent-activity');
      recent.innerHTML = '';
      var employees = window.Employees ? window.Employees.getList() : [];
      function empName(id) {
        var e = employees.find(function (x) { return x.id === id; });
        return e ? e.name : id;
      }
      var pending = leaveList.filter(function (r) { return r.status === 'pending'; }).length;
      document.getElementById('stat-pending-leave').textContent = pending;
      var sorted = leaveList.slice().sort(function (a, b) {
        var d1 = a.fromDate || a.from_date;
        var d2 = b.fromDate || b.from_date;
        return new Date(d2) - new Date(d1);
      });
      var leaveRecent = sorted.slice(0, 8);
      if (leaveRecent.length === 0) {
        recent.innerHTML = '<li class="muted">No recent leave entries.</li>';
      } else {
        leaveRecent.forEach(function (r) {
          var li = document.createElement('li');
          var empId = r.employeeId || r.employee_id;
          var from = r.fromDate || r.from_date;
          var to = r.toDate || r.to_date;
          li.textContent = empName(empId) + ' – ' + (r.typeName || r.leaveTypeId) + ' ' + r.days + ' day(s) (' + from + ' to ' + to + ')';
          recent.appendChild(li);
        });
      }
    }

    if (window.HR_API && window.HR_API.useApi) {
      window.HR_API.getLeaveHistory().then(setRecentActivity).catch(function () {
        document.getElementById('stat-pending-leave').textContent = '0';
        document.getElementById('recent-activity').innerHTML = '<li class="muted">No recent leave entries.</li>';
      });
    } else {
      var leaveList = window.LeaveStore ? window.LeaveStore.getAll() : [];
      setRecentActivity(leaveList);
    }
  }

  function renderPoliciesTable() {
    var tbody = document.getElementById('policies-tbody');
    var policies = (window.HR_API && window.HR_API.useApi && window.HR_API.policiesCache.length)
      ? window.HR_API.policiesCache
      : (typeof LeaveCalc !== 'undefined' ? LeaveCalc.getPolicies() : []);
    tbody.innerHTML = '';
    policies.forEach(function (p) {
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + (p.name || p.id) + '</td>' +
        '<td>' + (p.daysPerYear ?? p.days_per_year) + '</td>' +
        '<td>' + (p.carryForwardMax ?? p.carry_forward_max ?? 0) + '</td>' +
        '<td>' + (p.validityMonths ?? p.validity_months ?? 12) + '</td>';
      tbody.appendChild(tr);
    });
  }

  navBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      showPage(btn.getAttribute('data-page'));
    });
  });

  document.getElementById('btn-run-carry-forward').addEventListener('click', function () {
    var nextYear = new Date().getFullYear() + 1;
    if (typeof LeaveCalc !== 'undefined') {
      LeaveCalc.runCarryForward(nextYear);
    }
    alert('Carry forward run for year ' + nextYear + '. Balances updated for active employees.');
  });

  if (typeof window.onEmployeesChange === 'undefined') {
    window.onEmployeesChange = function () { updateDashboard(); };
  }
  if (typeof window.onLeaveChange === 'undefined') {
    window.onLeaveChange = function () { updateDashboard(); };
  }

  function boot() {
    var init = window.HR_API && window.HR_API.init ? window.HR_API.init() : Promise.resolve();
    init.then(function () {
      if (window.HR_API && window.HR_API.useApi && window.HR_API.fetchEmployees) {
        return window.HR_API.fetchEmployees();
      }
    }).then(function () {
      showPage('dashboard');
      updateDashboard();
    }).catch(function () {
      showPage('dashboard');
      updateDashboard();
    });
  }
  boot();
})();
