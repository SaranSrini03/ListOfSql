/**
 * Leave calculation and carry-forward engine.
 * Prorated entitlement by join date; year-end carry forward with caps.
 */

var LeaveCalc = (function () {
  var POLICY_KEY = 'hr_leave_policies';
  var BALANCES_KEY = 'hr_leave_balances';
  var CARRY_FORWARD_YEAR_KEY = 'hr_last_carry_forward_year';

  var defaultPolicies = [
    { id: 'annual', name: 'Annual', daysPerYear: 18, carryForwardMax: 6, validityMonths: 6 },
    { id: 'sick', name: 'Sick', daysPerYear: 12, carryForwardMax: 0, validityMonths: 12 },
    { id: 'casual', name: 'Casual', daysPerYear: 6, carryForwardMax: 0, validityMonths: 12 }
  ];

  function getPolicies() {
    var raw = localStorage.getItem(POLICY_KEY);
    return raw ? JSON.parse(raw) : defaultPolicies.slice();
  }

  function setPolicies(policies) {
    localStorage.setItem(POLICY_KEY, JSON.stringify(policies));
  }

  /**
   * Prorated entitlement for a year based on join date.
   * Returns number of days (fraction allowed for accrual).
   */
  function proratedEntitlement(joinDate, policy, year) {
    var yearStart = new Date(year, 0, 1);
    var yearEnd = new Date(year, 11, 31);
    var join = new Date(joinDate);
    if (join > yearEnd) return 0;
    var from = join > yearStart ? join : yearStart;
    var to = yearEnd;
    var totalDays = Math.ceil((yearEnd - yearStart + 1) / (24 * 60 * 60 * 1000));
    var workedDays = Math.ceil((to - from + 1) / (24 * 60 * 60 * 1000));
    var ratio = totalDays > 0 ? workedDays / totalDays : 0;
    return Math.round(policy.daysPerYear * ratio * 100) / 100;
  }

  /**
   * Get or init balance record for an employee for a year.
   */
  function getOrInitBalance(employeeId, year, joinDate) {
    var all = getBalances();
    var key = employeeId + '_' + year;
    if (all[key]) return all[key];
    var policies = getPolicies();
    var record = { employeeId: employeeId, year: year, joinDate: joinDate, byType: {}, carried: {} };
    policies.forEach(function (p) {
      record.byType[p.id] = {
        entitlement: proratedEntitlement(joinDate, p, year),
        used: 0,
        carriedIn: 0
      };
    });
    all[key] = record;
    setBalances(all);
    return record;
  }

  function getBalances() {
    var raw = localStorage.getItem(BALANCES_KEY);
    return raw ? JSON.parse(raw) : {};
  }

  function setBalances(balances) {
    localStorage.setItem(BALANCES_KEY, JSON.stringify(balances));
  }

  /**
   * Apply carry forward from previous year into current year.
   */
  function applyCarryForward(employeeId, fromYear, toYear, joinDate) {
    var policies = getPolicies();
    var balances = getBalances();
    var prevKey = employeeId + '_' + fromYear;
    var currKey = employeeId + '_' + toYear;
    var prev = balances[prevKey];
    if (!prev) return;
    var curr = getOrInitBalance(employeeId, toYear, joinDate);
    policies.forEach(function (p) {
      var prevType = prev.byType[p.id];
      if (!prevType) return;
      var unused = prevType.entitlement + prevType.carriedIn - prevType.used;
      var carry = Math.min(Math.max(0, unused), p.carryForwardMax);
      if (carry > 0) {
        curr.byType[p.id].carriedIn = carry;
        curr.byType[p.id].entitlement = curr.byType[p.id].entitlement || 0;
      }
    });
    balances[currKey] = curr;
    setBalances(balances);
  }

  /**
   * Run year-end carry forward for all employees (simulate moving to next year).
   */
  function runCarryForward(targetYear) {
    var employees = typeof window.Employees !== 'undefined' ? window.Employees.getList() : [];
    var active = employees.filter(function (e) { return e.status === 'active' || e.status === 'onboarding'; });
    var fromYear = targetYear - 1;
    active.forEach(function (emp) {
      var joinDate = emp.joinDate;
      applyCarryForward(emp.id, fromYear, targetYear, joinDate);
    });
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CARRY_FORWARD_YEAR_KEY, String(targetYear));
    }
  }

  /**
   * Consume leave: subtract days from balance for the given year/type.
   */
  function consumeLeave(employeeId, leaveTypeId, days, year) {
    var balances = getBalances();
    var key = employeeId + '_' + year;
    var rec = balances[key];
    if (!rec || !rec.byType[leaveTypeId]) return false;
    var t = rec.byType[leaveTypeId];
    var available = t.entitlement + t.carriedIn - t.used;
    if (days > available) return false;
    t.used += days;
    setBalances(balances);
    return true;
  }

  /**
   * Get current balance for an employee (current year).
   */
  function getBalanceForEmployee(employeeId, year, joinDate) {
    var y = year || new Date().getFullYear();
    var rec = getOrInitBalance(employeeId, y, joinDate);
    var policies = getPolicies();
    var out = [];
    policies.forEach(function (p) {
      var t = rec.byType[p.id];
      if (!t) return;
      var available = t.entitlement + t.carriedIn - t.used;
      out.push({
        typeId: p.id,
        typeName: p.name,
        entitlement: t.entitlement,
        carriedIn: t.carriedIn,
        used: t.used,
        available: available
      });
    });
    return out;
  }

  /**
   * Count working days between two dates (excludes weekends).
   */
  function workingDaysBetween(fromStr, toStr) {
    var from = new Date(fromStr);
    var to = new Date(toStr);
    if (to < from) return 0;
    var count = 0;
    var d = new Date(from);
    while (d <= to) {
      var day = d.getDay();
      if (day !== 0 && day !== 6) count++;
      d.setDate(d.getDate() + 1);
    }
    return count;
  }

  return {
    getPolicies: getPolicies,
    setPolicies: setPolicies,
    getBalances: getBalances,
    getOrInitBalance: getOrInitBalance,
    proratedEntitlement: proratedEntitlement,
    applyCarryForward: applyCarryForward,
    runCarryForward: runCarryForward,
    consumeLeave: consumeLeave,
    getBalanceForEmployee: getBalanceForEmployee,
    workingDaysBetween: workingDaysBetween
  };
})();
