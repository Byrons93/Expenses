(function () {
  const { storageService } = window.AppServices;

  function useUsers({
    currentUser,
    users,
    setUsers,
    setAuditLogs,
    setCurrentUser
  }) {

    const wsId =
      currentUser?.workspaceId || 'ws_default';

    // AUDIT HELPER
    const appendUserAudit = async (
      action,
      changes,
      reason
    ) => {

      const entry = {
        id: Date.now(),
        expenseId: null,
        action,
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes,
        reason
      };

      try {
        await storageService.appendAuditLog(
          entry,
          wsId
        );

        setAuditLogs(prev => [
          entry,
          ...prev
        ]);

      } catch (error) {
        alert('Account operation saved, but audit failed.');
      }
    };

    // FIND USER IN CURRENT WORKSPACE
    const getTarget = id => users.find(u =>
      u.id === id &&
      (u.workspaceId || wsId) === wsId
    );

    // UNLOCK USER
    const handleUnlockUser = async (targetUserId) => {

      if (!currentUser || currentUser.role !== 'admin') {
        return false;
      }

      const target = getTarget(targetUserId);

      if (!target) return false;

      const fields = {
        failedAttempts: 0,
        isLocked: false
      };

      try {
        await storageService.updateSingleUser({
          ...target,
          ...fields,
          workspaceId: wsId
        });

      } catch (error) {
        alert('Could not unlock user.');
        return false;
      }

      setUsers(prev =>
        prev.map(u =>
          u.id === targetUserId
            ? { ...u, ...fields }
            : u
        )
      );

      await appendUserAudit(
        'ACCOUNT_UNLOCKED',
        [
          `Unlocked account "${target.name}" (@${target.username})`
        ],
        'Account unlocked by Administrator'
      );

      return true;
    };

    // CREATE USER
    const handleCreateUser = async (newUser) => {

      if (!currentUser || currentUser.role !== 'admin') {
        return false;
      }

      if (
        newUser.workspaceId &&
        newUser.workspaceId !== wsId
      ) {
        return false;
      }

      const account = {
        ...newUser,
        username: String(newUser.username || '')
          .trim()
          .toLowerCase(),
        workspaceId: wsId
      };

      try {
        await storageService.createUser(
          account,
          wsId
        );

      } catch (error) {
        alert(error.message);
        return false;
      }

      setUsers(prev => [
        ...prev,
        account
      ]);

      await appendUserAudit(
        'USER_CREATED',
        [
          `Created account "${account.name}" (@${account.username}) | Role: ${account.role.toUpperCase()}`
        ],
        'User provisioning by Administrator'
      );

      return true;
    };
    // UPDATE USER PROFILE
    const handleUpdateUserProfile = async (
      targetUserId,
      profile
    ) => {

      if (!currentUser || currentUser.role !== 'admin') {
        return false;
      }

      const target = getTarget(targetUserId);

      if (!target) return false;

      const name = String(profile.name ?? '').trim();

      const username = String(profile.username ?? '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '');

      if (!name || !username) {
        return false;
      }

      // CHECK DUPLICATE USERNAME
      if (
        users.some(u =>
          u.id !== targetUserId &&
          String(u.username || '').toLowerCase() === username
        )
      ) {
        alert('Username already exists.');
        return false;
      }

      // SKIP IF NOTHING CHANGED
      if (
        name === target.name &&
        username === target.username
      ) {
        return true;
      }

      const fields = {
        name,
        username
      };

      try {
        await storageService.updateUserProfile(
          targetUserId,
          fields,
          wsId
        );

      } catch (error) {
        alert(error.message);
        return false;
      }

      // UPDATE USERS STATE
      setUsers(prev =>
        prev.map(u =>
          u.id === targetUserId
            ? { ...u, ...fields }
            : u
        )
      );

      // UPDATE ACTIVE SESSION IF EDITING SELF
      if (currentUser.id === targetUserId) {

        const updatedActive = {
          ...currentUser,
          ...fields
        };

        setCurrentUser(updatedActive);

        storageService.saveActiveSession(
          updatedActive
        );
      }

      // AUDIT PROFILE UPDATE
      await appendUserAudit(
        'USER_PROFILE_UPDATED',
        [
          `Updated account "${target.name}" (@${target.username}) to "${name}" (@${username})`
        ],
        'User profile updated by Administrator'
      );

      return true;
    };
    // TOGGLE USER DELETE PERMISSION
    const handleToggleUserDeletePerm = async (
      targetUserId
    ) => {

      if (!currentUser || currentUser.role !== 'admin') {
        return false;
      }

      const target = getTarget(targetUserId);

      if (!target || target.role !== 'editor') {
        return false;
      }

      const canDelete =
        !target.permissions.canDelete;

      try {
        await storageService.updateUserDeletePermission(
          targetUserId,
          canDelete,
          wsId
        );

      } catch (error) {
        alert('Could not update user permission.');
        return false;
      }

      setUsers(prev =>
        prev.map(u =>
          u.id === targetUserId
            ? {
              ...u,
              permissions: {
                ...u.permissions,
                canDelete
              }
            }
            : u
        )
      );

      await appendUserAudit(
        'PERMISSION_CHANGED',
        [
          `Updated "${target.name}" (@${target.username}): Can Delete Expenses = ${canDelete ? 'ENABLED' : 'DISABLED'}`
        ],
        'Permission updated by Administrator'
      );

      return true;
    };

    // DELETE USER
    const handleDeleteUser = async (targetUserId) => {

      if (
        !currentUser ||
        currentUser.role !== 'admin' ||
        targetUserId === currentUser.id ||
        targetUserId === 'u1'
      ) {
        return false;
      }

      const target = getTarget(targetUserId);

      if (!target) return false;

      try {
        await storageService.deleteUser(
          targetUserId,
          wsId
        );

      } catch (error) {
        alert('Could not delete user.');
        return false;
      }

      setUsers(prev =>
        prev.filter(u => u.id !== targetUserId)
      );

      await appendUserAudit(
        'USER_REMOVED',
        [
          `Removed user account "${target.name}" (@${target.username})`
        ],
        'User removed by Administrator'
      );

      return true;
    };

    // CHANGE USER PIN
    const handleUpdateUserPin = async (
      targetUserId,
      newPin
    ) => {

      if (
        !currentUser ||
        (
          currentUser.role !== 'admin' &&
          currentUser.id !== targetUserId
        )
      ) {
        return false;
      }

      const target = getTarget(targetUserId);

      const pin = String(newPin ?? '').trim();

      if (!target || pin.length < 4) {
        return false;
      }

      try {
        await storageService.updateUserPin(
          targetUserId,
          pin,
          wsId
        );

      } catch (error) {
        alert('Could not update PIN.');
        return false;
      }

      const fields = {
        pin,
        failedAttempts: 0,
        isLocked: false
      };

      setUsers(prev =>
        prev.map(u =>
          u.id === targetUserId
            ? { ...u, ...fields }
            : u
        )
      );

      // UPDATE ACTIVE SESSION
      if (currentUser.id === targetUserId) {

        const updatedActive = {
          ...currentUser,
          ...fields
        };

        setCurrentUser(updatedActive);

        storageService.saveActiveSession(
          updatedActive
        );
      }

      await appendUserAudit(
        'PIN_CHANGED',
        [
          `PIN updated for account "@${target.username || target.id}"`
        ],
        'Account PIN changed'
      );

      return true;
    };

    return {
      handleUnlockUser,
      handleCreateUser,
      handleUpdateUserProfile,
      handleToggleUserDeletePerm,
      handleDeleteUser,
      handleUpdateUserPin
    };
  }

  window.AppHooks = window.AppHooks || {};
  window.AppHooks.useUsers = useUsers;
})();