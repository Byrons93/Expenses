(function () {
  const { useState, createElement: e } = React;

  function ManageUsersModal({
    currentUser,
    users,
    onCreateUser,
    onUpdateUserProfile,
    onToggleUserDeletePerm,
    onUnlockUser,
    onDeleteUser,
    onClose
  }) {
    const [fullName, setFullName] = useState('');
    const [username, setUsername] = useState('');
    const [pin, setPin] = useState('');
    const [role, setRole] = useState('editor');
    const [canDelete, setCanDelete] = useState(false);
    const [canEditBudgets, setCanEditBudgets] = useState(false);
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [editingUserId, setEditingUserId] = useState(null);
    const [editName, setEditName] = useState('');
    const [editUsername, setEditUsername] = useState('');
    const [editError, setEditError] = useState('');
    const [isSavingProfile, setIsSavingProfile] = useState(false);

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

    const handleSubmit = async (event) => {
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
        failedAttempts: 0,
        isLocked: false,
        permissions: {
          canCreate: true,
          canEdit: true,
          canDelete: role === 'admin' ? true : canDelete,
          canEditBudgets: role === 'admin' ? true : canEditBudgets
        }
      };

      const saved = await onCreateUser(newUser);

      if (!saved) {
        setError('Could not create user.');
        return;
      }
      setSuccessMsg(`User "${cleanName}" created successfully!`);
      setFullName('');
      setUsername('');
      setPin('');
      setRole('editor');
      setCanDelete(false);
      setCanEditBudgets(false);
    };
    // OPEN USER EDITOR
    const handleStartEdit = (user) => {

      setEditingUserId(user.id);
      setEditName(user.name || '');
      setEditUsername(user.username || '');
      setEditError('');
      setSuccessMsg('');
    };

    // SAVE USER PROFILE
    const handleSaveProfile = async (event) => {

      event.preventDefault();

      if (isSavingProfile) return;

      const name = editName.trim();

      const username = editUsername
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '');

      setEditError('');

      if (!name || !username) {
        setEditError(
          'Full name and username are required.'
        );
        return;
      }

      if (
        users.some(u =>
          u.id !== editingUserId &&
          String(u.username || '').toLowerCase() === username
        )
      ) {
        setEditError('Username already exists.');
        return;
      }

      setIsSavingProfile(true);

      try {
        const saved = await onUpdateUserProfile(
          editingUserId,
          {
            name,
            username
          }
        );

        if (!saved) {
          setEditError('Could not save user profile.');
          return;
        }

        setEditingUserId(null);

        setSuccessMsg(
          `User "${name}" updated successfully!`
        );

      } catch (error) {
        setEditError('Could not save user profile.');

      } finally {
        setIsSavingProfile(false);
      }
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
        // EDIT EXISTING USER
        editingUserId !== null
          ? e('form', {
            className: 'form-stack',
            onSubmit: handleSaveProfile,

            style: {
              paddingBottom: '16px',
              marginBottom: '16px',
              borderBottom: '1px solid var(--border)'
            }
          },

            e('h3', null, 'Edit User Profile'),

            e('div', { className: 'form-group' },

              e('label', null, 'Full Name'),

              e('input', {
                type: 'text',
                placeholder: 'Edit full name',
                value: editName,
                onChange: ev => setEditName(ev.target.value),
                disabled: isSavingProfile,
                required: true
              })
            ),

            e('div', { className: 'form-group' },

              e('label', null, 'Username (Login ID)'),

              e('input', {
                type: 'text',
                placeholder: 'Edit username',
                value: editUsername,
                onChange: ev => setEditUsername(ev.target.value),
                disabled: isSavingProfile,
                required: true
              })
            ),

            editError
              ? e('div', {
                className: 'error-banner'
              }, editError)
              : null,

            e('div', { className: 'action-group' },

              e('button', {
                type: 'submit',
                className: 'btn btn-primary',
                disabled: isSavingProfile
              }, isSavingProfile ? 'Saving...' : 'Save Changes'),

              e('button', {
                type: 'button',
                className: 'btn btn-secondary',
                disabled: isSavingProfile,
                onClick: () => setEditingUserId(null)
              }, 'Cancel')
            )
          )
          : null,
        // Existing Users List, Security Status & Permission Toggles
        e('div', null,
          e('h3', { style: { fontSize: '0.95rem', marginBottom: '12px' } }, `Registered Accounts (${users.length})`),
          e('div', { className: 'table-wrapper' },
            e('table', { style: { minWidth: '580px' } },
              e('thead', null,
                e('tr', null,
                  e('th', null, 'User'),
                  e('th', null, 'Role'),
                  e('th', { className: 'text-center' }, 'Status'),
                  e('th', { className: 'text-center' }, 'Can Delete'),
                  e('th', { className: 'text-center' }, 'Actions')
                )
              ),
              e('tbody', null,
                users.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  const isUserAdmin = u.role === 'admin';
                  const isLocked = Boolean(u.isLocked);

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
                      isLocked
                        ? e('span', {
                          style: {
                            background: '#fee2e2',
                            color: '#b91c1c',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontSize: '0.75rem',
                            fontWeight: '700'
                          }
                        }, 'LOCKED (3/3)')
                        : e('span', {
                          style: {
                            background: '#dcfce7',
                            color: '#166534',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontSize: '0.75rem',
                            fontWeight: '600'
                          }
                        }, 'Active')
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
                      e('div', { className: 'action-group' },

                        e('button', {
                          type: 'button',
                          className: 'btn btn-ghost',
                          disabled: isSavingProfile,
                          onClick: () => handleStartEdit(u)
                        }, 'Edit'),

                        isLocked
                          ? e('button', {
                            className: 'btn btn-primary',
                            style: { padding: '4px 10px', fontSize: '0.78rem' },
                            onClick: () => {
                              onUnlockUser(u.id);
                              setSuccessMsg(`Account "${u.name}" unlocked and failed attempts reset to 0.`);
                            }
                          }, 'Unlock')
                          : null,
                        isSelf || u.id === 'u1'
                          ? e('span', { style: { fontSize: '0.78rem', color: 'var(--text-muted)' } }, 'Protected')
                          : e('button', {
                            className: 'btn btn-danger',
                            onClick: () => onDeleteUser(u.id)
                          }, 'Remove')
                      )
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