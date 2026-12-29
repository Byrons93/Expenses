
(function () {

  const {
    supabaseClient: sb
  } = window.AppServices;

  // ==========================================
  // SCOPED TABLE SYNCHRONIZATION
  // ==========================================

  async function syncScopedTable(
    tableName,
    primaryKeyCol,
    mappedRows,
    wsId
  ) {

    if (!sb) return;

    // Fetch existing workspace records
    const {
      data: existing,
      error: fetchErr
    } = await sb
      .from(tableName)
      .select(primaryKeyCol)
      .eq('workspace_id', wsId);

    if (fetchErr) {
      throw new Error(
        `Supabase fetch error (${tableName}): ${fetchErr.message}`
      );
    }

    // Identify incoming records
    const incomingKeys = new Set(
      mappedRows.map(
        (r) => String(r[primaryKeyCol])
      )
    );

    // Identify removed records
    const toDelete = (existing || [])
      .map((r) => r[primaryKeyCol])
      .filter(
        (key) => !incomingKeys.has(String(key))
      );

    // Delete records only within the workspace
    if (toDelete.length > 0) {

      const {
        error: deleteErr
      } = await sb
        .from(tableName)
        .delete()
        .eq('workspace_id', wsId)
        .in(primaryKeyCol, toDelete);

      if (deleteErr) {
        throw new Error(
          `Supabase delete error (${tableName}): ${deleteErr.message}`
        );
      }

    }

    // Insert or update records
    if (mappedRows.length > 0) {

      const {
        error: upsertErr
      } = await sb
        .from(tableName)
        .upsert(
          mappedRows,
          primaryKeyCol === 'name'
            ? {
                onConflict: 'workspace_id,name'
              }
            : undefined
        );

      if (upsertErr) {
        throw new Error(
          `Supabase upsert error (${tableName}): ${upsertErr.message}`
        );
      }

    }

  }

  // ==========================================
  // EXPORT DATABASE SERVICE
  // ==========================================

  window.AppServices = window.AppServices || {};

  window.AppServices.databaseService = {
    syncScopedTable
  };

})();
