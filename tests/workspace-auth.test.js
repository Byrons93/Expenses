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
    const submit = () => find(render(), node => node.type === 'form').props.onSubmit({ preventDefault() { } });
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
        rpc(name, params) {
            calls.push(['rpc', name, params]);
            return Promise.resolve(result);
        },
        from(table) {
            let isUsernameLookup = false;
            const chain = {
                then(resolve, reject) {
                    const response = isUsernameLookup && result.userLookup
                        ? result.userLookup
                        : table === 'incomes' && result.incomeLookup ? result.incomeLookup : result;
                    return Promise.resolve(response).then(resolve, reject);
                }
            };

            for (const method of [
                'select', 'eq', 'limit', 'update', 'upsert',
                'delete', 'in', 'insert', 'order'
            ]) {
                chain[method] = (...args) => {
                    calls.push([table, method, ...args]);
                    if (table === 'app_users' && method === 'eq' && args[0] === 'username') {
                        isUsernameLookup = true;
                    }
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
            setItem: (k, v) => { data[k] = v; },
            removeItem: k => { delete data[k]; }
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
        vm.runInContext(read(file), context, { filename: file });
    }

    return {
        service: window.AppServices.storageService,
        calls
    };
}

const writes = calls => calls.filter(([, method]) => ['update', 'upsert', 'delete', 'insert'].includes(method));
test('storage lookup is exact and missing admin does not seed or delete accounts', async () => {
    const { service, calls } = setupStorage({ data: [], error: null });
    assert.equal(await service.findUserByUsername(' ADMIN '), null);
    assert.ok(calls.some(([, method, key, value]) => method === 'eq' && key === 'username' && value === 'admin'));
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
    assert.ok(calls.some(([, method, key, value]) => method === 'eq' && key === 'workspace_id' && value === 'ws_test'));
    assert.ok(calls.some(([, method, key, value]) => method === 'eq' && key === 'id' && value === 'test-user'));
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
            table === 'incomes' && method === 'upsert'
    );

    assert.ok(upsert);
    assert.equal(upsert[2][0].workspace_id, 'ws_income');
    assert.equal(upsert[2][0].income_date, '2026-12-05');
    assert.equal(upsert[2][0].amount, 125.5);
});

test('income service propagates database errors without writing', async () => {
    const { service, calls } = setupStorage({
        data: null,
        error: { message: 'Mock RLS denial' }
    });

    await assert.rejects(
        service.getIncomes('ws_test'),
        /Could not load Incomes/
    );

    assert.equal(writes(calls).length, 0);
});

test('budget service groups months and saves scoped budget rows', async () => {
    const { service, calls } = setupStorage({
        data: [
            { cycle_key: '2026-12', category_name: 'Food', budget_limit: '180.50' },
            { cycle_key: '2027-01', category_name: 'Food', budget_limit: '220' }
        ],
        error: null
    });

    const budgets = await service.getMonthlyBudgets('ws_budget');

    assert.equal(budgets['2026-12'].Food, 180.5);
    assert.equal(budgets['2027-01'].Food, 220);

    await service.saveMonthlyBudgets(budgets, 'ws_budget');

    const insert = calls.find(
        ([table, method]) =>
            table === 'monthly_budgets' && method === 'insert'
    );

    assert.ok(insert);
    assert.equal(insert[2].length, 2);
    assert.ok(insert[2].every(row => row.workspace_id === 'ws_budget'));
    assert.equal(insert[2][0].budget_limit, 180.5);

    const deleteIndex = calls.findIndex(
        ([table, method]) =>
            table === 'monthly_budgets' && method === 'delete'
    );

    assert.ok(deleteIndex >= 0);
    assert.equal(calls[deleteIndex + 1][2], 'workspace_id');
    assert.equal(calls[deleteIndex + 1][3], 'ws_budget');
});

test('named budget resources use composite workspace conflict keys', async () => {
    const { service, calls } = setupStorage({
        data: [{ name: 'Food', budget: '180.50', color: '#000' }],
        error: null
    });

    const categories = await service.getCategories('ws_budget');
    assert.equal(categories[0].budget, 180.5);
    await service.saveCategories(categories, 'ws_budget');

    const sources = await service.getIncomeSources('ws_budget');
    await service.saveIncomeSources(sources, 'ws_budget');

    const upserts = calls.filter(
        ([table, method]) =>
            ['categories', 'income_sources'].includes(table) &&
            method === 'upsert'
    );

    assert.equal(upserts.length, 2);

    for (const [, , rows, options] of upserts) {
        assert.equal(rows[0].workspace_id, 'ws_budget');
        assert.equal(options.onConflict, 'workspace_id,name');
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

    const templates = await service.getRecurringTemplates('ws_recurring');
    assert.equal(templates[0].amount, 800.5);
    assert.equal(templates[0].dayOfMonth, 5);
    assert.equal(templates[0].isActive, true);

    await service.saveRecurringTemplates(templates, 'ws_recurring');

    const upsert = calls.find(
        ([table, method]) =>
            table === 'recurring_templates' && method === 'upsert'
    );

    assert.ok(upsert);
    assert.equal(upsert[2][0].workspace_id, 'ws_recurring');
    assert.equal(upsert[2][0].day_of_month, 5);
    assert.equal(upsert[2][0].is_active, true);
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

    service.saveActiveSession({ id: 'test-user', workspaceId: 'ws_audit' });

    const logs = await service.getAuditLogs();
    assert.equal(logs[0].id, 32);
    assert.equal(logs[0].expenseId, 42);
    assert.equal(logs[0].changes[0], 'Mock correction');

    await service.saveAuditLogs(logs);

    const upsert = calls.find(
        ([table, method]) =>
            table === 'audit_logs' && method === 'upsert'
    );

    assert.ok(upsert);
    assert.equal(upsert[2][0].workspace_id, 'ws_audit');
    assert.equal(upsert[2][0].expense_id, 42);
    assert.equal(upsert[2][0].action, 'MODIFIED');
});

test('backup service rejects foreign workspace users before any database writes', async () => {
    const { service, calls } = setupStorage({
        data: [],
        error: null
    });

    await assert.rejects(
        service.restoreFullSnapshot({
            users: [{ id: 'foreign-admin', workspaceId: 'ws_foreign' }]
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
        users: [{ id: 'mock-admin', workspaceId: 'ws_backup', username: 'mockadmin', role: 'admin' }],
        categories: [{ name: 'Food', budget: 100, color: '#000' }],
        incomeSources: ['Salary'],
        monthlyBudgets: { '2026-12': { Food: 100 } },
        expenses: [{ id: 1, amount: 20, category: 'Food', date: '2026-12-05' }],
        incomes: [{ id: 'i1', amount: 100, source: 'Salary', date: '2026-12-01' }],
        recurringTemplates: [{ id: 'r1', amount: 50, category: 'Food', dayOfMonth: 1, isActive: true }],
        auditLogs: [{ id: 2, action: 'BACKUP_RESTORED', changes: [] }]
    };

    assert.equal(await service.restoreFullSnapshot(snapshot), true);

    const writtenTables = new Set();

    for (const [table, method, rows] of calls) {
        if (method === 'upsert' || method === 'insert') {
            writtenTables.add(table);
            assert.ok(rows.every(row => row.workspace_id === 'ws_backup'));
        }
    }

    assert.equal(writtenTables.size, 8);
    assert.ok(calls.filter(([, method, column]) =>
        method === 'eq' && column === 'workspace_id'
    ).every(([, , , value]) => value === 'ws_backup'));
});

test('expense CRUD writes only the target record and workspace', async () => {
    const { service, calls } = setupStorage({
        data: [{ id: 42 }],
        error: null
    });

    service.saveActiveSession({
        id: 'test-user', workspaceId: 'ws_crud'
    });

    const expense = {
        id: 42, description: 'Groceries', amount: 20,
        category: 'Food', date: '2026-12-05'
    };

    await service.createExpense(expense);
    assert.equal(calls[0][1], 'insert');
    assert.equal(calls[0][2].length, 1);
    assert.equal(calls[0][2][0].workspace_id, 'ws_crud');

    calls.length = 0;
    await service.updateExpense({ ...expense, amount: 35 });
    assert.equal(calls[0][1], 'update');
    assert.equal(calls[0][2].amount, 35);
    assert.ok(!Object.hasOwn(calls[0][2], 'id'));
    assert.ok(!Object.hasOwn(calls[0][2], 'workspace_id'));
    assert.ok(calls.some(([, m, k, v]) =>
        m === 'eq' && k === 'id' && v === 42));
    assert.ok(calls.some(([, m, k, v]) =>
        m === 'eq' && k === 'workspace_id' && v === 'ws_crud'));

    calls.length = 0;
    await service.deleteExpense(42);
    assert.equal(calls[0][1], 'delete');
    assert.ok(calls.some(([, m, k, v]) =>
        m === 'eq' && k === 'id' && v === 42));
    assert.ok(calls.some(([, m, k, v]) =>
        m === 'eq' && k === 'workspace_id' && v === 'ws_crud'));
    assert.equal(writes(calls).length, 1);
    assert.ok(!calls.some(([, m]) => m === 'upsert'));
});

test('expense CRUD rejects database errors and missing rows', async () => {
    const denied = setupStorage({
        data: null, error: { message: 'Mock denial' }
    }).service;

    const missing = setupStorage({
        data: [], error: null
    }).service;

    await assert.rejects(
        denied.createExpense({ id: 42 }, 'ws_crud'),
        /Mock denial/
    );
    await assert.rejects(
        denied.updateExpense({ id: 42 }, 'ws_crud'),
        /Mock denial/
    );
    await assert.rejects(
        denied.deleteExpense(42, 'ws_crud'),
        /Mock denial/
    );
    await assert.rejects(
        missing.updateExpense({ id: 42 }, 'ws_crud'),
        /Expense not found/
    );
    await assert.rejects(
        missing.deleteExpense(42, 'ws_crud'),
        /Expense not found/
    );
});

test('audit append inserts one row without syncing prior logs', async () => {
    const { service, calls } = setupStorage({
        data: null, error: null
    });

    await service.appendAuditLog({
        id: 100, expenseId: 42, action: 'MODIFIED'
    }, 'ws_crud');

    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], 'audit_logs');
    assert.equal(calls[0][1], 'insert');
    assert.equal(calls[0][2][0].workspace_id, 'ws_crud');
    assert.equal(calls[0][2][0].expense_id, 42);
});

test('failed expense write does not change UI state or append audit', async () => {
    const alerts = [], stateChanges = [];
    const window = {
        AppServices: {
            storageService: {
                createExpense: async () => { throw Error('Mock write failure'); },
                updateExpense: async () => { throw Error('Mock write failure'); },
                deleteExpense: async () => { throw Error('Mock write failure'); },
                appendAuditLog: async () => stateChanges.push('audit')
            }
        }
    };

    vm.runInNewContext(read('js/hooks/useExpenses.js'), {
        window, alert: message => alerts.push(message)
    });

    const hook = window.AppHooks.useExpenses({
        currentUser: {
            name: 'Tester', role: 'admin', workspaceId: 'ws_crud',
            permissions: { canCreate: true, canEdit: true, canDelete: true }
        },
        setExpenses: () => stateChanges.push('expenses'),
        setAuditLogs: () => stateChanges.push('logs'),
        setEditingExpense: () => stateChanges.push('editing'),
        setActiveCycle: () => stateChanges.push('cycle')
    });

    const expense = {
        id: 42, description: 'Food', amount: 20,
        category: 'Food', date: '2026-12-05'
    };

    assert.equal(await hook.handleAddExpense(expense), false);
    assert.equal(await hook.handleSaveEditedExpense(
        expense, { ...expense, amount: 35 }, 'Correction'
    ), false);
    assert.equal(await hook.handleDeleteExpense(expense), false);
    assert.equal(stateChanges.length, 0);
    assert.equal(alerts.length, 3);
});

test('income create and delete target one record in the active workspace', async () => {
    const { service, calls } = setupStorage({
        data: [{ id: 'inc_42' }],
        error: null
    });

    service.saveActiveSession({
        id: 'test-user', workspaceId: 'ws_income_crud'
    });

    const income = {
        id: 'inc_42',
        source: 'Salary',
        amount: 125.50,
        date: '2026-12-05'
    };

    await service.createIncome(income);

    assert.equal(calls[0][0], 'incomes');
    assert.equal(calls[0][1], 'insert');
    assert.equal(calls[0][2].length, 1);
    assert.equal(calls[0][2][0].id, 'inc_42');
    assert.equal(calls[0][2][0].amount, 125.50);
    assert.equal(calls[0][2][0].workspace_id, 'ws_income_crud');
    assert.equal(writes(calls).length, 1);

    calls.length = 0;
    await service.deleteIncome('inc_42');

    assert.equal(calls[0][1], 'delete');
    assert.ok(calls.some(([, m, k, v]) =>
        m === 'eq' && k === 'id' && v === 'inc_42'));
    assert.ok(calls.some(([, m, k, v]) =>
        m === 'eq' && k === 'workspace_id' && v === 'ws_income_crud'));
    assert.equal(writes(calls).length, 1);
});

test('income CRUD rejects write errors and missing rows', async () => {
    const denied = setupStorage({
        data: null, error: { message: 'Mock denial' }
    }).service;

    const missing = setupStorage({
        data: [], error: null
    }).service;

    await assert.rejects(
        denied.createIncome({ id: 'inc_42' }, 'ws_income'),
        /Mock denial/
    );

    await assert.rejects(
        denied.deleteIncome('inc_42', 'ws_income'),
        /Mock denial/
    );

    await assert.rejects(
        missing.deleteIncome('inc_42', 'ws_income'),
        /Income not found/
    );
});

test('failed income write leaves UI state unchanged', async () => {
    const alerts = [], stateChanges = [];

    const window = {
        AppServices: {
            storageService: {
                createIncome: async () => { throw Error('Mock failure'); },
                deleteIncome: async () => { throw Error('Mock failure'); },
                appendAuditLog: async () => stateChanges.push('audit')
            }
        }
    };

    vm.runInNewContext(read('js/hooks/useIncomes.js'), {
        window, alert: message => alerts.push(message)
    });

    const hook = window.AppHooks.useIncomes({
        currentUser: {
            name: 'Tester', role: 'admin', workspaceId: 'ws_income',
            permissions: { canCreate: true, canDelete: true }
        },
        setIncomes: () => stateChanges.push('incomes'),
        setAuditLogs: () => stateChanges.push('logs'),
        setActiveCycle: () => stateChanges.push('cycle')
    });

    const income = { id: 'inc_42', amount: 100 };

    assert.equal(await hook.handleAddIncome(income), false);
    assert.equal(await hook.handleDeleteIncome(income), false);
    assert.equal(stateChanges.length, 0);
    assert.equal(alerts.length, 2);
});

test('recurring template CRUD targets one workspace and record', async () => {
    const { service, calls } = setupStorage({
        data: [{ id: 'rec_42' }], error: null
    });
    const ws = 'ws_recurring';
    await service.createRecurringTemplate({
        id: 'rec_42', amount: 30, dayOfMonth: 1, isActive: true
    }, ws);
    assert.equal(calls[0][1], 'insert');
    assert.equal(calls[0][2][0].workspace_id, ws);
    assert.equal(writes(calls).length, 1);

    calls.length = 0;
    await service.setRecurringTemplateActive('rec_42', false, ws);
    assert.equal(calls[0][1], 'update');
    assert.equal(calls[0][2].is_active, false);
    assert.ok(calls.some(([, m, k, v]) =>
        m === 'eq' && k === 'id' && v === 'rec_42'));
    assert.ok(calls.some(([, m, k, v]) =>
        m === 'eq' && k === 'workspace_id' && v === ws));

    calls.length = 0;
    await service.deleteRecurringTemplate('rec_42', ws);
    assert.equal(calls[0][1], 'delete');
    assert.ok(calls.some(([, m, k, v]) =>
        m === 'eq' && k === 'id' && v === 'rec_42'));
    assert.ok(calls.some(([, m, k, v]) =>
        m === 'eq' && k === 'workspace_id' && v === ws));
});

test('batch expenses insert only new rows and skip an empty batch', async () => {
    const { service, calls } = setupStorage({
        data: [{ id: 1 }, { id: 2 }], error: null
    });
    const items = [{ id: 1, amount: 10 }, { id: 2, amount: 20 }];
    await service.createExpenses(items, 'ws_recurring');
    assert.equal(calls[0][1], 'insert');
    assert.equal(calls[0][2].length, 2);
    assert.ok(calls[0][2].every(row => row.workspace_id === 'ws_recurring'));
    assert.equal(writes(calls).length, 1);
    calls.length = 0;
    await service.createExpenses([], 'ws_recurring');
    assert.equal(calls.length, 0);
});

test('failed recurring batch rejects without changing UI state', async () => {
    const { service } = setupStorage({
        data: null, error: { message: 'Mock denial' }
    });
    await assert.rejects(service.createExpenses([{ id: 1 }], 'ws_recurring'), /Mock denial/);

    const changes = [];
    const window = {
        AppServices: { storageService: service },
        AppConfig: { formatMonthLabel: month => month }
    };
    vm.runInNewContext(read('js/hooks/useRecurring.js'), {
        window, alert: () => { }
    });
    const hook = window.AppHooks.useRecurring({
        currentUser: {
            name: 'Tester', workspaceId: 'ws_recurring',
            permissions: { canCreate: true }
        },
        recurringTemplates: [{ id: 'rec_1', amount: 10, dayOfMonth: 1, isActive: true }],
        expenses: [],
        setExpenses: () => changes.push('expenses'),
        setAuditLogs: () => changes.push('audit')
    });
    assert.equal(await hook.handleApplyRecurringToCycle('2026-12'), null);
    assert.equal(changes.length, 0);
});

test('category CRUD scopes create and delete to one workspace', async () => {
    const { service, calls } = setupStorage({
        data: [{ name: 'Travel' }], error: null
    });
    await service.createCategory({
        name: 'Travel', budget: 60, color: '#123456'
    }, 'ws_budget');
    assert.equal(calls[0][0], 'categories');
    assert.equal(calls[0][1], 'insert');
    assert.equal(calls[0][2][0].workspace_id, 'ws_budget');
    calls.length = 0;
    await service.deleteCategory('Travel', 'ws_budget');
    assert.equal(calls[0][1], 'delete');
    assert.ok(calls.some(([, m, k, v]) =>
        m === 'eq' && k === 'workspace_id' && v === 'ws_budget'));
    assert.ok(calls.some(([, m, k, v]) =>
        m === 'eq' && k === 'name' && v === 'Travel'));
});

test('monthly budget upsert preserves other cycles and categories', async () => {
    const { service, calls } = setupStorage({ data: null, error: null });
    await service.saveCycleBudgets('2027-01', { Food: 150 }, 'ws_budget');
    assert.equal(calls.length, 1);
    const [table, method, rows, options] = calls[0];
    assert.equal(table, 'monthly_budgets');
    assert.equal(method, 'upsert');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].workspace_id, 'ws_budget');
    assert.equal(rows[0].cycle_key, '2027-01');
    assert.equal(rows[0].category_name, 'Food');
    assert.equal(rows[0].budget_limit, 150);
    assert.equal(options.onConflict, 'workspace_id,cycle_key,category_name');
});

test('monthly budget write errors propagate without deleting data', async () => {
    const { service, calls } = setupStorage({
        data: null, error: { message: 'Mock denial' }
    });
    await assert.rejects(
        service.saveCycleBudgets('2027-01', { Food: 150 }, 'ws_budget'),
        /Mock denial/
    );
    assert.ok(!calls.some(([, method]) => method === 'delete'));
});

test('income source create and rename use scoped insert and RPC', async () => {
    const { service, calls } = setupStorage({
        data: [{ name: 'Bonus' }], error: null
    });
    await service.createIncomeSource('Bonus', 'ws_income');
    assert.equal(calls[0][0], 'income_sources');
    assert.equal(calls[0][1], 'insert');
    assert.equal(calls[0][2][0].workspace_id, 'ws_income');
    calls.length = 0;
    await service.renameIncomeSource('Bonus', 'Gift', 'ws_income');
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], 'rpc');
    assert.equal(calls[0][1], 'rename_income_source');
    assert.equal(calls[0][2].p_workspace_id, 'ws_income');
    assert.equal(calls[0][2].p_old_name, 'Bonus');
    assert.equal(calls[0][2].p_new_name, 'Gift');
});

test('income source deletion checks existing income before deleting', async () => {
    const blocked = setupStorage({ data: [{ id: 42 }], error: null });
    await assert.rejects(blocked.service.deleteIncomeSource('Salary', 'ws_income'),
        /Cannot delete a source with recorded income/);
    assert.ok(!blocked.calls.some(([, m]) => m === 'delete'));

    const { service, calls } = setupStorage({
        data: [{ name: 'Bonus' }], error: null,
        incomeLookup: { data: [], error: null }
    });
    await service.deleteIncomeSource('Bonus', 'ws_income');
    assert.ok(calls.some(([t, m]) => t === 'income_sources' && m === 'delete'));
    assert.ok(calls.some(([t, m, k, v]) =>
        t === 'income_sources' && m === 'eq' && k === 'workspace_id' && v === 'ws_income'));
    assert.ok(calls.some(([t, m, k, v]) =>
        t === 'income_sources' && m === 'eq' && k === 'name' && v === 'Bonus'));
});

test('income source RPC error propagates without fallback bulk writes', async () => {
    const { service, calls } = setupStorage({ data: null, error: { message: 'Mock denial' } });
    await assert.rejects(service.renameIncomeSource('Bonus', 'Gift', 'ws_income'), /Mock denial/);
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], 'rpc');
});

test('creating a user inserts only the new workspace member', async () => {
    const { service, calls } = setupStorage({
        data: [{ id: 'u_new' }], error: null,
        userLookup: { data: [], error: null }
    });
    await service.createUser({
        id: 'u_new', username: 'NEW-USER', name: 'Test User',
        pin: '1234', role: 'editor', permissions: { canDelete: false }
    }, 'ws_users');
    const [write] = writes(calls);
    assert.equal(writes(calls).length, 1);
    assert.equal(write[0], 'app_users');
    assert.equal(write[1], 'insert');
    assert.equal(write[2][0].workspace_id, 'ws_users');
    assert.equal(write[2][0].username, 'new-user');
});

test('duplicate or foreign workspace users are not created', async () => {
    const { service, calls } = setupStorage({
        data: [{ id: 'existing', username: 'taken' }], error: null
    });
    const user = {
        id: 'u_new', username: 'taken', name: 'Test User', pin: '1234'
    };
    await assert.rejects(service.createUser(user, 'ws_users'), /Username already exists/);
    await assert.rejects(service.createUser({
        ...user, workspaceId: 'ws_foreign'
    }, 'ws_users'), /different workspace/);
    assert.equal(writes(calls).length, 0);
});

test('user permission PIN and deletion are scoped to the target', async () => {
    const { service, calls } = setupStorage({
        data: [{ id: 'u_target' }], error: null
    });
    service.saveActiveSession({ id: 'u_admin', workspaceId: 'ws_users' });
    await service.updateUserDeletePermission('u_target', true);
    assert.equal(calls[0][2].can_delete, true);
    assert.ok(!Object.hasOwn(calls[0][2], 'pin'));
    assert.ok(calls.some(([, m, k, v]) => m === 'eq' && k === 'workspace_id' && v === 'ws_users'));
    calls.length = 0;
    await service.updateUserPin('u_target', '0123');
    assert.equal(calls[0][2].pin, '0123');
    assert.equal(calls[0][2].failed_attempts, 0);
    assert.ok(!Object.hasOwn(calls[0][2], 'role'));
    calls.length = 0;
    await assert.rejects(service.deleteUser('u_admin'), /protected or active/);
    await assert.rejects(service.deleteUser('u1'), /protected or active/);
    assert.equal(calls.length, 0);
    await service.deleteUser('u_target');
    assert.equal(calls[0][1], 'delete');
    assert.ok(calls.some(([, m, k, v]) => m === 'eq' && k === 'workspace_id' && v === 'ws_users'));
    assert.ok(calls.some(([, m, k, v]) => m === 'eq' && k === 'id' && v === 'u_target'));
});

test('non-admin cannot change another account PIN', async () => {
    const calls = [];
    const window = {
        AppServices: {
            storageService: {
                updateUserPin: async () => calls.push('write')
            }
        }
    };
    vm.runInNewContext(read('js/hooks/useUsers.js'), { window, alert: () => { } });
    const hook = window.AppHooks.useUsers({
        currentUser: { id: 'u_editor', role: 'editor', workspaceId: 'ws_users' },
        users: [{ id: 'u_other', workspaceId: 'ws_users' }],
        setUsers: () => calls.push('state')
    });
    assert.equal(await hook.handleUpdateUserPin('u_other', '1234'), false);
    assert.equal(calls.length, 0);
});
test('profile update writes name and username only in target workspace', async () => {

  const { service, calls } = setupStorage({
    data: [{ id: 'u_target' }],
    error: null,

    userLookup: {
      data: [],
      error: null
    }
  });

  await service.updateUserProfile(
    'u_target',
    {
      name: ' Updated Name ',
      username: 'NEW-LOGIN',
      pin: '9999',
      role: 'admin'
    },
    'ws_users'
  );

  const [write] = writes(calls);

  assert.equal(writes(calls).length, 1);

  assert.equal(write[1], 'update');

  assert.deepEqual(
    Object.keys(write[2]).sort(),
    ['name', 'username']
  );

  assert.equal(write[2].name, 'Updated Name');

  assert.equal(write[2].username, 'new-login');

  assert.ok(
    calls.some(([, m, k, v]) =>
      m === 'eq' &&
      k === 'workspace_id' &&
      v === 'ws_users'
    )
  );

  assert.ok(
    calls.some(([, m, k, v]) =>
      m === 'eq' &&
      k === 'id' &&
      v === 'u_target'
    )
  );
});


test('profile update rejects duplicate username without writing', async () => {

  const { service, calls } = setupStorage({
    data: [{
      id: 'u_other',
      workspace_id: 'ws_other',
      username: 'taken'
    }],
    error: null
  });

  await assert.rejects(
    service.updateUserProfile(
      'u_target',
      {
        name: 'Test User',
        username: 'taken'
      },
      'ws_users'
    ),
    /Username already exists/
  );

  assert.equal(writes(calls).length, 0);
});
