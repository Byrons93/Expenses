(function () {
  const e = React.createElement;
  const { formatMonthLabel } = window.AppConfig;

  function Header({
    currentUser,
    theme,
    onToggleTheme,
    availableCycles,
    activeCycle,
    onSelectCycle,
    onOpenNewCycle,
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
        e('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', marginTop: '6px' } },
          e('span', { style: { color: 'var(--text-muted)', fontSize: '0.88rem', fontWeight: '600' } },
            'Active Cycle:'
          ),
          e('select', {
            value: activeCycle,
            onChange: (ev) => onSelectCycle(ev.target.value),
            style: { width: 'auto', padding: '5px 10px', fontSize: '0.88rem', fontWeight: '600' }
          },
            availableCycles.map((cycleKey) =>
              e('option', { key: cycleKey, value: cycleKey }, formatMonthLabel(cycleKey))
            )
          ),
          e('button', {
            className: 'btn btn-primary',
            style: { padding: '6px 12px', fontSize: '0.82rem' },
            onClick: onOpenNewCycle
          }, '+ Start New Month')
        )
      ),
      e('div', { className: 'header-actions' },
        e('button', {
          className: 'btn btn-secondary',
          onClick: onToggleTheme,
          title: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'
        }, isDark ? '☀ Light' : '🌙 Dark'),
        isAdmin
          ? e('button', {
              className: 'btn btn-secondary',
              onClick: onOpenManageUsers
            }, 'Manage Users')
          : null,
        e('button', {
          className: 'btn btn-secondary',
          onClick: onOpenAuditLog
        }, `Audit (${auditCount})`),
        e('button', {
          className: 'btn btn-secondary',
          onClick: onOpenChangePin
        }, 'PIN'),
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
