(function () {
  const { useState, createElement: e } = React;

  function BackupModal({
    currentUser,
    expenses,
    incomes,
    monthlyBudgets,
    categories,
    incomeSources,
    users,
    recurringTemplates,
    auditLogs,
    onRestoreBackup,
    onSeedDemoData,
    onFactoryReset,
    onClose
  }) {
    const isAdmin = currentUser && currentUser.role === 'admin';
    const [selectedFile, setSelectedFile] = useState(null);
    const [parsedPreview, setParsedPreview] = useState(null);
    const [statusMsg, setStatusMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [isBusy, setIsBusy] = useState(false);

    const [showResetZone, setShowResetZone] = useState(false);
    const [resetPin, setResetPin] = useState('');
    const [resetConfirmText, setResetConfirmText] = useState('');

    const safeIncomes = incomes || [];
    const safeIncomeSources = incomeSources || [];

    const handleDownloadBackup = () => {
      const backupPayload = {
        appVersion: '2.1',
        exportedAt: new Date().toISOString(),
        exportedBy: currentUser ? currentUser.name : 'System',
        data: {
          expenses,
          incomes: safeIncomes,
          monthlyBudgets,
          categories,
          incomeSources: safeIncomeSources,
          users,
          recurringTemplates,
          auditLogs
        }
      };

      const jsonString = JSON.stringify(backupPayload, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);

      const dateTag = new Date().toISOString().slice(0, 10);
      const link = document.createElement('a');
      link.href = url;
      link.download = `expense-tracker-backup-${dateTag}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setStatusMsg('Full JSON backup downloaded successfully.');
      setErrorMsg('');
    };

    const handleFileChange = (ev) => {
      const file = ev.target.files[0];
      setSelectedFile(file || null);
      setParsedPreview(null);
      setErrorMsg('');
      setStatusMsg('');

      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target.result);
          const payload = parsed.data ? parsed.data : parsed;

          if (!Array.isArray(payload.expenses) || typeof payload.monthlyBudgets !== 'object') {
            setErrorMsg('Invalid backup file structure. Missing expenses or budgets.');
            return;
          }

          setParsedPreview({
            exportedAt: parsed.exportedAt || 'Unknown date',
            exportedBy: parsed.exportedBy || 'Unknown user',
            expensesCount: payload.expenses.length,
            incomesCount: Array.isArray(payload.incomes) ? payload.incomes.length : 0,
            cyclesCount: Object.keys(payload.monthlyBudgets || {}).length,
            categoriesCount: Array.isArray(payload.categories) ? payload.categories.length : 0,
            recurringCount: Array.isArray(payload.recurringTemplates) ? payload.recurringTemplates.length : 0,
            rawPayload: payload
          });
        } catch (err) {
          setErrorMsg('Could not parse JSON file. Please select a valid backup file.');
        }
      };
      reader.readAsText(file);
    };

    const handleConfirmRestore = async () => {
      if (!isAdmin || !parsedPreview) return;
      setIsBusy(true);
      await onRestoreBackup(parsedPreview.rawPayload, selectedFile ? selectedFile.name : 'backup.json');
      setIsBusy(false);
      setStatusMsg(`Backup restored! Loaded ${parsedPreview.expensesCount} expenses and ${parsedPreview.incomesCount} incomes.`);
      setParsedPreview(null);
      setSelectedFile(null);
    };

    const handleGenerateDemo = async () => {
      if (!isAdmin || !onSeedDemoData) return;
      setIsBusy(true);
      const addedCount = await onSeedDemoData();
      setIsBusy(false);
      setErrorMsg('');
      setStatusMsg(`Generated ${addedCount} realistic sample expenses across the last 6 months.`);
    };
    const handleConfirmFactoryReset = async (ev) => {
      ev.preventDefault();
      setErrorMsg('');
      setStatusMsg('');

      if (!isAdmin) {
        setErrorMsg('Access Denied: Only Administrators can reset the database.');
        return;
      }

      if (resetPin !== currentUser.pin) {
        setErrorMsg('Incorrect Administrator PIN.');
        return;
      }

      if (resetConfirmText.trim().toUpperCase() !== 'RESET') {
        setErrorMsg('Type RESET in uppercase to confirm wiping the database.');
        return;
      }

      setIsBusy(true);
      await onFactoryReset();
      setIsBusy(false);
      setResetPin('');
      setResetConfirmText('');
      setShowResetZone(false);
      setStatusMsg('Database wiped to clean installation defaults.');
    };

    return e('div', {
      className: 'modal-backdrop',
      onClick: (ev) => { if (ev.target === ev.currentTarget && !isBusy) onClose(); }
    },
      e('div', { className: 'modal-card', style: { maxWidth: '580px' } },
        e('div', { className: 'section-header' },
          e('h2', { className: 'section-title' }, 'Security Backup & Data Tools'),
          e('button', { type: 'button', className: 'btn btn-ghost', disabled: isBusy, onClick: onClose }, 'Close')
        ),

        statusMsg ? e('div', { className: 'success-text', style: { marginBottom: '12px', fontWeight: '600' } }, statusMsg) : null,
        errorMsg ? e('div', { className: 'error-text', style: { marginBottom: '12px', fontWeight: '600' } }, errorMsg) : null,

        // Section 1: Export Full Backup
        e('div', { className: 'budget-item', style: { marginBottom: '14px' } },
          e('div', { style: { fontWeight: '700', marginBottom: '4px' } }, '1. Export Full Backup (JSON)'),
          e('p', { style: { fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '10px' } },
            `Download a complete snapshot (${expenses.length} expenses, ${safeIncomes.length} incomes, ${categories.length} categories, ${recurringTemplates.length} recurring rules, ${users.length} users, and ${auditLogs.length} audit logs).`
          ),
          e('button', {
            type: 'button',
            className: 'btn btn-primary',
            disabled: isBusy,
            onClick: handleDownloadBackup
          }, '⬇ Download JSON Backup')
        ),

        // Section 2: Restore from Backup File
        e('div', { className: 'budget-item', style: { marginBottom: '14px' } },
          e('div', { style: { fontWeight: '700', marginBottom: '4px' } }, '2. Restore from Backup File'),
          !isAdmin
            ? e('p', { style: { fontSize: '0.84rem', color: 'var(--text-muted)' } },
                'Only an Administrator can overwrite system data from a backup file.'
              )
            : e('div', { className: 'form-stack', style: { gap: '10px' } },
                e('p', { style: { fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 } },
                  'Select a previously exported .json backup file to restore your records.'
                ),
                e('input', {
                  type: 'file',
                  accept: '.json,application/json',
                  disabled: isBusy,
                  onChange: handleFileChange
                }),
                parsedPreview
                  ? e('div', {
                      style: {
                        padding: '10px',
                        borderRadius: '8px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border)',
                        fontSize: '0.82rem'
                      }
                    },
                      e('div', null, e('strong', null, 'Backup Preview: '), `${parsedPreview.expensesCount} expenses, ${parsedPreview.incomesCount} incomes, ${parsedPreview.cyclesCount} monthly cycles.`),
                      e('div', { style: { color: 'var(--text-muted)', marginBottom: '8px' } }, `Exported: ${parsedPreview.exportedAt}`),
                      e('button', {
                        type: 'button',
                        className: 'btn btn-danger',
                        disabled: isBusy,
                        onClick: handleConfirmRestore
                      }, isBusy ? 'Restoring...' : '⚠ Overwrite & Restore Now')
                    )
                  : null
              )
        ),
        // Section 3: 6-Month Sample Data Generator (Admin Only)
        isAdmin
          ? e('div', { className: 'budget-item', style: { marginBottom: '14px' } },
              e('div', { style: { fontWeight: '700', marginBottom: '4px' } }, '3. 6-Month Sample Data Generator (Admin Only)'),
              e('p', { style: { fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '10px' } },
                'Populate the last 6 monthly cycles with realistic expenses and incomes to test Month Comparison and Annual Reports. Your manual expenses are preserved.'
              ),
              e('button', {
                type: 'button',
                className: 'btn btn-ghost',
                style: { border: '1px solid var(--border)' },
                disabled: isBusy,
                onClick: handleGenerateDemo
              }, isBusy ? 'Working...' : '✓ Load 6-Month Sample Data')
            )
          : null,

        // Section 4: Danger Zone — Factory Reset Database (Admin Only)
        isAdmin
          ? e('div', {
              className: 'budget-item',
              style: {
                borderColor: 'var(--danger)',
                background: 'rgba(220, 38, 38, 0.04)'
              }
            },
              e('div', { style: { fontWeight: '700', color: 'var(--danger)', marginBottom: '4px' } },
                '4. Danger Zone — Factory Reset Database (Admin Only)'
              ),
              e('p', { style: { fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '10px' } },
                'Permanently wipes all expenses, incomes, custom categories, recurring rules, audit logs, and extra users from Supabase, leaving a clean initial installation.'
              ),

              !showResetZone
                ? e('button', {
                    type: 'button',
                    className: 'btn btn-danger',
                    disabled: isBusy,
                    onClick: () => { setShowResetZone(true); setErrorMsg(''); setStatusMsg(''); }
                  }, '🗑️ Wipe Database to Clean State...')
                : e('form', {
                    onSubmit: handleConfirmFactoryReset,
                    className: 'form-stack',
                    style: {
                      gap: '10px',
                      padding: '12px',
                      borderRadius: '8px',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--danger)'
                    }
                  },
                    e('div', { style: { fontSize: '0.8rem', fontWeight: '600', color: 'var(--danger)' } },
                      'Warning: This action cannot be undone. Export a JSON backup first if you want to keep your records.'
                    ),
                    e('div', { className: 'form-grid', style: { gridTemplateColumns: '1fr 1fr', gap: '8px' } },
                      e('div', null,
                        e('label', null, 'Admin PIN'),
                        e('input', {
                          type: 'password',
                          placeholder: 'Enter your PIN',
                          value: resetPin,
                          onChange: (ev) => setResetPin(ev.target.value),
                          required: true
                        })
                      ),
                      e('div', null,
                        e('label', null, 'Type RESET to confirm'),
                        e('input', {
                          type: 'text',
                          placeholder: 'RESET',
                          value: resetConfirmText,
                          onChange: (ev) => setResetConfirmText(ev.target.value),
                          required: true
                        })
                      )
                    ),
                    e('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '8px' } },
                      e('button', {
                        type: 'button',
                        className: 'btn btn-ghost',
                        disabled: isBusy,
                        onClick: () => { setShowResetZone(false); setResetPin(''); setResetConfirmText(''); }
                      }, 'Cancel'),
                      e('button', {
                        type: 'submit',
                        className: 'btn btn-danger',
                        disabled: isBusy
                      }, isBusy ? 'Wiping Database...' : 'Confirm Permanent Wipe')
                    )
                  )
            )
          : null
      )
    );
  }

  window.AppComponents.BackupModal = BackupModal;
})();
