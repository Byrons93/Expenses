const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => readFileSync(path.join(root, file), 'utf8');

function setupModal(user, options = {}) {
  let cursor = 0;
  const state = [], updates = [], logins = [];
  const React = {
    useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = initial;
      return [state[index], next => { state[index] = next; }];
    },
    createElement(type, props, ...children) { return { type, props: props || {}, children }; }
  };
  const service = {
    async findUserByUsername() { if (options.error) throw Error('Mock outage'); return user; },
    async updateSingleUser(updated) { updates.push(updated); if (options.updateError) throw Error('Mock write failure'); user = updated; },
    async createNewWorkspace(input) { return { ...input, id: 'new-admin', workspaceId: 'ws_new', role: 'admin', isLocked: false }; }
  };
  const window = { AppComponents: {}, AppServices: { storageService: service } };
  vm.runInNewContext(read('js/components/LoginModal.js'), { window, React });
  const render = () => { cursor = 0; return window.AppComponents.LoginModal({ onLoginSuccess: user => logins.push(user) }); };
  function find(node, pred) {
    if (!node || typeof node !== 'object') return null;
    if (pred(node)) return node;
    for (const child of node.children || []) { const hit = find(child, pred); if (hit) return hit; }
    return null;
  }
  const set = (placeholder, value) => find(render(), node => node.props.placeholder === placeholder).props.onChange({ target: { value } });
  const submit = () => find(render(), node => node.type === 'form').props.onSubmit({ preventDefault() {} });
  const error = () => find(render(), node => node.props.className === 'error-text')?.children[0];
  return { set, submit, error, updates, logins, render, find };
}

const account = { id: 'test-user', username: 'tester', pin: 5678, workspaceId: 'ws_test', failedAttempts: 0, isLocked: false };

test('actual LoginModal accepts equivalent numeric PIN and invokes onLoginSuccess', async () => {
  const app = setupModal(account);
  app.set('Enter your username', 'tester');
  app.set('Enter your PIN', '5678');
  await app.submit();
  assert.equal(app.logins.length, 1);
  assert.equal(app.logins[0].workspaceId, 'ws_test');
  assert.equal(app.updates[0].failedAttempts, 0);
  assert.equal(app.error(), undefined);
});
test('actual LoginModal enforces three invalid attempts and rejects locked user', async () => {
  const app = setupModal(account);
  app.set('Enter your username', 'tester');
  app.set('Enter your PIN', 'incorrect');
  await app.submit();
  assert.match(app.error(), /2 attempt/);
  await app.submit();
  await app.submit();
  assert.equal(app.updates[2].isLocked, true);
  app.set('Enter your PIN', '5678');
  await app.submit();
  assert.equal(app.logins.length, 0);
  assert.equal(app.updates.length, 3);
});
test('actual LoginModal does not open workspace when updating account fails', async () => {
  const app = setupModal(account, { updateError: true });
  app.set('Enter your username', 'tester');
  app.set('Enter your PIN', '5678');
  await app.submit();
  assert.equal(app.logins.length, 0);
  assert.match(app.error(), /Connection error/);
});
test('actual private registration calls onLoginSuccess with newly created workspace', async () => {
  const app = setupModal(null);
  app.find(app.render(), node => node.children?.[0] === '+ New Private Space').props.onClick();
  app.set('Choose a unique username', 'new-user');
  app.set('Create a PIN', '9876');
  await app.submit();
  assert.equal(app.logins[0].workspaceId, 'ws_new');
});

function setupStorage(result) {

  const calls = [];

  const sb = {

    from(table) {

      const chain = {
        then(resolve, reject) {
          return Promise.resolve(result)
            .then(resolve, reject);
        }
      };

      for (const method of [
        'select',
        'eq',
        'limit',
        'update',
        'upsert',
        'delete',
        'in',
        'insert',
        'order'
      ]) {

        chain[method] = (...args) => {
          calls.push([table, method, ...args]);

          return chain;
        };

      }

      return chain;

    }

  };

  const memory = () => {

    const data = {};

    return {

      getItem: k => data[k] ?? null,

      setItem: (k, v) => {
        data[k] = v;
      },

      removeItem: k => {
        delete data[k];
      }

    };

  };

  const window = {

    AppConfig: {
      SUPABASE_URL: 'https://test.invalid',
      SUPABASE_ANON_KEY: 'fake-test-key',
      DEFAULT_CATEGORIES: [],
      DEFAULT_INCOME_SOURCES: [],
      USERS: [],
      getCurrentMonthKey: () => '2026-12'
    },

    supabase: {
      createClient: () => sb
    }

  };

  const context = vm.createContext({
    window,
    sessionStorage: memory(),
    localStorage: memory(),
    console
  });

  for (const file of [

    'js/services/supabaseClient.js',
    'js/services/sessionService.js',
    'js/services/dataMappers.js',
    'js/services/databaseService.js',
    'js/services/userService.js',
    'js/services/expenseService.js',
    'js/services/incomeService.js',
    'js/services/budgetService.js',
    'js/services/recurringService.js',
    'js/services/auditService.js',
    'js/services/backupService.js',
    'js/services/storageService.js'

  ]) {

    vm.runInContext(
      read(file),
      context,
      { filename: file }
    );

  }

  return {
    service: window.AppServices.storageService,
    calls
  };

}

const writes = calls => calls.filter(([,method]) => ['update','upsert','delete','insert'].includes(method));
test('storage lookup is exact and missing admin does not seed or delete accounts', async () => {
  const { service, calls } = setupStorage({ data: [], error: null });
  assert.equal(await service.findUserByUsername(' ADMIN '), null);
  assert.ok(calls.some(([,method,key,value]) => method === 'eq' && key === 'username' && value === 'admin'));
  assert.equal(writes(calls).length, 0);
});
test('storage fails closed on reads and blocks unauthenticated workspace loading', async () => {
  const { service, calls } = setupStorage({ data: null, error: { message: 'Mock RLS denial' } });
  await assert.rejects(service.loadAllInitialData(), /No active workspace/);
  assert.equal(calls.length, 0);
  await assert.rejects(service.findUserByUsername('admin'), /verify account/);
  await assert.rejects(service.loadAllInitialData('ws_test'), /Could not load/);
  assert.equal(writes(calls).length, 0);
});
test('account status update is scoped to the matching user and workspace', async () => {
  const { service, calls } = setupStorage({ data: [{ id: 'test-user' }], error: null });
  await service.updateSingleUser({ ...account, failedAttempts: 1 });
  const [update] = writes(calls);
  assert.equal(update[1], 'update');
  assert.equal(update[2].failed_attempts, 1);
  assert.equal(Object.hasOwn(update[2], 'pin'), false);
  assert.ok(calls.some(([,method,key,value]) => method === 'eq' && key === 'workspace_id' && value === 'ws_test'));
  assert.ok(calls.some(([,method,key,value]) => method === 'eq' && key === 'id' && value === 'test-user'));
});

test('session facade preserves theme, cycle and session storage', () => {
  const { service } = setupStorage({ data: [], error: null });

  assert.equal(service.getTheme(), 'light');
  service.saveTheme('dark');
  assert.equal(service.getTheme(), 'dark');

  service.saveActiveCycle('2027-01');
  assert.equal(service.getActiveCycle(), '2027-01');

  assert.equal(service.getActiveSession(), null);
  service.saveActiveSession({ id: 'test-user', workspaceId: 'ws_test' });
  assert.equal(service.getActiveSession().workspaceId, 'ws_test');

  service.clearActiveSession();
  assert.equal(service.getActiveSession(), null);
});

test('expense mappers preserve values and target workspace', async () => {
  const { service, calls } = setupStorage({
    data: [{
      id: '42',
      description: 'Mock groceries',
      amount: '12.50',
      category: 'Food',
      expense_date: '2026-12-05',
      created_by: 'Tester'
    }],
    error: null
  });

  const expenses = await service.getExpenses('ws_test');

  assert.equal(expenses[0].id, 42);
  assert.equal(expenses[0].amount, 12.5);
  assert.equal(expenses[0].date, '2026-12-05');

  await service.saveExpenses(expenses, 'ws_test');

  const upsert = calls.find(
    ([table, method]) =>
      table === 'expenses' && method === 'upsert'
  );

  assert.ok(upsert);
  assert.equal(upsert[2][0].workspace_id, 'ws_test');
  assert.equal(upsert[2][0].expense_date, '2026-12-05');
  assert.equal(upsert[2][0].amount, 12.5);
});

test('database synchronization scopes mock deletion to workspace', async () => {
  const { service, calls } = setupStorage({
    data: [{ id: 42 }],
    error: null
  });

  await service.saveExpenses([], 'ws_test');

  const deleteIndex = calls.findIndex(
    ([table, method]) =>
      table === 'expenses' && method === 'delete'
  );

  assert.ok(deleteIndex >= 0);

  assert.equal(calls[deleteIndex + 1][1], 'eq');
  assert.equal(calls[deleteIndex + 1][2], 'workspace_id');
  assert.equal(calls[deleteIndex + 1][3], 'ws_test');

  assert.equal(calls[deleteIndex + 2][1], 'in');
  assert.equal(calls[deleteIndex + 2][2], 'id');
  assert.equal(calls[deleteIndex + 2][3][0], 42);
});

test('workspace registration delegates to services using the new workspace ID', async () => {

  const { service, calls } = setupStorage({
    data: [],
    error: null
  });

  const admin = await service.createNewWorkspace({
    workspaceName: 'Mock space',
    fullName: 'Mock Admin',
    username: ' MockAdmin ',
    pin: '9876'
  });

  assert.equal(admin.username, 'mockadmin');

  assert.equal(admin.role, 'admin');

  assert.ok(
    admin.workspaceId.startsWith('ws_')
  );

  const userWrite = calls.find(
    ([table, method]) =>
      table === 'app_users' &&
      method === 'upsert'
  );

  const auditWrite = calls.find(
    ([table, method]) =>
      table === 'audit_logs' &&
      method === 'upsert'
  );

  assert.ok(userWrite && auditWrite);

  assert.equal(
    userWrite[2][0].workspace_id,
    admin.workspaceId
  );

  assert.equal(
    auditWrite[2][0].workspace_id,
    admin.workspaceId
  );

  assert.ok(
    calls
      .filter(
        ([, method, col]) =>
          method === 'eq' &&
          col === 'workspace_id'
      )
      .every(
        ([, , , value]) =>
          value === admin.workspaceId
      )
  );

  assert.equal(
    service.getActiveSession(),
    null
  );

});

test('duplicate username is rejected without database writes', async () => {

  const { service, calls } = setupStorage({
    data: [{
      id: 'existing-user',
      username: 'mockadmin',
      workspace_id: 'ws_existing'
    }],
    error: null
  });

  await assert.rejects(

    service.createNewWorkspace({
      workspaceName: 'Mock space',
      fullName: 'Mock Admin',
      username: 'mockadmin',
      pin: '9876'
    }),

    /Username already exists/

  );

  assert.equal(
    writes(calls).length,
    0
  );

});

test('income service maps amounts and uses active workspace', async () => {

  const { service, calls } = setupStorage({

    data: [{
      id: 'income-1',
      source: 'Salary',
      description: 'Mock paycheck',
      amount: '125.50',
      income_date: '2026-12-05',
      created_by: 'Tester'
    }],

    error: null

  });

  service.saveActiveSession({
    id: 'test-user',
    workspaceId: 'ws_income'
  });

  const incomes = await service.getIncomes();

  assert.equal(incomes[0].id, 'income-1');

  assert.equal(incomes[0].amount, 125.5);

  assert.equal(incomes[0].date, '2026-12-05');

  await service.saveIncomes(incomes);

  const upsert = calls.find(
    ([table, method]) =>
      table === 'incomes' &&
      method === 'upsert'
  );

  assert.ok(upsert);

  assert.equal(
    upsert[2][0].workspace_id,
    'ws_income'
  );

  assert.equal(
    upsert[2][0].income_date,
    '2026-12-05'
  );

  assert.equal(
    upsert[2][0].amount,
    125.5
  );

});

test('income service propagates database errors without writing', async () => {

  const { service, calls } = setupStorage({

    data: null,

    error: {
      message: 'Mock RLS denial'
    }

  });

  await assert.rejects(

    service.getIncomes('ws_test'),

    /Could not load Incomes/

  );

  assert.equal(
    writes(calls).length,
    0
  );

});

test('budget service groups months and saves scoped budget rows', async () => {

  const { service, calls } = setupStorage({

    data: [
      {
        cycle_key: '2026-12',
        category_name: 'Food',
        budget_limit: '180.50'
      },
      {
        cycle_key: '2027-01',
        category_name: 'Food',
        budget_limit: '220'
      }
    ],

    error: null

  });

  const budgets = await service
    .getMonthlyBudgets('ws_budget');

  assert.equal(
    budgets['2026-12'].Food,
    180.5
  );

  assert.equal(
    budgets['2027-01'].Food,
    220
  );

  await service.saveMonthlyBudgets(
    budgets,
    'ws_budget'
  );

  const insert = calls.find(
    ([table, method]) =>
      table === 'monthly_budgets' &&
      method === 'insert'
  );

  assert.ok(insert);

  assert.equal(
    insert[2].length,
    2
  );

  assert.ok(
    insert[2].every(
      row => row.workspace_id === 'ws_budget'
    )
  );

  assert.equal(
    insert[2][0].budget_limit,
    180.5
  );

  const deleteIndex = calls.findIndex(
    ([table, method]) =>
      table === 'monthly_budgets' &&
      method === 'delete'
  );

  assert.ok(deleteIndex >= 0);

  assert.equal(
    calls[deleteIndex + 1][2],
    'workspace_id'
  );

  assert.equal(
    calls[deleteIndex + 1][3],
    'ws_budget'
  );

});

test('named budget resources use composite workspace conflict keys', async () => {

  const { service, calls } = setupStorage({

    data: [{
      name: 'Food',
      budget: '180.50',
      color: '#000'
    }],

    error: null

  });

  const categories = await service
    .getCategories('ws_budget');

  assert.equal(
    categories[0].budget,
    180.5
  );

  await service.saveCategories(
    categories,
    'ws_budget'
  );

  const sources = await service
    .getIncomeSources('ws_budget');

  await service.saveIncomeSources(
    sources,
    'ws_budget'
  );

  const upserts = calls.filter(
    ([table, method]) =>

      ['categories', 'income_sources']
        .includes(table) &&

      method === 'upsert'
  );

  assert.equal(upserts.length, 2);

  for (const [, , rows, options] of upserts) {

    assert.equal(
      rows[0].workspace_id,
      'ws_budget'
    );

    assert.equal(
      options.onConflict,
      'workspace_id,name'
    );

  }

});

test('recurring service maps templates and saves using the workspace ID', async () => {

  const { service, calls } = setupStorage({

    data: [{
      id: 'rec-1',
      description: 'Mock rent',
      amount: '800.50',
      category: 'Housing',
      day_of_month: 5,
      is_active: true,
      created_by: 'Tester'
    }],

    error: null

  });

  const templates = await service
    .getRecurringTemplates('ws_recurring');

  assert.equal(
    templates[0].amount,
    800.5
  );

  assert.equal(
    templates[0].dayOfMonth,
    5
  );

  assert.equal(
    templates[0].isActive,
    true
  );

  await service.saveRecurringTemplates(
    templates,
    'ws_recurring'
  );

  const upsert = calls.find(
    ([table, method]) =>
      table === 'recurring_templates' &&
      method === 'upsert'
  );

  assert.ok(upsert);

  assert.equal(
    upsert[2][0].workspace_id,
    'ws_recurring'
  );

  assert.equal(
    upsert[2][0].day_of_month,
    5
  );

  assert.equal(
    upsert[2][0].is_active,
    true
  );

});

test('audit service maps log entries and uses active workspace', async () => {

  const { service, calls } = setupStorage({

    data: [{
      id: '32',
      expense_id: '42',
      action: 'MODIFIED',
      user_name: 'Tester',
      user_role: 'admin',
      timestamp: '2026-12-05',
      changes: ['Mock correction'],
      reason: 'Test'
    }],

    error: null

  });

  service.saveActiveSession({
    id: 'test-user',
    workspaceId: 'ws_audit'
  });

  const logs = await service.getAuditLogs();

  assert.equal(logs[0].id, 32);

  assert.equal(logs[0].expenseId, 42);

  assert.equal(
    logs[0].changes[0],
    'Mock correction'
  );

  await service.saveAuditLogs(logs);

  const upsert = calls.find(
    ([table, method]) =>
      table === 'audit_logs' &&
      method === 'upsert'
  );

  assert.ok(upsert);

  assert.equal(
    upsert[2][0].workspace_id,
    'ws_audit'
  );

  assert.equal(
    upsert[2][0].expense_id,
    42
  );

  assert.equal(
    upsert[2][0].action,
    'MODIFIED'
  );

});
test('backup service rejects foreign workspace users before any database writes', async () => {
  const { service, calls } = setupStorage({
    data: [],
    error: null
  });

  await assert.rejects(
    service.restoreFullSnapshot({
      users: [{
        id: 'foreign-admin',
        workspaceId: 'ws_foreign'
      }]
    }, 'ws_backup'),
    /Cannot restore users from a different workspace/
  );

  assert.equal(calls.length, 0);
});

test('backup service restores all resource types using the active workspace', async () => {
  const { service, calls } = setupStorage({
    data: [],
    error: null
  });

  service.saveActiveSession({
    id: 'mock-admin',
    workspaceId: 'ws_backup'
  });

  const snapshot = {
    users: [{
      id: 'mock-admin',
      workspaceId: 'ws_backup',
      username: 'mockadmin',
      role: 'admin'
    }],

    categories: [{
      name: 'Food',
      budget: 100,
      color: '#000'
    }],

    incomeSources: ['Salary'],

    monthlyBudgets: {
      '2026-12': { Food: 100 }
    },

    expenses: [{
      id: 1,
      amount: 20,
      category: 'Food',
      date: '2026-12-05'
    }],

    incomes: [{
      id: 'i1',
      amount: 100,
      source: 'Salary',
      date: '2026-12-01'
    }],

    recurringTemplates: [{
      id: 'r1',
      amount: 50,
      category: 'Food',
      dayOfMonth: 1,
      isActive: true
    }],

    auditLogs: [{
      id: 2,
      action: 'BACKUP_RESTORED',
      changes: []
    }]
  };

  assert.equal(
    await service.restoreFullSnapshot(snapshot),
    true
  );

  const writtenTables = new Set();

  for (const [table, method, rows] of calls) {
    if (method === 'upsert' || method === 'insert') {
      writtenTables.add(table);

      assert.ok(
        rows.every(row => row.workspace_id === 'ws_backup')
      );
    }
  }

  assert.equal(writtenTables.size, 8);

  assert.ok(
    calls.filter(([, method, column]) =>
      method === 'eq' && column === 'workspace_id'
    ).every(([, , , value]) =>
      value === 'ws_backup'
    )
  );
});