
(function () {

  // ==========================================
  // USER MAPPERS
  // ==========================================

  const mapUserFromDb = (row) => ({
    id: row.id,
    workspaceId: row.workspace_id || 'ws_default',
    username: row.username,
    pin: row.pin == null ? null : String(row.pin),
    name: row.name,
    role: row.role,
    failedAttempts: row.failed_attempts || 0,
    isLocked: Boolean(row.is_locked),

    permissions: {
      canCreate: true,
      canEdit: true,
      canDelete: Boolean(row.can_delete),
      canEditBudgets: Boolean(row.can_edit_budgets)
    }
  });

  const mapUserToDb = (u, wsId) => ({
    id: u.id,
    workspace_id: u.workspaceId || wsId,
    username: u.username,
    pin: u.pin,
    name: u.name,
    role: u.role,

    can_delete: Boolean(
      u.permissions && u.permissions.canDelete
    ),

    can_edit_budgets: Boolean(
      u.permissions && u.permissions.canEditBudgets
    ),

    failed_attempts: u.failedAttempts || 0,
    is_locked: Boolean(u.isLocked)
  });

  // ==========================================
  // EXPENSE MAPPERS
  // ==========================================

  const mapExpenseFromDb = (row) => ({
    id: Number(row.id),
    recurringId: row.recurring_id || undefined,
    description: row.description,
    amount: Number(row.amount),
    category: row.category,
    date: row.expense_date,
    createdBy: row.created_by,
    updatedBy: row.updated_by || undefined,
    updatedAt: row.updated_at || undefined
  });

  const mapExpenseToDb = (e, wsId) => ({
    id: Number(e.id),
    workspace_id: wsId,
    recurring_id: e.recurringId || null,
    description: e.description,
    amount: Number(e.amount),
    category: e.category,
    expense_date: e.date,
    created_by: e.createdBy || 'System',
    updated_by: e.updatedBy || null,
    updated_at: e.updatedAt || null
  });

  // ==========================================
  // INCOME MAPPERS
  // ==========================================

  const mapIncomeFromDb = (row) => ({
    id: row.id,
    source: row.source,
    description: row.description,
    amount: Number(row.amount),
    date: row.income_date,
    createdBy: row.created_by
  });

  const mapIncomeToDb = (i, wsId) => ({
    id: String(i.id),
    workspace_id: wsId,
    source: i.source,
    description: i.description,
    amount: Number(i.amount),
    income_date: i.date,
    created_by: i.createdBy || 'System'
  });

  // ==========================================
  // RECURRING EXPENSE MAPPERS
  // ==========================================

  const mapRecurringFromDb = (row) => ({
    id: row.id,
    description: row.description,
    amount: Number(row.amount),
    category: row.category,
    dayOfMonth: Number(row.day_of_month),
    isActive: Boolean(row.is_active),
    createdBy: row.created_by
  });

  const mapRecurringToDb = (r, wsId) => ({
    id: String(r.id),
    workspace_id: wsId,
    description: r.description,
    amount: Number(r.amount),
    category: r.category,
    day_of_month: Number(r.dayOfMonth),
    is_active: Boolean(r.isActive),
    created_by: r.createdBy || 'System'
  });

  // ==========================================
  // AUDIT LOG MAPPERS
  // ==========================================

  const mapAuditFromDb = (row) => ({
    id: Number(row.id),

    expenseId: row.expense_id
      ? Number(row.expense_id)
      : null,

    action: row.action,
    userName: row.user_name,
    userRole: row.user_role,
    timestamp: row.timestamp,

    changes: Array.isArray(row.changes)
      ? row.changes
      : [],

    reason: row.reason || ''
  });

  const mapAuditToDb = (a, wsId) => ({
    id: Number(a.id),
    workspace_id: wsId,

    expense_id: a.expenseId
      ? Number(a.expenseId)
      : null,

    action: a.action,
    user_name: a.userName,
    user_role: a.userRole,
    timestamp: a.timestamp,
    changes: a.changes || [],
    reason: a.reason || null
  });

  // ==========================================
  // EXPORT DATA MAPPERS
  // ==========================================

  window.AppServices = window.AppServices || {};

  window.AppServices.dataMappers = {
    mapUserFromDb,
    mapUserToDb,
    mapExpenseFromDb,
    mapExpenseToDb,
    mapIncomeFromDb,
    mapIncomeToDb,
    mapRecurringFromDb,
    mapRecurringToDb,
    mapAuditFromDb,
    mapAuditToDb
  };

})();
