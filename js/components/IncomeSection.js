(function () {
  const { useState, useEffect, createElement: e } = React;
  const { sanitizeDecimalInput, formatMonthLabel } = window.AppConfig;

  function IncomeSection({
    currentUser,
    activeCycle,
    incomes,
    incomeSources,
    onAddIncome,
    onDeleteIncome,
    onAddIncomeSource,
    onRenameIncomeSource,
    onDeleteIncomeSource
  }) {
    const [source, setSource] = useState(incomeSources[0] || 'Salary');
    const [description, setDescription] = useState('');
    const [amount, setAmount] = useState('');
    const [date, setDate] = useState(() => {
      const today = new Date().toISOString().split('T')[0];
      return today.startsWith(activeCycle) ? today : `${activeCycle}-01`;
    });
    const [error, setError] = useState('');

    // Manage income source types state
    const [isManagingSources, setIsManagingSources] = useState(false);
    const [newSourceName, setNewSourceName] = useState('');
    const [editingSourceOld, setEditingSourceOld] = useState(null);
    const [editingSourceNew, setEditingSourceNew] = useState('');

    useEffect(() => {
      if (incomeSources.length > 0 && !incomeSources.includes(source)) {
        setSource(incomeSources[0]);
      }
    }, [incomeSources, source]);

    useEffect(() => {
      const today = new Date().toISOString().split('T')[0];
      setDate(today.startsWith(activeCycle) ? today : `${activeCycle}-01`);
    }, [activeCycle]);

    const canCreate = currentUser && currentUser.permissions && currentUser.permissions.canCreate;
    const canDelete = currentUser && currentUser.permissions && currentUser.permissions.canDelete;
    const canEditSources = currentUser && currentUser.permissions && currentUser.permissions.canEditBudgets;

    const handleSubmit = (event) => {
      event.preventDefault();
      setError('');

      const cleanDesc = description.trim() || source;
      const numericAmount = parseFloat(amount);

      if (!amount || isNaN(numericAmount) || numericAmount <= 0) {
        setError('Please enter a valid positive income amount.');
        return;
      }

      onAddIncome({
        id: 'inc_' + Date.now(),
        source,
        description: cleanDesc,
        amount: Math.round(numericAmount * 100) / 100,
        date,
        createdBy: currentUser.name
      });

      setDescription('');
      setAmount('');
    };

    const handleCreateSource = (event) => {
      event.preventDefault();
      setError('');
      const cleanName = newSourceName.trim();
      if (!cleanName) return;

      const exists = incomeSources.some((s) => s.toLowerCase() === cleanName.toLowerCase());
      if (exists) {
        setError(`Income type "${cleanName}" already exists.`);
        return;
      }

      onAddIncomeSource(cleanName);
      setNewSourceName('');
    };

    const handleStartRename = (oldName) => {
      setError('');
      setEditingSourceOld(oldName);
      setEditingSourceNew(oldName);
    };

    const handleConfirmRename = (oldName) => {
      setError('');
      const cleanNew = editingSourceNew.trim();
      if (!cleanNew || cleanNew === oldName) {
        setEditingSourceOld(null);
        return;
      }

      const duplicate = incomeSources.some(
        (s) => s.toLowerCase() === cleanNew.toLowerCase() && s !== oldName
      );
      if (duplicate) {
        setError(`Another income type named "${cleanNew}" already exists.`);
        return;
      }

      onRenameIncomeSource(oldName, cleanNew);
      setEditingSourceOld(null);
    };

    const totalCycleIncome = incomes.reduce((sum, item) => sum + item.amount, 0);
    return e('section', { className: 'card' },
      e('div', { className: 'section-header' },
        e('div', null,
          e('h2', { className: 'section-title' }, `Income & Cash Inflows — ${formatMonthLabel(activeCycle)}`),
          e('p', { style: { fontSize: '0.82rem', color: 'var(--text-muted)' } },
            `Total Recorded Income: $${totalCycleIncome.toFixed(2)}`
          )
        ),
        canEditSources
          ? e('button', {
              type: 'button',
              className: 'btn btn-ghost',
              onClick: () => {
                setIsManagingSources(!isManagingSources);
                setEditingSourceOld(null);
                setError('');
              }
            }, isManagingSources ? 'Done Managing Types' : '+ Manage Income Types')
          : null
      ),

      // Manage Income Types Panel (Create, Rename, Delete)
      isManagingSources && canEditSources
        ? e('div', {
            style: {
              padding: '14px',
              marginBottom: '16px',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              background: 'var(--bg-subtle)'
            }
          },
            e('strong', { style: { display: 'block', fontSize: '0.88rem', marginBottom: '10px' } },
              'Customize Income Types'
            ),
            e('form', {
              onSubmit: handleCreateSource,
              style: { display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }
            },
              e('input', {
                type: 'text',
                placeholder: 'New income type (e.g., Dividends, Rental)',
                value: newSourceName,
                onChange: (ev) => setNewSourceName(ev.target.value),
                style: { maxWidth: '280px' },
                required: true
              }),
              e('button', { type: 'submit', className: 'btn btn-primary' }, '+ Add Type')
            ),

            e('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px' } },
              incomeSources.map((srcName) =>
                e('div', {
                  key: srcName,
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-card)',
                    fontSize: '0.85rem'
                  }
                },
                  editingSourceOld === srcName
                    ? e(React.Fragment, null,
                        e('input', {
                          type: 'text',
                          value: editingSourceNew,
                          onChange: (ev) => setEditingSourceNew(ev.target.value),
                          style: { width: '130px', padding: '3px 6px', fontSize: '0.82rem' }
                        }),
                        e('button', {
                          type: 'button',
                          className: 'btn btn-primary',
                          style: { padding: '3px 8px', fontSize: '0.75rem' },
                          onClick: () => handleConfirmRename(srcName)
                        }, 'Save'),
                        e('button', {
                          type: 'button',
                          className: 'btn btn-ghost',
                          style: { padding: '3px 6px', fontSize: '0.75rem' },
                          onClick: () => setEditingSourceOld(null)
                        }, 'Cancel')
                      )
                    : e(React.Fragment, null,
                        e('strong', null, srcName),
                        e('button', {
                          type: 'button',
                          className: 'btn btn-ghost',
                          style: { padding: '2px 6px', fontSize: '0.75rem' },
                          title: 'Rename income type',
                          onClick: () => handleStartRename(srcName)
                        }, 'Edit'),
                        incomeSources.length > 1
                          ? e('button', {
                              type: 'button',
                              className: 'btn btn-danger',
                              style: { padding: '2px 6px', fontSize: '0.75rem' },
                              title: 'Remove income type',
                              onClick: () => onDeleteIncomeSource(srcName)
                            }, '×')
                          : null
                      )
                )
              )
            )
          )
        : null,
      // Add Income Entry Form
      canCreate
        ? e('form', {
            className: 'expense-form',
            onSubmit: handleSubmit,
            style: { marginBottom: '16px' }
          },
            e('select', {
              value: source,
              onChange: (ev) => setSource(ev.target.value)
            },
              incomeSources.map((src) => e('option', { key: src, value: src }, src))
            ),
            e('input', {
              type: 'text',
              placeholder: 'Note (e.g., Monthly Paycheck)',
              value: description,
              onChange: (ev) => setDescription(ev.target.value)
            }),
            e('input', {
              type: 'text',
              inputMode: 'decimal',
              placeholder: 'Amount ($)',
              value: amount,
              onChange: (ev) => setAmount(sanitizeDecimalInput(ev.target.value)),
              required: true
            }),
            e('input', {
              type: 'date',
              value: date,
              onChange: (ev) => setDate(ev.target.value),
              required: true
            }),
            e('button', {
              type: 'submit',
              className: 'btn btn-primary',
              style: { backgroundColor: 'var(--success)' }
            }, '+ Add Income')
          )
        : null,

      error ? e('div', { className: 'error-banner', style: { marginBottom: '12px' } }, error) : null,

      incomes.length > 0
        ? e('div', { className: 'table-wrapper' },
            e('table', { style: { minWidth: '480px' } },
              e('thead', null,
                e('tr', null,
                  e('th', null, 'Date'),
                  e('th', null, 'Type'),
                  e('th', null, 'Description'),
                  e('th', null, 'Recorded By'),
                  e('th', { className: 'text-right' }, 'Amount'),
                  e('th', { className: 'text-center' }, 'Action')
                )
              ),
              e('tbody', null,
                incomes.map((item) =>
                  e('tr', { key: item.id },
                    e('td', null, item.date),
                    e('td', null, e('span', { className: 'category-pill' }, item.source)),
                    e('td', null, e('strong', null, item.description)),
                    e('td', null, item.createdBy || '-'),
                    e('td', {
                      className: 'text-right',
                      style: { color: 'var(--success)', fontWeight: '700' }
                    }, `+$${item.amount.toFixed(2)}`),
                    e('td', { className: 'text-center' },
                      canDelete
                        ? e('button', {
                            type: 'button',
                            className: 'btn btn-danger',
                            onClick: () => onDeleteIncome(item)
                          }, 'Delete')
                        : e('span', { className: 'locked-badge' }, 'Locked')
                    )
                  )
                )
              )
            )
          )
        : e('p', { style: { fontSize: '0.85rem', color: 'var(--text-muted)' } },
            'No income recorded for this cycle yet. Add your salary or inflows above to calculate real Net Cash Flow.'
          )
    );
  }

  window.AppComponents.IncomeSection = IncomeSection;
})();
