(function () {
  const { useState, useMemo, createElement: e } = React;

  const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function AnnualReportView({
    availableCycles,
    activeCycle,
    expenses,
    incomes,
    monthlyBudgets,
    categories,
    onBackToDashboard
  }) {
    const availableYears = useMemo(() => {
      const years = new Set([activeCycle.slice(0, 4)]);
      availableCycles.forEach((c) => {
        if (c && c.length >= 4) years.add(c.slice(0, 4));
      });
      return Array.from(years).sort((a, b) => b.localeCompare(a));
    }, [availableCycles, activeCycle]);

    const [selectedYear, setSelectedYear] = useState(() => activeCycle.slice(0, 4));

    const annualData = useMemo(() => {
      const yearExpenses = expenses.filter((exp) => exp.date && exp.date.startsWith(selectedYear));
      const yearIncomes = (incomes || []).filter((inc) => inc.date && inc.date.startsWith(selectedYear));

      let totalAnnualSpent = 0;
      let totalAnnualIncome = 0;
      let totalAnnualBudget = 0;
      let peakMonth = { label: '-', spent: 0 };

      const monthlySeries = MONTH_LABELS.map((label, idx) => {
        const monthNum = String(idx + 1).padStart(2, '0');
        const cycleKey = `${selectedYear}-${monthNum}`;

        const monthSpent = yearExpenses
          .filter((exp) => exp.date.startsWith(cycleKey))
          .reduce((sum, exp) => sum + exp.amount, 0);

        const monthIncome = yearIncomes
          .filter((inc) => inc.date.startsWith(cycleKey))
          .reduce((sum, inc) => sum + inc.amount, 0);

        const budgetsObj = monthlyBudgets[cycleKey] || {};
        const monthBudget = Object.values(budgetsObj).reduce((sum, val) => sum + Number(val || 0), 0);

        totalAnnualSpent += monthSpent;
        totalAnnualIncome += monthIncome;
        totalAnnualBudget += monthBudget;

        if (monthSpent > peakMonth.spent) {
          peakMonth = { label, spent: monthSpent };
        }

        return {
          cycleKey,
          label,
          spent: monthSpent,
          income: monthIncome,
          net: monthIncome - monthSpent,
          budget: monthBudget
        };
      });

      const maxBarValue = Math.max(
        1,
        ...monthlySeries.map((m) => Math.max(m.spent, m.income))
      );

      const activeMonthsCount = monthlySeries.filter((m) => m.spent > 0 || m.income > 0).length || 1;
      const avgMonthlySpent = totalAnnualSpent / activeMonthsCount;
      const annualNetBalance = totalAnnualIncome - totalAnnualSpent;
      const annualSavingsRate = totalAnnualIncome > 0 ? (annualNetBalance / totalAnnualIncome) * 100 : null;

      // Category x 12 Months matrix
      const categoryMatrix = categories.map((catObj) => {
        const catName = catObj.name;
        let rowTotal = 0;
        const cells = MONTH_LABELS.map((_, idx) => {
          const monthNum = String(idx + 1).padStart(2, '0');
          const cycleKey = `${selectedYear}-${monthNum}`;
          const sum = yearExpenses
            .filter((exp) => exp.category === catName && exp.date.startsWith(cycleKey))
            .reduce((acc, exp) => acc + exp.amount, 0);
          rowTotal += sum;
          return sum;
        });

        return {
          category: catName,
          color: catObj.color,
          cells,
          rowTotal
        };
      });

      return {
        monthlySeries,
        maxBarValue,
        totalAnnualSpent,
        totalAnnualIncome,
        totalAnnualBudget,
        annualNetBalance,
        annualSavingsRate,
        avgMonthlySpent,
        peakMonth,
        categoryMatrix
      };
    }, [selectedYear, expenses, incomes, monthlyBudgets, categories]);
    return e('div', { className: 'form-stack' },
      // View Banner
      e('section', { className: 'card' },
        e('div', { className: 'section-header', style: { marginBottom: 0 } },
          e('div', null,
            e('h2', { className: 'section-title' }, `Annual Cash Flow & Expense Report — ${selectedYear}`),
            e('p', { style: { fontSize: '0.85rem', color: 'var(--text-muted)' } },
              '12-month overview of income inflows, spending trends, and annual net savings.'
            )
          ),
          e('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } },
            e('select', {
              value: selectedYear,
              onChange: (ev) => setSelectedYear(ev.target.value),
              style: { width: '120px' }
            },
              availableYears.map((yr) => e('option', { key: yr, value: yr }, yr))
            ),
            e('button', { type: 'button', className: 'btn btn-ghost', onClick: onBackToDashboard }, '← Back')
          )
        )
      ),

      // Annual KPI Cards
      e('section', { className: 'kpi-grid' },
        e('div', { className: 'kpi-card' },
          e('div', { className: 'kpi-label' }, `Total Income (${selectedYear})`),
          e('div', { className: 'kpi-value', style: { color: 'var(--success)' } },
            `$${annualData.totalAnnualIncome.toFixed(2)}`
          )
        ),
        e('div', { className: 'kpi-card' },
          e('div', { className: 'kpi-label' }, `Total Spent (${selectedYear})`),
          e('div', { className: 'kpi-value', style: { color: 'var(--primary)' } },
            `$${annualData.totalAnnualSpent.toFixed(2)}`
          ),
          e('div', { style: { fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' } },
            `Avg: $${annualData.avgMonthlySpent.toFixed(2)}/mo | Peak: ${annualData.peakMonth.label}`
          )
        ),
        e('div', { className: 'kpi-card' },
          e('div', { className: 'kpi-label' }, `Annual Net Balance (${selectedYear})`),
          e('div', {
            className: 'kpi-value',
            style: { color: annualData.annualNetBalance < 0 ? 'var(--danger)' : 'var(--success)' }
          }, `${annualData.annualNetBalance < 0 ? '-' : ''}$${Math.abs(annualData.annualNetBalance).toFixed(2)}`),
          annualData.annualSavingsRate !== null
            ? e('div', { style: { fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' } },
                `Annual Savings Rate: ${annualData.annualSavingsRate.toFixed(1)}%`
              )
            : null
        )
      ),

      // 12-Month Dual Bar Chart (Income vs Spent)
      e('section', { className: 'card' },
        e('div', { className: 'section-header' },
          e('h2', { className: 'section-title' }, 'Monthly Income vs. Expenses (Jan – Dec)'),
          e('div', { style: { display: 'flex', gap: '14px', fontSize: '0.8rem' } },
            e('span', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
              e('span', { style: { width: '10px', height: '10px', borderRadius: '2px', background: 'var(--success)' } }),
              'Income'
            ),
            e('span', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
              e('span', { style: { width: '10px', height: '10px', borderRadius: '2px', background: 'var(--primary)' } }),
              'Spent'
            )
          )
        ),

        e('div', {
          style: {
            display: 'grid',
            gridTemplateColumns: 'repeat(12, minmax(42px, 1fr))',
            gap: '8px',
            alignItems: 'end',
            height: '210px',
            paddingTop: '20px',
            overflowX: 'auto'
          }
        },
          annualData.monthlySeries.map((m) => {
            const incomeHeight = Math.round((m.income / annualData.maxBarValue) * 150);
            const spentHeight = Math.round((m.spent / annualData.maxBarValue) * 150);

            return e('div', {
              key: m.cycleKey,
              title: `${m.label}: Income $${m.income.toFixed(2)} | Spent $${m.spent.toFixed(2)} | Net $${m.net.toFixed(2)}`,
              style: {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6px'
              }
            },
              e('div', {
                style: {
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: '3px',
                  height: '155px'
                }
              },
                e('div', {
                  style: {
                    width: '12px',
                    height: `${Math.max(incomeHeight, m.income > 0 ? 4 : 0)}px`,
                    backgroundColor: 'var(--success)',
                    borderRadius: '4px 4px 0 0',
                    transition: 'height 0.3s ease'
                  }
                }),
                e('div', {
                  style: {
                    width: '12px',
                    height: `${Math.max(spentHeight, m.spent > 0 ? 4 : 0)}px`,
                    backgroundColor: 'var(--primary)',
                    borderRadius: '4px 4px 0 0',
                    transition: 'height 0.3s ease'
                  }
                })
              ),
              e('span', { style: { fontSize: '0.78rem', fontWeight: '600', color: 'var(--text-muted)' } }, m.label)
            );
          })
        )
      ),
      // Annual Cash Flow & Category Breakdown Matrix
      e('section', { className: 'card' },
        e('div', { className: 'section-header' },
          e('h2', { className: 'section-title' }, '12-Month Cash Flow & Category Breakdown')
        ),
        e('div', { className: 'table-wrapper' },
          e('table', { style: { minWidth: '880px' } },
            e('thead', null,
              e('tr', null,
                e('th', null, 'Line Item'),
                MONTH_LABELS.map((lbl) => e('th', { key: lbl, className: 'text-right' }, lbl)),
                e('th', { className: 'text-right' }, 'Annual Total')
              )
            ),
            e('tbody', null,
              // Row 1: Total Monthly Income
              e('tr', { style: { background: 'var(--bg-subtle)' } },
                e('td', null, e('strong', { style: { color: 'var(--success)' } }, '+ Total Income')),
                annualData.monthlySeries.map((m) =>
                  e('td', {
                    key: m.cycleKey,
                    className: 'text-right',
                    style: { color: m.income > 0 ? 'var(--success)' : 'var(--text-muted)', fontWeight: '600' }
                  }, m.income > 0 ? `$${m.income.toFixed(0)}` : '-')
                ),
                e('td', { className: 'text-right' },
                  e('strong', { style: { color: 'var(--success)' } }, `$${annualData.totalAnnualIncome.toFixed(2)}`)
                )
              ),

              // Expense Categories Rows
              annualData.categoryMatrix.map((row) =>
                e('tr', { key: row.category },
                  e('td', null,
                    e('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } },
                      e('span', { style: { width: '8px', height: '8px', borderRadius: '50%', backgroundColor: row.color } }),
                      e('strong', null, row.category)
                    )
                  ),
                  row.cells.map((val, idx) =>
                    e('td', {
                      key: idx,
                      className: 'text-right',
                      style: { color: val > 0 ? 'var(--text-main)' : 'var(--text-muted)' }
                    }, val > 0 ? `$${val.toFixed(0)}` : '-')
                  ),
                  e('td', { className: 'text-right' }, e('strong', null, `$${row.rowTotal.toFixed(2)}`))
                )
              ),

              // Total Expenses Row
              e('tr', { style: { borderTop: '2px solid var(--border)' } },
                e('td', null, e('strong', { style: { color: 'var(--primary)' } }, '- Total Expenses')),
                annualData.monthlySeries.map((m) =>
                  e('td', { key: m.cycleKey, className: 'text-right' },
                    e('strong', null, m.spent > 0 ? `$${m.spent.toFixed(0)}` : '-')
                  )
                ),
                e('td', { className: 'text-right' },
                  e('strong', { style: { color: 'var(--primary)' } }, `$${annualData.totalAnnualSpent.toFixed(2)}`)
                )
              ),

              // Net Cash Flow Row
              e('tr', { style: { background: 'var(--bg-subtle)', borderTop: '2px solid var(--border)' } },
                e('td', null, e('strong', null, '= Net Balance')),
                annualData.monthlySeries.map((m) =>
                  e('td', {
                    key: m.cycleKey,
                    className: 'text-right',
                    style: {
                      color: m.net < 0 ? 'var(--danger)' : m.net > 0 ? 'var(--success)' : 'var(--text-muted)',
                      fontWeight: '700'
                    }
                  }, (m.income > 0 || m.spent > 0) ? `${m.net < 0 ? '-' : ''}$${Math.abs(m.net).toFixed(0)}` : '-')
                ),
                e('td', {
                  className: 'text-right',
                  style: {
                    color: annualData.annualNetBalance < 0 ? 'var(--danger)' : 'var(--success)',
                    fontWeight: '700'
                  }
                }, `${annualData.annualNetBalance < 0 ? '-' : ''}$${Math.abs(annualData.annualNetBalance).toFixed(2)}`)
              )
            )
          )
        )
      )
    );
  }

  window.AppComponents.AnnualReportView = AnnualReportView;
})();
