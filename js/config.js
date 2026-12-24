// Shared configuration, roles, permissions, and default accounts
window.AppConfig = {
  DEFAULT_BUDGETS: {
    Food: 400,
    Transport: 150,
    Utilities: 200,
    Entertainment: 100
  },
  CATEGORY_COLORS: {
    Food: '#4f46e5',          // Indigo
    Transport: '#0ea5e9',     // Sky Blue
    Utilities: '#f59e0b',     // Amber
    Entertainment: '#10b981'  // Emerald
  },
  // Predefined users with role-based permissions
  USERS: [
    {
      id: 'u1',
      username: 'admin',
      pin: '3702',
      name: 'Administrator',
      role: 'admin',
      permissions: {
        canCreate: true,
        canEdit: true,
        canDelete: true,
        canEditBudgets: true
      }
    },
    {
      id: 'u2',
      username: 'analyst',
      pin: '0000',
      name: 'Finance Analyst',
      role: 'editor',
      permissions: {
        canCreate: true,
        canEdit: true,
        canDelete: false, // Restricted: cannot delete expenses
        canEditBudgets: false
      }
    }
  ]
};

window.AppConfig.CATEGORIES = Object.keys(window.AppConfig.DEFAULT_BUDGETS);
window.AppComponents = {};