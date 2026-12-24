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
    onOpenMobileMenu,
    onLogout
  }) {
    const isAdmin = currentUser.role === 'admin';
    const isDark = theme === 'dark';

    return e('header', { className: 'header' },
      // Left side: Mobile Drawer Button + Current Cycle Selector
      e('div', { className: 'header-left' },
        e('button', {
          className: 'mobile-menu-btn',
          onClick: onOpenMobileMenu,
          title: 'Open Navigation Menu'
        }, '☰'),
        e('div', { className: 'cycle-selector-group' },
          e('span', { className: 'cycle-label' }, 'Current Cycle:'),
          e('select', {
            className: 'cycle-select',
            value: activeCycle,
            onChange: (ev) => onSelectCycle(ev.target.value)
          },
            availableCycles.map((cycleKey) =>
              e('option', { key: cycleKey, value: cycleKey }, formatMonthLabel(cycleKey))
            )
          )
        )
      ),

      // Right side: Dark Mode + Current User Name + Switch User
      e('div', { className: 'header-right' },
        e('button', {
          className: 'btn btn-secondary',
          onClick: onToggleTheme,
          title: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'
        }, isDark ? '☀ Light' : '🌙 Dark'),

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
