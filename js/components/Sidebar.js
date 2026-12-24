(function () {
  const e = React.createElement;

  function Sidebar({
    currentUser,
    activeView,
    onSelectView,
    lockedUsersCount,
    recurringCount,
    auditCount,
    isMobileOpen,
    onCloseMobile,
    onOpenNewCycle,
    onOpenRecurring,
    onOpenAuditLog,
    onOpenBackup,
    onOpenChangePin,
    onOpenManageUsers
  }) {
    const isAdmin = currentUser.role === 'admin';

    const handleViewClick = (viewKey) => {
      if (onCloseMobile) onCloseMobile();
      onSelectView(viewKey);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleModalClick = (callback) => {
      if (onCloseMobile) onCloseMobile();
      callback();
    };

    return e(React.Fragment, null,
      isMobileOpen
        ? e('div', { className: 'sidebar-backdrop', onClick: onCloseMobile })
        : null,

      e('aside', { className: `sidebar ${isMobileOpen ? 'open' : ''}` },
        e('div', { className: 'sidebar-brand' },
          e('h2', null, 'Finance Tracker'),
          isMobileOpen
            ? e('button', {
                className: 'btn btn-ghost',
                onClick: onCloseMobile,
                style: { fontSize: '1.1rem' }
              }, '×')
            : null
        ),

        e('nav', { className: 'sidebar-nav' },
          // Section 1: Main Analytics Views
          e('div', { className: 'sidebar-section-label' }, 'Analytics & Reports'),
          e('button', {
            className: `sidebar-item ${activeView === 'dashboard' ? 'active' : ''}`,
            onClick: () => handleViewClick('dashboard')
          },
            e('span', { className: 'sidebar-item-left' },
              e('span', null, '📊'),
              e('span', null, 'Dashboard')
            )
          ),
          e('button', {
            className: `sidebar-item ${activeView === 'comparison' ? 'active' : ''}`,
            onClick: () => handleViewClick('comparison')
          },
            e('span', { className: 'sidebar-item-left' },
              e('span', null, '⚖️'),
              e('span', null, 'Month Comparison')
            )
          ),
          e('button', {
            className: `sidebar-item ${activeView === 'annual' ? 'active' : ''}`,
            onClick: () => handleViewClick('annual')
          },
            e('span', { className: 'sidebar-item-left' },
              e('span', null, '📈'),
              e('span', null, 'Annual Report')
            )
          ),
          e('button', {
            className: `sidebar-item ${activeView === 'print' ? 'active' : ''}`,
            onClick: () => handleViewClick('print')
          },
            e('span', { className: 'sidebar-item-left' },
              e('span', null, '🖨️'),
              e('span', null, 'Print Report')
            )
          ),

          // Section 2: Cycle, Recurring, Audit & Data Backup
          e('div', { className: 'sidebar-section-label' }, 'Cycle & Data'),
          e('button', {
            className: 'sidebar-item',
            onClick: () => handleModalClick(onOpenNewCycle)
          },
            e('span', { className: 'sidebar-item-left' },
              e('span', null, '📅'),
              e('span', null, 'Start New Month')
            )
          ),
          e('button', {
            className: 'sidebar-item',
            onClick: () => handleModalClick(onOpenRecurring)
          },
            e('span', { className: 'sidebar-item-left' },
              e('span', null, '🔁'),
              e('span', null, 'Recurring Expenses')
            ),
            e('span', { className: 'sidebar-badge' }, recurringCount)
          ),
          e('button', {
            className: 'sidebar-item',
            onClick: () => handleModalClick(onOpenAuditLog)
          },
            e('span', { className: 'sidebar-item-left' },
              e('span', null, '📜'),
              e('span', null, 'Audit History')
            ),
            e('span', { className: 'sidebar-badge' }, auditCount)
          ),
          e('button', {
            className: 'sidebar-item',
            onClick: () => handleModalClick(onOpenBackup)
          },
            e('span', { className: 'sidebar-item-left' },
              e('span', null, '💾'),
              e('span', null, 'Backup & Restore')
            )
          ),

          // Section 3: Account & Security
          e('div', { className: 'sidebar-section-label' }, 'Account & Security'),
          e('button', {
            className: 'sidebar-item',
            onClick: () => handleModalClick(onOpenChangePin)
          },
            e('span', { className: 'sidebar-item-left' },
              e('span', null, '🔑'),
              e('span', null, 'Change PIN')
            )
          ),
          isAdmin
            ? e('button', {
                className: 'sidebar-item',
                onClick: () => handleModalClick(onOpenManageUsers)
              },
                e('span', { className: 'sidebar-item-left' },
                  e('span', null, '👥'),
                  e('span', null, 'Manage Users')
                ),
                lockedUsersCount > 0
                  ? e('span', {
                      className: 'sidebar-badge',
                      style: { background: '#fee2e2', color: '#b91c1c', borderColor: '#fca5a5' },
                      title: `${lockedUsersCount} locked account(s)`
                    }, `${lockedUsersCount} 🔒`)
                  : null
              )
            : null
        )
      )
    );
  }

  window.AppComponents.Sidebar = Sidebar;
})();
