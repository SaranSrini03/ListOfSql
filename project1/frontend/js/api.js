/**
 * PHP API client. When backend is available, data is read/written via MySQL.
 */
window.HR_API = (function () {
  var BASE = window.API_BASE || 'api/';
  var USE_API = false;
  var _employeesCache = [];
  var _policiesCache = [];

  function request(path, opts) {
    opts = opts || {};
    var url = BASE + path;
    var options = {
      method: opts.method || 'GET',
      headers: { 'Content-Type': 'application/json' }
    };
    if (opts.body) options.body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
    return fetch(url, options).then(function (res) {
      var ct = res.headers.get('Content-Type') || '';
      var body = ct.indexOf('application/json') !== -1 ? res.json() : res.text();
      return body.then(function (data) {
        if (!res.ok) throw new Error(data.error || data || 'Request failed');
        return data;
      });
    });
  }

  function fetchEmployees(status) {
    var path = 'employees.php';
    if (status) path += '?status=' + encodeURIComponent(status);
    return request(path).then(function (list) {
      _employeesCache = list.map(function (e) {
        return { id: e.id, name: e.name, joinDate: e.join_date || e.joinDate, status: e.status };
      });
      return _employeesCache;
    });
  }

  function fetchPolicies() {
    return request('policies.php').then(function (list) {
      _policiesCache = list.map(function (p) {
        return {
          id: p.id,
          name: p.name,
          daysPerYear: p.daysPerYear ?? p.days_per_year,
          carryForwardMax: p.carryForwardMax ?? p.carry_forward_max ?? 0,
          validityMonths: p.validityMonths ?? p.validity_months ?? 12
        };
      });
      return _policiesCache;
    });
  }

  function getBalance(employeeId, year) {
    var y = year || new Date().getFullYear();
    return request('leave.php?action=balance&employee_id=' + encodeURIComponent(employeeId) + '&year=' + y);
  }

  function getLeaveHistory(employeeId) {
    var path = 'leave.php?action=history';
    if (employeeId) path += '&employee_id=' + encodeURIComponent(employeeId);
    return request(path);
  }

  function addEmployee(data) {
    return request('employees.php', {
      method: 'POST',
      body: { name: data.name, joinDate: data.joinDate, status: data.status || 'onboarding' }
    }).then(function (emp) {
      _employeesCache.push({ id: emp.id, name: emp.name, joinDate: emp.joinDate, status: emp.status });
      return emp;
    });
  }

  function updateEmployee(id, data) {
    return request('employees.php', {
      method: 'PUT',
      body: { id: id, name: data.name, joinDate: data.joinDate, status: data.status }
    }).then(function (emp) {
      var idx = _employeesCache.findIndex(function (e) { return e.id === id; });
      if (idx !== -1) _employeesCache[idx] = { id: emp.id, name: emp.name, joinDate: emp.joinDate, status: emp.status };
      return emp;
    });
  }

  function applyLeave(data) {
    return request('leave.php?action=apply', {
      method: 'POST',
      body: {
        employeeId: data.employeeId,
        leaveTypeId: data.leaveTypeId,
        fromDate: data.fromDate,
        toDate: data.toDate
      }
    });
  }

  function init() {
    return request('policies.php')
      .then(function (list) {
        USE_API = true;
        _policiesCache = list.map(function (p) {
          return {
            id: p.id,
            name: p.name,
            daysPerYear: p.daysPerYear ?? p.days_per_year,
            carryForwardMax: p.carryForwardMax ?? p.carry_forward_max ?? 0,
            validityMonths: p.validityMonths ?? p.validity_months ?? 12
          };
        });
        return request('employees.php');
      })
      .then(function (list) {
        if (Array.isArray(list)) {
          _employeesCache = list.map(function (e) {
            return { id: e.id, name: e.name, joinDate: e.join_date || e.joinDate, status: e.status };
          });
        }
        return { useApi: true };
      })
      .catch(function () {
        USE_API = false;
        return { useApi: false };
      });
  }

  return {
    get useApi() { return USE_API; },
    get employeesCache() { return _employeesCache; },
    get policiesCache() { return _policiesCache; },
    init: init,
    fetchEmployees: fetchEmployees,
    fetchPolicies: fetchPolicies,
    getBalance: getBalance,
    getLeaveHistory: getLeaveHistory,
    addEmployee: addEmployee,
    updateEmployee: updateEmployee,
    applyLeave: applyLeave
  };
})();
