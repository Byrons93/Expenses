(function () {
  const { useState, useMemo, createElement: e } = React;
  const { CATEGORIES } = window.AppConfig;

  function ExpenseTable({
    expenses,
    currentUser,
    onStartEdit,
    onDeleteExpense,
    onViewItemHistory
  }) {
    const [filterCategory, setFilterCategory] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');

    const canDelete = currentUser.permissions.canDelete;
    const canEdit = currentUser.permissions.canEdit;

    const filteredExpenses = useMemo(() => {
      return expenses.filter((item) => {
        const matchesCat = filterCategory === 'All' || item.category === filterCategory;
        const matchesSearch = item.description.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCat && matchesSearch;
      });
    }, [expenses, filterCategory, searchQuery]);

    return e('section', { className: 'card' },
      e('div', { className: 'section-header' },
        e('h2', { className: 'section-title' }, 'Expense History'),
        e('div', { className: 'filters-bar' },
          e('input', {
            type: 'text',
            placeholder: 'Search description...',
            value: searchQuery,
            onChange: (ev) => setSearchQuery(ev.target.value)
          }),
          e('select', {
            value: filterCategory,
            onChange: (ev) => setFilterCategory(ev.target.value)
          },
            e('option', { value: 'All' }, 'All Categories'),
            CATEGORIES.map((cat) => e('option', { key: cat, value: cat }, cat))
          )
        )
      ),
      e('div', { className: 'table-wrapper' },
        e('table', null,
          e('thead', null,
            e('tr', null,
              e('th', null, 'Date'),
              e('th', null, 'Description'),
              e('th', null, 'Category'),
              e('th', null, 'Created / Modified By'),
              e('th', { className: 'text-right' }, 'Amount'),
              e('th', { className: 'text-center' }, 'Actions')
            )
          ),
          e('tbody', null,
            filteredExpenses.length === 0
              ? e('tr', null,
                  e('td', {
                    colSpan: 6,
                    className: 'text-center',
                    style: { color: 'var(--text-muted)', padding: '24px' }
                  }, 'No expenses found. Add one above!')
                )
              : filteredExpenses.map((item) =>
                  e('tr', { key: item.id },
                    e('td', null, item.date),
                    e('td', null,
                      e('strong', null, item.description),
                      item.updatedAt
                        ? e('span', {
                            className: 'edited-tag',
                            style: { cursor: 'pointer' },
                            title: 'Click to view item edit history',
                            onClick: () => onViewItemHistory(item.id)
                          }, 'Edited')
                        : null
                    ),
                    e('td', null, e('span', { className: 'category-pill' }, item.category)),
                    e('td', { style: { fontSize: '0.82rem', color: 'var(--text-muted)' } },
                      e('div', null, `By: ${item.createdBy || 'System'}`),
                      item.updatedBy
                        ? e('div', { style: { color: 'var(--warning)' } }, `Mod: ${item.updatedBy}`)
                        : null
                    ),
                    e('td', { className: 'text-right' }, e('strong', null, `$${item.amount.toFixed(2)}`)),
                    e('td', { className: 'text-center' },
                      e('div', { className: 'action-group' },
                        canEdit
                          ? e('button', {
                              className: 'btn btn-ghost',
                              onClick: () => onStartEdit(item)
                            }, 'Edit')
                          : null,
                        e('button', {
                          className: 'btn btn-danger',
                          disabled: !canDelete,
                          title: canDelete
                            ? 'Delete record'
                            : 'Permission Denied: Only Admin can delete expenses',
                          onClick: () => canDelete && onDeleteExpense(item)
                        }, canDelete ? 'Delete' : 'Locked')
                      )
                    )
                  )
                )
          )
        )
      )
    );
  }

  window.AppComponents.ExpenseTable = ExpenseTable;
})();
