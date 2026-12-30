const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

const read = file =>
  readFileSync(path.join(root, file), 'utf8');

const scriptPaths = [
  ...read('index.html').matchAll(/<script src="([^"]+)"/g)
].map(match => match[1]);

// ==========================================
// MOCK DATA
// ==========================================

const admin = {
  id: 'u1',
  workspaceId: 'ws_default',
  name: 'Admin',
  role: 'admin',
  permissions: {
    canCreate: true,
    canEdit: true,
    canDelete: true,
    canEditBudgets: true
  }
};

const analyst = {
  id: 'u2',
  workspaceId: 'ws_default',
  name: 'Analyst',
  username: 'analyst',
  role: 'editor',
  permissions: {
    canDelete: false
  },
  failedAttempts: 0
};

const expense = {
  id: 1,
  description: 'Groceries',
  amount: 20,
  category: 'Food',
  date: '2026-12-05'
};

const income = {
  id: 2,
  description: 'Pay',
  amount: 100,
  source: 'Salary',
  date: '2026-12-01'
};

const recurring = {
  id: 3,
  description: 'Rent',
  amount: 70,
  category: 'Food',
  dayOfMonth: 1,
  isActive: true
};

const initial = () => ({
  users: [admin, analyst],

  categories: [
    {
      name: 'Food',
      budget: 200,
      color: '#000'
    },
    {
      name: 'Other',
      budget: 50,
      color: '#111'
    }
  ],

  incomeSources: ['Salary', 'Other'],

  expenses: [expense],

  incomes: [income],

  monthlyBudgets: {
    '2026-12': {
      Food: 180
    }
  },

  recurringTemplates: [recurring],

  auditLogs: []
});

const clone = value =>
  JSON.parse(JSON.stringify(value));

// ==========================================
// TEST ENVIRONMENT
// ==========================================

function setup(session = admin, loadData = initial) {
  const states = [];
  const effects = [];
  const calls = [];

  let cursor = 0;
  let effectCursor = 0;
  let render;

  const React = {
    useState(value) {
      const index = cursor++;

      if (!(index in states)) {
        states[index] =
          typeof value === 'function'
            ? value()
            : value;
      }

      return [
        states[index],

        next => {
          states[index] =
            typeof next === 'function'
              ? next(states[index])
              : next;
        }
      ];
    },

    useMemo: callback => callback(),

    useEffect(callback, deps) {
      const index = effectCursor++;
      const last = effects[index];

      if (
        !last ||
        deps.some(
          (value, i) =>
            !Object.is(value, last.deps[i])
        )
      ) {
        last?.cleanup?.();

        effects[index] = {
          deps,
          cleanup: callback()
        };
      }
    },

    createElement: (type, props, ...children) => ({
      type,
      props: props || {},
      children
    }),

    Fragment: 'Fragment'
  };

  // Simulated storage service
  const storageService = new Proxy(
    {
      getTheme: () => 'light',

      getActiveSession: () => session,

      getActiveCycle: () => '2026-12',

      loadAllInitialData: async (wsId) => {
        calls.push([
          'loadAllInitialData',
          [wsId]
        ]);

        return loadData(wsId);
      }
    },
    {
      get(target, key) {
        return target[key] || ((...args) => {
          calls.push([key, clone(args)]);

          return Promise.resolve();
        });
      }
    }
  );

  const components = Object.fromEntries(
    scriptPaths
      .filter(
        file => file.startsWith('js/components/')
      )
      .map(file => [
        path.basename(file, '.js'),
        path.basename(file, '.js')
      ])
  );

  // No real Supabase, browser or credentials
  const window = {
    AppServices: {
      storageService
    },
    AppComponents: components
  };

  const context = vm.createContext({
    window,

    React,

    ReactDOM: {
      createRoot: () => ({
        render: node => {
          render = node.type;
        }
      })
    },

    document: {
      getElementById: () => ({}),

      documentElement: {
        setAttribute() { }
      }
    },

    alert: () => { }
  });

  for (
    const file of scriptPaths.filter(
      file =>
        file === 'js/config.js' ||
        file.startsWith('js/hooks/') ||
        file === 'js/app.js'
    )
  ) {
    vm.runInContext(
      read(file),
      context,
      { filename: file }
    );
  }

  const redraw = () => {
    cursor = 0;
    effectCursor = 0;

    return render();
  };

  const find = (tree, type) => {
    if (!tree || typeof tree !== 'object') {
      return null;
    }

    if (tree.type === type) {
      return tree;
    }

    for (const child of tree.children || []) {
      const found = find(child, type);

      if (found) {
        return found;
      }
    }

    return null;
  };

  const props = type => {
    const found = find(redraw(), type);

    assert.ok(
      found,
      'Missing component: ' + type
    );

    return found.props;
  };

  return {
    redraw,
    props,
    calls,
    window,
    find
  };
}

// ==========================================
// TEST 1: DASHBOARD AND NAVIGATION
// ==========================================

test(
  'loading, dashboard figures, report navigation, theme and modal wiring',
  async () => {

    const app = setup();

    assert.equal(
      app.redraw().children[0],
      'Loading workspace data...'
    );

    await Promise.resolve();

    assert.equal(
      app.props('KpiCards').totalSpent,
      20
    );

    assert.equal(
      app.props('KpiCards').totalIncome,
      100
    );

    assert.equal(
      app.props('KpiCards').totalBudget,
      230
    );

    assert.equal(
      app.props('KpiCards').netCashFlow,
      80
    );

    app.props('Sidebar')
      .onSelectView('comparison');

    assert.equal(
      app.props('MonthComparisonView').activeCycle,
      '2026-12'
    );

    app.props('Sidebar')
      .onSelectView('annual');

    assert.ok(
      app.props('AnnualReportView').expenses.length
    );

    app.props('Sidebar')
      .onSelectView('print');

    assert.equal(
      app.props('PrintReportView').expenses.length,
      1
    );

    app.props('Header').onToggleTheme();

    assert.equal(
      app.props('Header').theme,
      'dark'
    );

    app.props('Sidebar').onOpenBackup();

    assert.equal(
      typeof app.props('BackupModal').onFactoryReset,
      'function'
    );

    app.props('Sidebar').onOpenAuditLog();

    assert.equal(
      app.props('AuditLogModal').auditLogs.length,
      0
    );

  }
);

// ==========================================
// TEST 2: EXPENSES AND INCOMES
// ==========================================

test(
  'expense and income operations persist and update totals',
  async () => {

    const app = setup();

    app.redraw();

    await Promise.resolve();

    const extra = {
      ...expense,
      id: 10,
      amount: 30
    };

    await app.props('ExpenseForm')
      .onAddExpense(extra);

    assert.equal(
      app.props('KpiCards').totalSpent,
      50
    );

    app.props('ExpenseTable')
      .onStartEdit(extra);

    await app.props('EditExpenseModal').onSave(
      extra,
      {
        ...extra,
        amount: 40
      },
      'Correction'
    );

    assert.equal(
      app.props('KpiCards').totalSpent,
      60
    );

    await app.props('ExpenseTable')
      .onDeleteExpense(extra);

    assert.equal(
      app.props('KpiCards').totalSpent,
      20
    );
    await app.props('IncomeSection').onAddIncome({
      ...income,
      id: 11,
      amount: 25
    });

    assert.equal(
      app.props('KpiCards').totalIncome,
      125
    );

    await app.props('IncomeSection').onDeleteIncome({
      ...income,
      id: 11,
      amount: 25
    });

    assert.equal(
      app.props('KpiCards').totalIncome,
      100
    );

    assert.deepEqual(
      app.calls.filter(([key]) =>
        ['createIncome', 'deleteIncome'].includes(key)
      ).map(([key]) => key),

      ['createIncome', 'deleteIncome']
    );

    assert.ok(
      !app.calls.some(([key]) =>
        key === 'saveIncomes'
      )
    );

    assert.equal(
      app.calls.filter(([key]) =>
        key === 'appendAuditLog'
      ).length,
      4
    );


    await app.props('IncomeSection')
      .onAddIncomeSource('Bonus');

    await app.props('IncomeSection')
      .onRenameIncomeSource('Bonus', 'Gift');

    assert.ok(
      app.props('IncomeSection')
        .incomeSources.includes('Gift')
    );

    await app.props('IncomeSection')
      .onDeleteIncomeSource('Gift');

    assert.equal(
      app.props('KpiCards').totalIncome,
      100
    );

    assert.deepEqual(
      app.calls.filter(([key]) =>
        ['createExpense', 'updateExpense', 'deleteExpense']
          .includes(key)
      ).map(([key]) => key),

      ['createExpense', 'updateExpense', 'deleteExpense']
    );

    assert.equal(
      app.calls.filter(([key]) =>
        key === 'appendAuditLog'
      ).length,
      7
    );
    assert.deepEqual(
      app.calls.filter(([key]) =>
        [
          'createIncomeSource',
          'renameIncomeSource',
          'deleteIncomeSource'
        ].includes(key)
      ).map(([key]) => key),

      [
        'createIncomeSource',
        'renameIncomeSource',
        'deleteIncomeSource'
      ]
    );

    assert.ok(
      !app.calls.some(([key]) =>
        [
          'saveIncomes',
          'saveIncomeSources',
          'saveAuditLogs'
        ].includes(key)
      )
    );
    assert.ok(
      !app.calls.some(([key]) =>
        key === 'saveExpenses'
      )
    );

  }
);

// ==========================================
// TEST 3: BUDGETS AND RECURRING EXPENSES
// ==========================================

test(
  'budget categories, recurring import and new monthly cycle',
  async () => {

    const app = setup();

    app.redraw();

    await Promise.resolve();

    await app.props('BudgetSection')
      .onAddCategory('Travel', 60);

    await app.props('BudgetSection')
      .onUpdateBudget('Travel', 75);

    assert.equal(
      app.props('KpiCards').totalBudget,
      305
    );

    await app.props('BudgetSection')
      .onDeleteCategory('Travel');

    app.props('Sidebar').onOpenRecurring();

    const modal = () =>
      app.props('RecurringModal');

    await modal().onAddTemplate({
      ...recurring,
      id: 9
    });

    await modal().onToggleTemplateActive(9);

    await modal().onDeleteTemplate(9);

    assert.equal(
      await modal().onApplyToActiveCycle('2026-12'),
      1
    );

    assert.equal(
      await modal().onApplyToActiveCycle('2026-12'),
      0
    );

    assert.equal(
      app.props('KpiCards').totalSpent,
      90
    );

    app.props('Sidebar').onOpenNewCycle();

    await app.props('NewCycleModal')
      .onStartNewCycle(
        '2027-01',
        { Food: 100 },
        true
      );

    assert.equal(
      app.props('Header').activeCycle,
      '2027-01'
    );

    assert.equal(
      app.props('KpiCards').totalSpent,
      70
    );
    assert.deepEqual(
      app.calls.filter(([key]) =>
        [
          'createRecurringTemplate',
          'setRecurringTemplateActive',
          'deleteRecurringTemplate'
        ].includes(key)
      ).map(([key]) => key),

      [
        'createRecurringTemplate',
        'setRecurringTemplateActive',
        'deleteRecurringTemplate'
      ]
    );

    assert.equal(
      app.calls.filter(([key]) =>
        key === 'createExpenses'
      ).length,
      2
    );
    assert.equal(
      app.calls.filter(([key]) =>
        key === 'saveCycleBudgets'
      ).length,
      3
    );

    assert.equal(
      app.calls.filter(([key]) =>
        key === 'createCategory'
      ).length,
      1
    );

    assert.equal(
      app.calls.filter(([key]) =>
        key === 'deleteCategory'
      ).length,
      1
    );

    assert.ok(
      !app.calls.some(([key]) =>
        [
          'saveCategories',
          'saveMonthlyBudgets'
        ].includes(key)
      )
    );
    assert.equal(
      app.calls.filter(([key]) =>
        key === 'saveCycleBudgets'
      ).length,
      3
    );

    assert.equal(
      app.calls.filter(([key]) =>
        key === 'createCategory'
      ).length,
      1
    );

    assert.equal(
      app.calls.filter(([key]) =>
        key === 'deleteCategory'
      ).length,
      1
    );

    assert.ok(
      !app.calls.some(([key]) =>
        [
          'saveCategories',
          'saveMonthlyBudgets'
        ].includes(key)
      )
    );
    assert.ok(
      !app.calls.some(([key]) =>
        [
          'saveExpenses',
          'saveRecurringTemplates'
        ].includes(key)
      )
    );
  }
);

// ==========================================
// TEST 4: AUTHENTICATION AND USER MANAGEMENT
// ==========================================

test(
  'login success, account management, PIN change, and logout',
  async () => {

    const app = setup(null);

    app.redraw();

    await Promise.resolve();

    assert.ok(
      !app.calls.some(
        ([key]) => key === 'loadAllInitialData'
      )
    );

    await app.props('LoginModal')
      .onLoginSuccess(admin);

    app.redraw();

    await Promise.resolve();

    app.props('Sidebar').onOpenManageUsers();

    const modal = () =>
      app.props('ManageUsersModal');

    // Unlock account
    await modal().onUnlockUser('u2');

    assert.equal(
      modal().users.find(
        u => u.id === 'u2'
      ).isLocked,
      false
    );

    // Create test user
    await modal().onCreateUser({
      ...analyst,
      id: 'u3',
      username: 'new-analyst',
      pin: '1234'
    });

    // Modify permissions
    await modal().onToggleUserDeletePerm('u3');

    assert.equal(
      modal().users.find(
        u => u.id === 'u3'
      ).permissions.canDelete,
      true
    );

    // Delete test user
    await modal().onDeleteUser('u3');

    assert.ok(
      !modal().users.some(
        u => u.id === 'u3'
      )
    );

    // Change mock PIN
    app.props('Sidebar').onOpenChangePin();

    await app.props('ChangePinModal')
      .onUpdateUserPin('u1', '9876');

    assert.equal(
      app.props('Header').currentUser.pin,
      '9876'
    );
    assert.deepEqual(
      app.calls.filter(([key]) =>
        [
          'updateSingleUser',
          'createUser',
          'updateUserDeletePermission',
          'deleteUser',
          'updateUserPin'
        ].includes(key)
      ).map(([key]) => key),

      [
        'updateSingleUser',
        'createUser',
        'updateUserDeletePermission',
        'deleteUser',
        'updateUserPin'
      ]
    );

    assert.equal(
      app.calls.filter(([key]) =>
        key === 'appendAuditLog'
      ).length,
      5
    );

    assert.ok(
      !app.calls.some(([key]) =>
        [
          'saveUsers',
          'saveAuditLogs'
        ].includes(key)
      )
    );
    // Logout
    app.props('Header').onLogout();

    assert.ok(
      app.props('LoginModal')
    );

  }
);

// ==========================================
// TEST 5: BACKUP AND RESTORE
// ==========================================

test(
  'backup restore, demo data and reset execute only against mock storage',
  async () => {

    const app = setup();

    app.redraw();

    await Promise.resolve();

    app.props('Sidebar').onOpenBackup();

    const modal = () =>
      app.props('BackupModal');

    assert.equal(
      await modal().onSeedDemoData(),
      48
    );

    assert.equal(
      modal().expenses.length,
      49
    );

    await modal().onRestoreBackup(
      initial(),
      'mock.json'
    );

    assert.equal(
      modal().expenses.length,
      1
    );

    await modal().onFactoryReset();

    assert.equal(
      modal().expenses.length,
      0
    );

    assert.equal(
      modal().incomes.length,
      0
    );

    assert.equal(
      app.calls.filter(
        ([key]) => key === 'restoreFullSnapshot'
      ).length,
      2
    );

  }
);

// ==========================================
// TEST 6: INPUT VALIDATION
// ==========================================

test(
  'decimal sanitizer and positive validation remain available',
  () => {

    const { window } = setup();

    assert.equal(
      window.AppConfig.sanitizeDecimalInput(
        '12,345'
      ),
      '12.34'
    );

    assert.equal(
      window.AppConfig.isValidPositiveAmount(
        '12.34'
      ),
      true
    );

    assert.equal(
      window.AppConfig.isValidPositiveAmount(
        '0'
      ),
      false
    );
    assert.equal(
      window.AppConfig.isValidBudgetLimit('0'),
      true
    );

    assert.equal(
      window.AppConfig.isValidBudgetLimit('125.50'),
      true
    );

    assert.equal(
      window.AppConfig.isValidBudgetLimit(''),
      false
    );

    assert.equal(
      window.AppConfig.isValidBudgetLimit('-10'),
      false
    );

    assert.equal(
      window.AppConfig.isValidBudgetLimit('Infinity'),
      false
    );

    assert.equal(
      window.AppConfig.isValidBudgetLimit('12abc'),
      false
    );
  }

);

// ==========================================
// TEST 7: PRIVATE WORKSPACES
// ==========================================

test(
  'private workspace loads only after sign in and does not write user lists',
  async () => {

    const privateAdmin = {
      ...admin,
      id: 'private-admin',
      workspaceId: 'ws_private'
    };

    const app = setup(null, wsId => {

      assert.equal(wsId, 'ws_private');

      return {
        ...initial(),

        users: [privateAdmin],

        expenses: [
          {
            ...expense,
            amount: 99
          }
        ]
      };

    });

    assert.ok(
      app.props('LoginModal')
    );

    // No data must load before authentication
    assert.equal(
      app.calls.filter(
        ([key]) => key === 'loadAllInitialData'
      ).length,
      0
    );

    // Authenticate private workspace
    await app.props('LoginModal')
      .onLoginSuccess(privateAdmin);

    assert.equal(
      app.redraw().children[0],
      'Loading workspace data...'
    );

    await Promise.resolve();

    assert.equal(
      app.props('Header').currentUser.workspaceId,
      'ws_private'
    );

    assert.equal(
      app.props('KpiCards').totalSpent,
      99
    );

    // Login must not overwrite user lists
    assert.ok(
      !app.calls.some(
        ([key]) => key === 'saveUsers'
      )
    );

    app.props('Header').onLogout();

    assert.ok(
      app.props('LoginModal')
    );

  }
);
test('admin edits another profile and refreshes own active session', async () => {

  const app = setup();

  app.redraw();

  await Promise.resolve();

  app.props('Sidebar').onOpenManageUsers();

  const modal = () =>
    app.props('ManageUsersModal');

  await modal().onUpdateUserProfile(
    'u2',
    {
      name: 'Updated Analyst',
      username: 'updated'
    }
  );

  assert.equal(
    modal().users.find(u => u.id === 'u2').name,
    'Updated Analyst'
  );

  await modal().onUpdateUserProfile(
    'u1',
    {
      name: 'Updated Admin',
      username: 'new-admin'
    }
  );

  assert.equal(
    app.props('Header').currentUser.name,
    'Updated Admin'
  );

  assert.ok(
    app.calls.some(([key, args]) =>
      key === 'saveActiveSession' &&
      args[0].username === 'new-admin'
    )
  );

  assert.equal(
    app.calls.filter(([key]) =>
      key === 'updateUserProfile'
    ).length,
    2
  );

  assert.equal(
    app.calls.filter(([key]) =>
      key === 'appendAuditLog'
    ).length,
    2
  );

  assert.ok(
    !app.calls.some(([key]) =>
      key === 'saveUsers'
    )
  );
});
test('actual ManageUsersModal keeps editor open after save failure and closes after success', async () => {

  const states = [];
  const submitted = [];

  let cursor = 0;

  const React = {

    useState(initial) {

      const i = cursor++;

      if (!(i in states)) {
        states[i] = initial;
      }

      return [
        states[i],
        next => {
          states[i] = next;
        }
      ];
    },

    createElement: (type, props, ...children) => ({
      type,
      props: props || {},
      children
    })
  };

  const window = {
    AppComponents: {}
  };

  vm.runInNewContext(
    read('js/components/ManageUsersModal.js'),
    { window, React }
  );

  const render = () => {

    cursor = 0;

    return window.AppComponents.ManageUsersModal({

      currentUser: admin,
      users: [analyst],

      onUpdateUserProfile: async (id, profile) => {

        submitted.push([
          id,
          profile.name,
          profile.username
        ]);

        return submitted.length > 1;
      }
    });
  };

  const find = (node, pred) => {

    if (!node || typeof node !== 'object') {
      return null;
    }

    if (Array.isArray(node)) {

      for (const child of node) {
        const hit = find(child, pred);

        if (hit) return hit;
      }

      return null;
    }

    if (pred(node)) return node;

    return find(node.children || [], pred);
  };

  const button = label =>
    find(render(), node =>
      node.type === 'button' &&
      node.children[0] === label
    );

  const input = placeholder =>
    find(render(), node =>
      node.props?.placeholder === placeholder
    );

  const form = () =>
    find(render(), node =>
      node.type === 'form' &&
      find(node, child =>
        child.props?.placeholder === 'Edit full name'
      )
    );

  button('Edit').props.onClick();

  input('Edit full name').props.onChange({
    target: { value: 'New Name' }
  });

  input('Edit username').props.onChange({
    target: { value: 'NewLogin' }
  });

  await form().props.onSubmit({
    preventDefault() { }
  });

  assert.ok(
    form(),
    'Editor stays open after failure'
  );

  await form().props.onSubmit({
    preventDefault() { }
  });

  assert.equal(form(), null);

  assert.deepEqual(
    submitted[1],
    ['u2', 'New Name', 'newlogin']
  );
});