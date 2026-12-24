(function () {
  const { useState, createElement: e } = React;

  function BackupModal({
    currentUser,
    expenses,
    monthlyBudgets,
    categories,
    users,
    recurringTemplates,
    auditLogs,
    onRestoreBackup,
    onSeedDemoData,
    onClose
  }) {
    const [parsedBackup, setParsedBackup] = useState(null);
    const [fileName, setFileName] = useState('');
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    const isAdmin = currentUser && currentUser.role === 'admin';

    const handleExportJson = () => {
      setError('');
      const backupPayload = {
        app: 'ExpenseBudgetTracker',
        version: '1.1',
        exportedAt: new Date().toISOString(),
        exportedBy: currentUser.name,
        data: {
          expenses,
          monthlyBudgets,
          categories,
          users,
          recurringTemplates: recurringTemplates || [],
          auditLogs
        }
      };

      const jsonString = JSON.stringify(backupPayload, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const today = new Date().toISOString().split('T')[0];
      const link = document.createElement('a');
      link.href = url;
      link.download = `expense-tracker-backup-${today}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setSuccessMsg(`Backup file "expense-tracker-backup-${today}.json" downloaded successfully.`);
    };

    const handleFileSelect = (event) => {
      setError('');
      setSuccessMsg('');
      setParsedBackup(null);

      const file = event.target.files && event.target.files[0];
      if (!file) return;

      setFileName(file.name);
      const reader = new FileReader();

      reader.onload = (loadEvent) => {
        try {
          const content = JSON.parse(loadEvent.target.result);
          if (
            content.app !== 'ExpenseBudgetTracker' ||
            !content.data ||
            !Array.isArray(content.data.expenses) ||
            !Array.isArray(content.data.categories)
          ) {
            setError('Invalid backup file: Structure does not match Expense & Budget Tracker.');
            return;
          }
          setParsedBackup(content);
        } catch (parseErr) {
          setError('Unable to read file: Please select a valid .json backup file.');
        }
      };

      reader.readAsText(file);
    };

    const handleConfirmRestore = () => {
      if (!parsedBackup || !isAdmin) return;
      onRestoreBackup(parsedBackup.data, fileName);
      setParsedBackup(null);
      setSuccessMsg('System data restored successfully from backup!');
    };

    const handleGenerateDemo = async () => {
      if (!isAdmin || !onSeedDemoData) return;
      setError('');
      const count = await onSeedDemoData();
      setSuccessMsg(`Generated ${count} realistic sample expenses across the last 6 months.`);
    };

    return e('div', { className: 'modal-backdrop' },
      e('div', { className: 'modal-box modal-wide' },
        e('div', { className: 'modal-header' },
          e('h2', { className: 'section-title' }, 'Security Backup & Data Tools'),
          e('button', { className: 'btn btn-ghost', onClick: onClose }, 'Close')
        ),

        e('div', { className: 'form-stack' },
          // Section 1: Export JSON Backup
          e('div', {
            style: {
              padding: '16px',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              background: 'var(--bg-subtle)'
            }
          },
            e('h3', { style: { fontSize: '0.98rem', marginBottom: '6px' } }, '1. Export Full Backup (JSON)'),
            e('p', { style: { fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: '12px' } },
              `Download a complete snapshot (${expenses.length} expenses, ${categories.length} categories, ${(recurringTemplates || []).length} recurring rules, ${users.length} users, and ${auditLogs.length} audit logs).`
            ),
            e('button', {
              type: 'button',
              className: 'btn btn-primary',
              onClick: handleExportJson
            }, '⬇ Download JSON Backup')
          ),

          // Section 2: Import / Restore JSON Backup (Admin Only)
          e('div', {
            style: {
              padding: '16px',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              background: 'var(--bg-subtle)'
            }
          },
            e('h3', { style: { fontSize: '0.98rem', marginBottom: '6px' } }, '2. Restore from Backup File'),
            !isAdmin
              ? e('p', { style: { fontSize: '0.86rem', color: 'var(--danger)', fontWeight: '600' } },
                  '🔒 Restricted: Only Administrators can overwrite system data from a backup file.'
                )
              : e('div', { className: 'form-stack' },
                  e('p', { style: { fontSize: '0.86rem', color: 'var(--text-muted)' } },
                    'Select a previously exported .json backup file to restore your records.'
                  ),
                  e('input', {
                    type: 'file',
                    accept: '.json,application/json',
                    onChange: handleFileSelect
                  }),

                  parsedBackup
                    ? e('div', {
                        style: {
                          padding: '12px',
                          borderRadius: '8px',
                          border: '1px solid var(--primary)',
                          background: 'var(--bg-card)',
                          fontSize: '0.85rem'
                        }
                      },
                        e('strong', { style: { display: 'block', marginBottom: '6px', color: 'var(--primary)' } },
                          `Backup Ready: ${fileName}`
                        ),
                        e('div', null, `• Exported Date: ${new Date(parsedBackup.exportedAt).toLocaleString()}`),
                        e('div', null, `• Exported By: ${parsedBackup.exportedBy || 'Unknown'}`),
                        e('div', null, `• Expenses Included: ${parsedBackup.data.expenses.length}`),
                        e('div', null, `• Categories Included: ${parsedBackup.data.categories.length}`),
                        e('div', { style: { marginTop: '10px', display: 'flex', justifyContent: 'flex-end' } },
                          e('button', {
                            type: 'button',
                            className: 'btn btn-primary',
                            onClick: handleConfirmRestore
                          }, 'Confirm & Overwrite Current Data')
                        )
                      )
                    : null
                )
          ),

          // Section 3: Admin-Only 6-Month Sample Data Generator
          isAdmin
            ? e('div', {
                style: {
                  padding: '16px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-subtle)'
                }
              },
                e('h3', { style: { fontSize: '0.98rem', marginBottom: '6px' } }, '3. 6-Month Sample Data Generator (Admin Only)'),
                e('p', { style: { fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: '12px' } },
                  'Populate the last 6 monthly cycles with realistic expenses to test Month Comparison and Annual Reports. Your manual expenses are preserved.'
                ),
                e('button', {
                  type: 'button',
                  className: 'btn btn-ghost',
                  style: { border: '1px solid var(--primary)' },
                  onClick: handleGenerateDemo
                }, '🧪 Load 6-Month Sample Data')
              )
            : null,

          error ? e('div', { className: 'error-banner' }, error) : null,
          successMsg
            ? e('div', {
                style: {
                  background: '#dcfce7',
                  color: '#166534',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  fontSize: '0.86rem',
                  fontWeight: '600'
                }
              }, successMsg)
            : null
        )
      )
    );
  }

  window.AppComponents.BackupModal = BackupModal;
})();
