
(function () {

    const {
        DEFAULT_CATEGORIES,
        DEFAULT_INCOME_SOURCES,
        USERS: DEFAULT_USERS,
        getCurrentMonthKey
    } = window.AppConfig;

    const {
        supabaseClient: sb,
        sessionService,
        dataMappers,
        databaseService
    } = window.AppServices;

    const {
        getActiveWorkspaceId
    } = sessionService;

    const {
        mapUserFromDb,
        mapUserToDb
    } = dataMappers;

    const {
        syncScopedTable
    } = databaseService;

    const userService = {

        // ========================================
        // FIND USER BY USERNAME
        // ========================================

        async findUserByUsername(username) {

            const clean = String(username || '')
                .trim()
                .toLowerCase();

            if (!sb) {

                const user = DEFAULT_USERS.find(
                    (u) => u.username.toLowerCase() === clean
                );

                return user
                    ? { ...user, workspaceId: 'ws_default' }
                    : null;

            }

            const { data, error } = await sb
                .from('app_users')
                .select('*')
                .eq('username', clean)
                .limit(2);

            if (error) {
                throw new Error(
                    'Could not verify account: ' + error.message
                );
            }

            if (!data || data.length === 0) {
                return null;
            }

            if (data.length !== 1) {
                throw new Error(
                    'Ambiguous username. Contact your Workspace Administrator.'
                );
            }

            return mapUserFromDb(data[0]);

        },

        // ========================================
        // UPDATE ACCOUNT STATUS
        // ========================================

        async updateSingleUser(userObj) {

            if (!sb) return userObj;

            const wsId =
                userObj.workspaceId || getActiveWorkspaceId();

            const { data, error } = await sb
                .from('app_users')
                .update({
                    failed_attempts: userObj.failedAttempts || 0,
                    is_locked: Boolean(userObj.isLocked)
                })
                .eq('id', userObj.id)
                .eq('workspace_id', wsId)
                .select('id');

            if (error || !data || data.length !== 1) {
                throw new Error(
                    'Could not update account status.'
                );
            }

            return userObj;

        },

        // ========================================
        // CREATE PRIVATE WORKSPACE
        // ========================================

        async createNewWorkspace(
            {
                workspaceName,
                fullName,
                username,
                pin
            },
            workspaceStorage
        ) {

            if (!sb) {
                throw new Error(
                    'Cloud connection is required to create a private workspace.'
                );
            }

            const cleanUser = String(username)
                .trim()
                .toLowerCase();

            const existing = await userService
                .findUserByUsername(cleanUser);

            if (existing) {
                throw new Error(
                    'Username already exists. Please choose another username.'
                );
            }

            const newWsId = 'ws_' + Date.now();

            const newAdmin = {
                id: 'u_' + Date.now(),
                workspaceId: newWsId,
                username: cleanUser,
                pin: String(pin).trim(),
                name: String(fullName).trim() || cleanUser,
                role: 'admin',
                failedAttempts: 0,
                isLocked: false,

                permissions: {
                    canCreate: true,
                    canEdit: true,
                    canDelete: true,
                    canEditBudgets: true
                }
            };

            const initialCycle = getCurrentMonthKey();

            const defaultBudgets = {};

            DEFAULT_CATEGORIES.forEach((c) => {
                defaultBudgets[c.name] = c.budget;
            });

            // Create administrator
            await userService.saveUsers(
                [newAdmin],
                newWsId
            );

            // Create default categories
            await workspaceStorage.saveCategories(
                DEFAULT_CATEGORIES,
                newWsId
            );

            // Create default income sources
            await workspaceStorage.saveIncomeSources(
                DEFAULT_INCOME_SOURCES,
                newWsId
            );

            // Initialize monthly budget
            await workspaceStorage.saveMonthlyBudgets(
                {
                    [initialCycle]: defaultBudgets
                },
                newWsId
            );

            // Record workspace creation
            await workspaceStorage.saveAuditLogs([
                {
                    id: Date.now(),
                    expenseId: null,
                    action: 'WORKSPACE_CREATED',
                    userName: newAdmin.name,
                    userRole: 'admin',
                    timestamp: new Date().toLocaleString(),

                    changes: [
                        `Created isolated workspace: ${workspaceName || newWsId}`
                    ],

                    reason: 'New workspace registration'
                }
            ], newWsId);

            return newAdmin;

        },

        // ========================================
        // GET WORKSPACE USERS
        // ========================================

        async getUsers(overrideWsId) {

            const wsId =
                overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                return DEFAULT_USERS.map((u) => ({
                    ...u,
                    workspaceId: 'ws_default'
                }));
            }

            const { data, error } = await sb
                .from('app_users')
                .select('*')
                .eq('workspace_id', wsId);

            if (error) {
                throw new Error(
                    'Could not load workspace users: ' +
                    error.message
                );
            }

            if (!data || data.length === 0) {
                return [];
            }

            return data.map(mapUserFromDb);

        },
        // CREATE USER
        async createUser(user, overrideWsId) {

            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            if (user.workspaceId && user.workspaceId !== wsId) {
                throw new Error(
                    'A user belongs to a different workspace.'
                );
            }

            const username = String(user.username || '')
                .trim()
                .toLowerCase();

            if (
                !username ||
                !String(user.name || '').trim() ||
                String(user.pin ?? '').trim().length < 4
            ) {
                throw new Error('Invalid account details.');
            }

            if (await userService.findUserByUsername(username)) {
                throw new Error('Username already exists.');
            }

            const account = {
                ...user,
                username,
                workspaceId: wsId
            };

            const { data, error } = await sb
                .from('app_users')
                .insert([mapUserToDb(account, wsId)])
                .select('id');

            if (error || !data || data.length !== 1) {
                throw new Error(
                    'Could not create user: ' +
                    (error?.message || 'No row returned.')
                );
            }

            return account;
        },

        // UPDATE DELETE PERMISSION
        // UPDATE USER PROFILE
        async updateUserProfile(
            userId,
            profile,
            overrideWsId
        ) {

            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            const name = String(profile.name ?? '').trim();

            const username = String(profile.username ?? '')
                .trim()
                .toLowerCase()
                .replace(/\s+/g, '');

            if (!name || !username) {
                throw new Error(
                    'Full name and username are required.'
                );
            }

            // VERIFY GLOBAL USERNAME
            const existing = await userService.findUserByUsername(
                username
            );

            if (
                existing &&
                (
                    existing.id !== userId ||
                    existing.workspaceId !== wsId
                )
            ) {
                throw new Error('Username already exists.');
            }

            // UPDATE ONLY PROFILE FIELDS
            const { data, error } = await sb
                .from('app_users')
                .update({
                    name,
                    username
                })
                .eq('id', userId)
                .eq('workspace_id', wsId)
                .select('id');

            if (error || !data || data.length !== 1) {
                throw new Error(
                    'Could not update user profile.'
                );
            }

            return {
                name,
                username
            };
        },
        async updateUserDeletePermission(
            userId,
            canDelete,
            overrideWsId
        ) {

            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            const { data, error } = await sb
                .from('app_users')
                .update({
                    can_delete: Boolean(canDelete)
                })
                .eq('id', userId)
                .eq('workspace_id', wsId)
                .eq('role', 'editor')
                .select('id');

            if (error || !data || data.length !== 1) {
                throw new Error(
                    'Could not update user permission.'
                );
            }

            return true;
        },

        // UPDATE USER PIN
        async updateUserPin(userId, newPin, overrideWsId) {

            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            const pin = String(newPin ?? '').trim();

            if (pin.length < 4) {
                throw new Error('Invalid PIN.');
            }

            const { data, error } = await sb
                .from('app_users')
                .update({
                    pin,
                    failed_attempts: 0,
                    is_locked: false
                })
                .eq('id', userId)
                .eq('workspace_id', wsId)
                .select('id');

            if (error || !data || data.length !== 1) {
                throw new Error('Could not update PIN.');
            }

            return true;
        },

        // DELETE USER
        async deleteUser(userId, overrideWsId) {

            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            if (
                userId === 'u1' ||
                sessionService.getActiveSession()?.id === userId
            ) {
                throw new Error(
                    'Cannot delete the protected or active account.'
                );
            }

            const { data, error } = await sb
                .from('app_users')
                .delete()
                .eq('id', userId)
                .eq('workspace_id', wsId)
                .select('id');

            if (error || !data || data.length !== 1) {
                throw new Error('Could not delete user.');
            }

            return true;
        },
        // ========================================
        // SAVE WORKSPACE USERS
        // ========================================

        async saveUsers(users, overrideWsId) {

            const wsId =
                overrideWsId || getActiveWorkspaceId();

            if (!sb) return users;

            const invalidUsers = users.some(
                (u) =>
                    u.workspaceId &&
                    u.workspaceId !== wsId
            );

            if (invalidUsers) {
                throw new Error(
                    'A user belongs to a different workspace.'
                );
            }

            const mapped = users.map(
                (u) => mapUserToDb(u, wsId)
            );

            await syncScopedTable(
                'app_users',
                'id',
                mapped,
                wsId
            );

            return users;

        }

    };

    // Export User Service
    window.AppServices = window.AppServices || {};

    window.AppServices.userService = userService;

})();
