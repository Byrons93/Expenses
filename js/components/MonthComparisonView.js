(function () {
  const { useState, useMemo, useEffect, createElement: e } = React;
  const { formatMonthLabel } = window.AppConfig;

  function MonthComparisonView({
    activeCycle,
    availableCycles,
    expenses,
    categories,
    monthlyBudgets,
    onBackToDashboard
  }) {
    const [cycleA, setCycleA] = useState(activeCycle);
    const [cycleB, setCycleB] = useState(() => {
      const idx = availableCycles.indexOf(activeCycle);
      if (idx >= 0 && availableCycles[idx + 1]) return availableCycles[idx + 1];
      return availableCycles[0] || activeCycle;
    });

    useEffect(() => {
      setCycleA(activeCycle);
      const idx = availableCycles.indexOf(activeCycle);
      if (idx >= 0 && availableCycles[idx + 1]) {
        setCycleB(availableCycles[idx + 1]);
      }
    }, [activeCycle, availableCycles]);

    const comparisonData = useMemo(() => {
      const expA = expenses.filter((item) => item.date && item.date.startsWith(cycleA));
      const expB = expenses.filter((item) => item.date && item.date.startsWith(cycleB));

      const totalA = expA.reduce((sum, item) => sum + item.amount, 0);
      const totalB = expB.reduce((sum, item) => sum + item.amount, 0);
      const totalDiff = totalA - totalB;
      const totalPct = totalB > 0 ? ((totalDiff / totalB) * 100) : (totalA > 0 ? 100 : 0);

      const rows = categories.map((catObj) => {
        const name = catObj.name;
        const spentA = expA.filter((i) => i.category === name).reduce((s, i) => s + i.amount, 0);
        const spentB = expB.filter((i) => i.category === name).reduce((s, i) => s + i.amount, 0);
        const budgetA = (monthlyBudgets[cycleA] && monthlyBudgets[cycleA][name] !== undefined)
          ? monthlyBudgets[cycleA][name]
          : catObj.budget;

        const diff = spentA - spentB;
        const pctChange = spentB > 0 ? ((diff / spentB) * 100) : (spentA > 0 ? 100 : 0);

        return {
          name,
          color: catObj.color,
          spentA,
          spentB,
          budgetA,
          diff,
          pctChange
        };
      });

      const maxSpent = Math.max(
        1,
        ...rows.map((r) => Math.max(r.spentA, r.spentB))
      );

      return { totalA, totalB, totalDiff, totalPct, rows, maxSpent };
    }, [cycleA, cycleB, expenses, categories, monthlyBudgets]);

    const formatVariance = (diff, pct) => {
      if (Math.abs(diff) < 0.005) return { text: '$0.00 (0.0%)', color: 'var(--text-muted)' };
      const sign = diff > 0 ? '+' : '-';
      const absDiff = Math.abs(diff).toFixed(2);
      const absPct = Math.abs(pct).toFixed(1);
      // Higher spending is red, lower spending is green
      const color = diff > 0 ? 'var(--danger)' : 'var(--success)';
      return { text: `${sign}$${absDiff} (${sign}${absPct}%)`, color };
    };

    const totalVar = formatVariance(comparisonData.totalDiff, comparisonData.totalPct);

    return e('div', { className: 'container' },
      e('div', { className: 'view-banner' },
        e('div', null,
          e('h2', null, 'Month-over-Month Expense Comparison'),
          e('p', null, 'Analyze category variances and spending trends between two monthly cycles.')
        ),
        e('button', {
          className: 'btn btn-secondary no-print',
          onClick: onBackToDashboard
        }, '← Back to Dashboard')
      ),

      // Cycle Selector Card
      e('section', { className: 'card' },
        e('div', {
          style: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '16px',
            alignItems: 'end'
          }
        },
          e('div', { className: 'form-group' },
            e('label', null, 'Primary Month (Cycle A)'),
            e('select', {
              value: cycleA,
              onChange: (ev) => setCycleA(ev.target.value)
            },
              availableCycles.map((c) =>
                e('option', { key: c, value: c }, formatMonthLabel(c))
              )
            )
          ),
          e('div', { className: 'form-group' },
            e('label', null, 'Compare Against (Cycle B)'),
            e('select', {
              value: cycleB,
              onChange: (ev) => setCycleB(ev.target.value)
            },
              availableCycles.map((c) =>
                e('option', { key: c, value: c }, formatMonthLabel(c))
              )
            )
          )
        )
      ),

      // Summary KPIs
      e('section', { className: 'kpi-grid' },
        e('div', { className: 'kpi-card' },
          e('div', { className: 'kpi-label' }, `${formatMonthLabel(cycleA)} Total`),
          e('div', { className: 'kpi-value', style: { color: 'var(--primary)' } },
            `$${comparisonData.totalA.toFixed(2)}`
          )
        ),
        e('div', { className: 'kpi-card' },
          e('div', { className: 'kpi-label' }, `${formatMonthLabel(cycleB)} Total`),
          e('div', { className: 'kpi-value' },
            `$${comparisonData.totalB.toFixed(2)}`
          )
        ),
        e('div', { className: 'kpi-card' },
          e('div', { className: 'kpi-label' }, 'Net Variance (A vs B)'),
          e('div', { className: 'kpi-value', style: { color: totalVar.color, fontSize: '1.45rem' } },
            totalVar.text
          )
        )
      ),

      // Visual Horizontal Comparison Bars
      e('section', { className: 'card' },
        e('div', { className: 'section-header' },
          e('h2', { className: 'section-title' }, 'Visual Category Comparison'),
          e('div', { style: { display: 'flex', gap: '16px', fontSize: '0.82rem' } },
            e('span', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
              e('span', { className: 'legend-dot', style: { backgroundColor: 'var(--primary)' } }),
              formatMonthLabel(cycleA)
            ),
            e('span', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
              e('span', { className: 'legend-dot', style: { backgroundColor: 'var(--text-muted)' } }),
              formatMonthLabel(cycleB)
            )
          )
        ),
        e('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } },
          comparisonData.rows.map((row) => {
            const widthA = (row.spentA / comparisonData.maxSpent) * 100;
            const widthB = (row.spentB / comparisonData.maxSpent) * 100;
            const variance = formatVariance(row.diff, row.pctChange);

            return e('div', { key: row.name, style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
              e('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' } },
                e('strong', null, row.name),
                e('span', { style: { color: variance.color, fontWeight: '600' } }, variance.text)
              ),
              e('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
                e('div', { className: 'progress-track', style: { height: '7px' } },
                  e('div', {
                    className: 'progress-fill',
                    style: { width: `${widthA}%`, backgroundColor: 'var(--primary)' }
                  })
                ),
                e('div', { className: 'progress-track', style: { height: '7px' } },
                  e('div', {
                    className: 'progress-fill',
                    style: { width: `${widthB}%`, backgroundColor: 'var(--text-muted)' }
                  })
                )
              )
            );
          })
        )
      ),

      // Detailed Breakdown Table
      e('section', { className: 'card' },
        e('div', { className: 'section-header' },
          e('h2', { className: 'section-title' }, 'Category Variance Breakdown')
        ),
        e('div', { className: 'table-wrapper' },
          e('table', null,
            e('thead', null,
              e('tr', null,
                e('th', null, 'Category'),
                e('th', { className: 'text-right' }, formatMonthLabel(cycleA)),
                e('th', { className: 'text-right' }, formatMonthLabel(cycleB)),
                e('th', { className: 'text-right' }, 'Difference ($)'),
                e('th', { className: 'text-right' }, 'Change (%)'),
                e('th', { className: 'text-center' }, `${formatMonthLabel(cycleA)} Budget`)
              )
            ),
            e('tbody', null,
              comparisonData.rows.map((row) => {
                const variance = formatVariance(row.diff, row.pctChange);
                const overBudget = row.spentA > row.budgetA;

                return e('tr', { key: row.name },
                  e('td', null,
                    e('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
                      e('span', { className: 'legend-dot', style: { backgroundColor: row.color } }),
                      e('strong', null, row.name)
                    )
                  ),
                  e('td', { className: 'text-right' }, `$${row.spentA.toFixed(2)}`),
                  e('td', { className: 'text-right' }, `$${row.spentB.toFixed(2)}`),
                  e('td', { className: 'text-right', style: { color: variance.color, fontWeight: '600' } },
                    `${row.diff > 0 ? '+' : row.diff < 0 ? '-' : ''}$${Math.abs(row.diff).toFixed(2)}`
                  ),
                  e('td', { className: 'text-right', style: { color: variance.color, fontWeight: '600' } },
                    `${row.diff > 0 ? '+' : row.diff < 0 ? '-' : ''}${Math.abs(row.pctChange).toFixed(1)}%`
                  ),
                  e('td', { className: 'text-center' },
                    e('span', {
                      style: {
                        padding: '3px 8px',
                        borderRadius: '999px',
                        fontSize: '0.75rem',
                        fontWeight: '600',
                        background: overBudget ? '#fee2e2' : '#dcfce7',
                        color: overBudget ? '#b91c1c' : '#166534'
                      }
                    }, overBudget ? 'Over Budget' : 'Within Budget')
                  )
                );
              })
            )
          )
        )
      )
    );
  }

  window.AppComponents.MonthComparisonView = MonthComparisonView;
})();