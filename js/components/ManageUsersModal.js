(function () {
  const { useState, createElement: e } = React;

  function ManageUsersModal({ currentUser, users, onCreateUser, onToggleUserDeletePerm, onDeleteUser, onClose }) {
    const [fullName, setFullName] = useState('');
    const [username, setUsername] = useState('');
    const [pin, setPin] = useState('');
    const [role, setRole] = useState('editor');
    const [canDelete, setCanDelete] = useState(false);
    const [canEditBudgets, setCanEditBudgets] = useState(false);
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    // Extra security guard: ensure only Admin can render this modal
    if (!currentUser || currentUser.role !== 'admin') {
      return null;
    }

    const handleRoleChange = (selectedRole) => {
      setRole(selectedRole);
      if (selectedRole === 'admin') {
        setCanDelete(true);
        setCanEditBudgets(true);
      } else {
        setCanDelete(false);
        setCanEditBudgets(false);
      }
    };

    const handleSubmit = (event) => {
      event.preventDefault();
      setError('');
      setSuccessMsg('');

      const cleanUsername = username.trim().toLowerCase().replace(/\s+/g, '');
      const cleanName = fullName.trim();
      const cleanPin = pin.trim();

      if (!cleanName || !cleanUsername) {
        setError('Full name and username are required.');
        return;
      }

      if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
        setError(`Username "${cleanUsername}" already exists.`);
        return;
      }

      if (cleanPin.length < 4) {
        setError('Security PIN must be at least 4 characters long.');
        return;
      }

      const newUser = {
        id: 'u_' + Date.now(),
        username: cleanUsername,
        pin: cleanPin,
        name: cleanName,
        role,
        permissions: {
          canCreate: true,
          canEdit: true,
          canDelete: role === 'admin' ? true : canDelete,
          canEditBudgets: role === 'admin' ? true : canEditBudgets
        }
      };

      onCreateUser(newUser);
      setSuccessMsg(`User "${cleanName}" created successfully!`);
      setFullName('');
      setUsername('');
      setPin('');
      setRole('editor');
      setCanDelete(false);
      setCanEditBudgets(false);
    };

    return e('div', { className: 'modal-backdrop' },
      e('div', { className: 'modal-box modal-wide' },
        e('div', { className: 'modal-header' },
          e('h2', { className: 'section-title' }, 'User & Permission Management (Admin Only)'),
          e('button', { className: 'btn btn-ghost', onClick: onClose }, 'Close')
        ),

        // Create New User Form
        e('form', {
          className: 'form-stack',
          onSubmit: handleSubmit,
          style: { paddingBottom: '20px', borderBottom: '1px solid var(--border)', marginBottom: '20px' }
        },
          e('h3', { style: { fontSize: '0.95rem', color: 'var(--text-main)' } }, 'Create New User'),

          e('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' } },
            e('div', { className: 'form-group' },
              e('label', null, 'Full Name'),
              e('input', {
                type: 'text',
                placeholder: 'e.g., Maria Lopez',
                value: fullName,
                onChange: (ev) => setFullName(ev.target.value),
                required: true
              })
            ),
            e('div', { className: 'form-group' },
              e('label', null, 'Username (Login ID)'),
              e('input', {
                type: 'text',
                placeholder: 'e.g., mlopez',
                value: username,
                onChange: (ev) => setUsername(ev.target.value),
                required: true
              })
            ),
            e('div', { className: 'form-group' },
              e('label', null, 'Initial PIN'),
              e('input', {
                type: 'password',
                placeholder: 'Min 4 chars',
                value: pin,
                onChange: (ev) => setPin(ev.target.value),
                required: true
              })
            ),
            e('div', { className: 'form-group' },
              e('label', null, 'Account Role'),
              e('select', {
                value: role,
                onChange: (ev) => handleRoleChange(ev.target.value)
              },
                e('option', { value: 'editor' }, 'Editor / Analyst'),
                e('option', { value: 'admin' }, 'Administrator')
              )
            )
          ),

          // Granular Permission Checkboxes
          e('div', {
            style: {
              display: 'flex',
              flexWrap: 'wrap',
              gap: '20px',
              background: 'var(--bg-page)',
              padding: '12px 14px',
              borderRadius: '8px'
            }
          },
            e('label', { style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem', fontWeight: '600' } },
              e('input', {
                type: 'checkbox',
                style: { width: 'auto' },
                checked: role === 'admin' ? true : canDelete,
                disabled: role === 'admin',
                onChange: (ev) => setCanDelete(ev.target.checked)
              }),
              'Allow deleting expenses (canDelete)'
            ),
            e('label', { style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem', fontWeight: '600' } },
              e('input', {
                type: 'checkbox',
                style: { width: 'auto' },
                checked: role === 'admin' ? true : canEditBudgets,
                disabled: role === 'admin',
                onChange: (ev) => setCanEditBudgets(ev.target.checked)
              }),
              'Allow editing budget limits'
            )
          ),

          error ? e('div', { className: 'error-banner' }, error) : null,
          successMsg
            ? e('div', {
                style: {
                  background: '#dcfce7',
                  color: '#166534',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  fontSize: '0.85rem'
                }
              }, successMsg)
            : null,

          e('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
            e('button', { type: 'submit', className: 'btn btn-primary' }, '+ Create User')
          )
        ),

        // Existing Users List & Live Permission Toggle
        e('div', null,
          e('h3', { style: { fontSize: '0.95rem', marginBottom: '12px' } }, `Registered Accounts (${users.length})`),
          e('div', { className: 'table-wrapper' },
            e('table', { style: { minWidth: '500px' } },
              e('thead', null,
                e('tr', null,
                  e('th', null, 'User'),
                  e('th', null, 'Role'),
                  e('th', { className: 'text-center' }, 'Can Delete Expenses'),
                  e('th', { className: 'text-center' }, 'Action')
                )
              ),
              e('tbody', null,
                users.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  const isUserAdmin = u.role === 'admin';

                  return e('tr', { key: u.id },
                    e('td', null,
                      e('strong', null, u.name),
                      e('div', { style: { fontSize: '0.78rem', color: 'var(--text-muted)' } }, `@${u.username}`)
                    ),
                    e('td', null,
                      e('span', {
                        className: `role-badge ${isUserAdmin ? 'role-admin' : 'role-editor'}`
                      }, u.role)
                    ),
                    e('td', { className: 'text-center' },
                      e('input', {
                        type: 'checkbox',
                        style: { width: 'auto', cursor: isUserAdmin ? 'not-allowed' : 'pointer' },
                        checked: u.permissions.canDelete,
                        disabled: isUserAdmin,
                        title: isUserAdmin ? 'Admins always have delete permission' : 'Toggle delete permission',
                        onChange: () => onToggleUserDeletePerm(u.id)
                      })
                    ),
                    e('td', { className: 'text-center' },
                      isSelf || u.id === 'u1'
                        ? e('span', { style: { fontSize: '0.78rem', color: 'var(--text-muted)' } }, 'Protected')
                        : e('button', {
                            className: 'btn btn-danger',
                            onClick: () => onDeleteUser(u.id)
                          }, 'Remove')
                    )
                  );
                })
              )
            )
          )
        )
      )
    );
  }

  window.AppComponents.ManageUsersModal = ManageUsersModal;
})();
