(function () {
  const e = React.createElement;

  function Header({
    currentUser,
    theme,
    onToggleTheme,
    auditCount,
    onOpenAuditLog,
    onOpenChangePin,
    onOpenManageUsers,
    onLogout
  }) {
    const isAdmin = currentUser.role === 'admin';
    const isDark = theme === 'dark';

    return e('header', { className: 'header' },
      e('div', null,
        e('h1', null, 'Expense & Budget Tracker'),
        e('p', { style: { color: 'var(--text-muted)', fontSize: '0.9rem' } },
          'Role-Based Access & Modification Audit Trail'
        )
      ),
      e('div', { className: 'header-actions' },
        e('button', {
          className: 'btn btn-secondary',
          onClick: onToggleTheme,
          title: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'
        }, isDark ? '☀ Light Mode' : '🌙 Dark Mode'),
        isAdmin
          ? e('button', {
              className: 'btn btn-primary',
              onClick: onOpenManageUsers
            }, 'Manage Users')
          : null,
        e('button', {
          className: 'btn btn-secondary',
          onClick: onOpenAuditLog
        }, `Audit History (${auditCount})`),
        e('button', {
          className: 'btn btn-secondary',
          onClick: onOpenChangePin
        }, 'Change PIN'),
        e('div', { className: 'user-pill' },
          e('strong', null, currentUser.name),
          e('span', {
            className: `role-badge ${isAdmin ? 'role-admin' : 'role-editor'}`
          }, currentUser.role)
        ),
        e('button', {
          className: 'btn btn-ghost',
          onClick: onLogout
        }, 'Switch User')
      )
    );
  }

  window.AppComponents.Header = Header;
})();