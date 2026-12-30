(function () {
  const { useState, createElement: e } = React;

  function ChangePinModal({ currentUser, users, onUpdateUserPin, onClose }) {
    const isAdmin = currentUser.role === 'admin';

    // Admin can pick any user; non-admin can only change their own PIN
    const [targetUserId, setTargetUserId] = useState(currentUser.id);
    const [currentPin, setCurrentPin] = useState('');
    const [newPin, setNewPin] = useState('');
    const [confirmPin, setConfirmPin] = useState('');
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    const targetUser = users.find((u) => u.id === targetUserId) || currentUser;

    const handleSubmit = async (event) => {
      event.preventDefault();
      setError('');
      setSuccessMsg('');

      // Verify current user's PIN (or target user's PIN) for security
      if (currentPin.trim() !== currentUser.pin) {
        setError(`Incorrect current PIN for ${currentUser.name}.`);
        return;
      }

      if (newPin.trim().length < 4) {
        setError('New PIN must be at least 4 characters long.');
        return;
      }

      if (newPin.trim() !== confirmPin.trim()) {
        setError('New PIN and confirmation do not match.');
        return;
      }

      const saved = await onUpdateUserPin(
        targetUser.id,
        newPin.trim()
      );

      if (!saved) {
        setError('Could not update PIN.');
        return;
      }
      setSuccessMsg(`PIN updated successfully for ${targetUser.name}!`);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
    };

    return e('div', { className: 'modal-backdrop' },
      e('div', { className: 'modal-box' },
        e('div', { className: 'modal-header' },
          e('h2', { className: 'section-title' }, 'Change Security PIN'),
          e('button', { className: 'btn btn-ghost', onClick: onClose }, 'Close')
        ),
        e('form', { className: 'form-stack', onSubmit: handleSubmit },
          isAdmin
            ? e('div', { className: 'form-group' },
              e('label', null, 'Select Account to Update'),
              e('select', {
                value: targetUserId,
                onChange: (ev) => {
                  setTargetUserId(ev.target.value);
                  setError('');
                  setSuccessMsg('');
                }
              },
                users.map((u) =>
                  e('option', { key: u.id, value: u.id },
                    `${u.name} (${u.role.toUpperCase()})`
                  )
                )
              )
            )
            : null,
          e('div', { className: 'form-group' },
            e('label', null, `Your Current PIN (${currentUser.name})`),
            e('input', {
              type: 'password',
              placeholder: 'Enter your current PIN',
              value: currentPin,
              onChange: (ev) => setCurrentPin(ev.target.value),
              required: true,
              autoFocus: true
            })
          ),
          e('div', { className: 'form-group' },
            e('label', null, `New PIN for ${targetUser.name}`),
            e('input', {
              type: 'password',
              placeholder: 'Minimum 4 characters',
              value: newPin,
              onChange: (ev) => setNewPin(ev.target.value),
              required: true
            })
          ),
          e('div', { className: 'form-group' },
            e('label', null, 'Confirm New PIN'),
            e('input', {
              type: 'password',
              placeholder: 'Re-enter new PIN',
              value: confirmPin,
              onChange: (ev) => setConfirmPin(ev.target.value),
              required: true
            })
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
          e('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' } },
            e('button', { type: 'button', className: 'btn btn-secondary', onClick: onClose }, 'Close'),
            e('button', { type: 'submit', className: 'btn btn-primary' }, 'Update PIN')
          )
        )
      )
    );
  }

  window.AppComponents.ChangePinModal = ChangePinModal;
})();