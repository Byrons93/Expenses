(function () {
  const e = React.createElement;

  function AuditLogModal({ auditLogs, onClose }) {
    return e('div', { className: 'modal-backdrop' },
      e('div', { className: 'modal-box modal-wide' },
        e('div', { className: 'modal-header' },
          e('h2', { className: 'section-title' }, 'Modification & Deletion Audit Log'),
          e('button', { className: 'btn btn-ghost', onClick: onClose }, 'Close')
        ),
        auditLogs.length === 0
          ? e('p', { style: { color: 'var(--text-muted)', textAlign: 'center', padding: '24px' } },
              'No modifications or deletions recorded yet.'
            )
          : e('div', { className: 'audit-list' },
              auditLogs.map((log) =>
                e('div', {
                  key: log.id,
                  className: `audit-entry ${log.action === 'DELETED' ? 'audit-delete' : ''}`
                },
                  e('div', { className: 'audit-meta' },
                    e('strong', null, `${log.action} by ${log.userName} (${log.userRole.toUpperCase()})`),
                    e('span', null, log.timestamp)
                  ),
                  e('div', { className: 'audit-diff' },
                    log.changes.map((line, idx) => e('div', { key: idx }, line)),
                    log.reason
                      ? e('div', { style: { marginTop: '4px', fontStyle: 'italic', color: 'var(--text-muted)' } },
                          `Reason: "${log.reason}"`
                        )
                      : null
                  )
                )
              )
            )
      )
    );
  }

  window.AppComponents.AuditLogModal = AuditLogModal;
})();