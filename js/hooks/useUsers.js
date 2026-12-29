(function () {
  const { storageService } = window.AppServices;

  function useUsers({
    currentUser,
    users,
    setUsers,
    auditLogs,
    setAuditLogs,
    setCurrentUser
  }) {
    const handleUnlockUser = async (targetUserId) => {
      if (!currentUser || currentUser.role !== 'admin') return;
      const target = users.find((u) => u.id === targetUserId);
      if (!target) return;

      const updatedUsers = users.map((u) =>
        u.id === targetUserId ? { ...u, failedAttempts: 0, isLocked: false } : u
      );
      setUsers(updatedUsers);
      await storageService.saveUsers(updatedUsers);

      const unlockLog = {
        id: Date.now(),
        expenseId: null,
        action: 'ACCOUNT_UNLOCKED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Unlocked account "${target.name}" (@${target.username}) and reset failed attempts`],
        reason: 'Account unlocked by Administrator'
      };
      const nextLogs = [unlockLog, ...auditLogs];
      setAuditLogs(nextLogs);
      await storageService.saveAuditLogs(nextLogs);
    };

    const handleCreateUser = async (newUser) => {
      if (!currentUser || currentUser.role !== 'admin') return;
      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'USER_CREATED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Created account "${newUser.name}" (@${newUser.username}) | Role: ${newUser.role.toUpperCase()} | Can Delete: ${newUser.permissions.canDelete ? 'YES' : 'NO'}`],
        reason: 'User provisioning by Administrator'
      };
      const nextUsers = [...users, newUser];
      const nextLogs = [auditEntry, ...auditLogs];
      setUsers(nextUsers);
      setAuditLogs(nextLogs);
      await Promise.all([storageService.saveUsers(nextUsers), storageService.saveAuditLogs(nextLogs)]);
    };

    const handleToggleUserDeletePerm = async (targetUserId) => {
      if (!currentUser || currentUser.role !== 'admin') return;
      let toggledUser = null;
      const updatedUsers = users.map((u) => {
        if (u.id === targetUserId && u.role !== 'admin') {
          toggledUser = { ...u, permissions: { ...u.permissions, canDelete: !u.permissions.canDelete } };
          return toggledUser;
        }
        return u;
      });

      if (toggledUser) {
        const auditEntry = {
          id: Date.now(),
          expenseId: null,
          action: 'PERMISSION_CHANGED',
          userName: currentUser.name,
          userRole: currentUser.role,
          timestamp: new Date().toLocaleString(),
          changes: [`Updated "${toggledUser.name}" (@${toggledUser.username}): Can Delete Expenses = ${toggledUser.permissions.canDelete ? 'ENABLED' : 'DISABLED'}`],
          reason: 'Permission updated by Administrator'
        };
        const nextLogs = [auditEntry, ...auditLogs];
        setUsers(updatedUsers);
        setAuditLogs(nextLogs);
        await Promise.all([storageService.saveUsers(updatedUsers), storageService.saveAuditLogs(nextLogs)]);
      }
    };

    const handleDeleteUser = async (targetUserId) => {
      if (!currentUser || currentUser.role !== 'admin' || targetUserId === currentUser.id || targetUserId === 'u1') return;
      const target = users.find((u) => u.id === targetUserId);
      if (!target) return;

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'USER_REMOVED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Removed user account "${target.name}" (@${target.username})`],
        reason: 'User removed by Administrator'
      };
      const nextUsers = users.filter((u) => u.id !== targetUserId);
      const nextLogs = [auditEntry, ...auditLogs];
      setUsers(nextUsers);
      setAuditLogs(nextLogs);
      await Promise.all([storageService.saveUsers(nextUsers), storageService.saveAuditLogs(nextLogs)]);
    };

    const handleUpdateUserPin = async (targetUserId, newPin) => {
      const updatedUsers = users.map((u) =>
        u.id === targetUserId ? { ...u, pin: newPin, failedAttempts: 0, isLocked: false } : u
      );
      setUsers(updatedUsers);
      await storageService.saveUsers(updatedUsers);

      if (currentUser && currentUser.id === targetUserId) {
        const updatedActive = { ...currentUser, pin: newPin, failedAttempts: 0, isLocked: false };
        setCurrentUser(updatedActive);
        storageService.saveActiveSession(updatedActive);
      }
    };

    return {
      handleUnlockUser,
      handleCreateUser,
      handleToggleUserDeletePerm,
      handleDeleteUser,
      handleUpdateUserPin
    };
  }

  window.AppHooks = window.AppHooks || {};
  window.AppHooks.useUsers = useUsers;
})();
