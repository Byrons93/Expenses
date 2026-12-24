(function () {
  const { useMemo, createElement: e } = React;
  const { CATEGORIES, CATEGORY_COLORS } = window.AppConfig;

  function DonutChart({ expenses, totalSpent }) {
    const chartStats = useMemo(() => {
      let currentDeg = 0;
      const gradientSegments = [];

      const breakdown = CATEGORIES.map((cat) => {
        const spent = expenses
          .filter((item) => item.category === cat)
          .reduce((sum, item) => sum + item.amount, 0);

        const percentage = totalSpent > 0 ? (spent / totalSpent) * 100 : 0;
        const degrees = (percentage / 100) * 360;
        const color = CATEGORY_COLORS[cat] || '#64748b';

        if (degrees > 0) {
          gradientSegments.push(`${color} ${currentDeg}deg ${currentDeg + degrees}deg`);
          currentDeg += degrees;
        }

        return { category: cat, spent, percentage, color };
      });

      const gradientCss =
        totalSpent > 0
          ? `conic-gradient(${gradientSegments.join(', ')})`
          : 'conic-gradient(var(--donut-empty) 0deg 360deg)';

      return { breakdown, gradientCss };
    }, [expenses, totalSpent]);

    return e('section', { className: 'card' },
      e('div', { className: 'section-header' },
        e('h2', { className: 'section-title' }, 'Spending Distribution (%)')
      ),
      e('div', { className: 'chart-layout' },
        e('div', {
          className: 'donut-chart',
          style: { background: chartStats.gradientCss }
        },
          e('div', { className: 'donut-hole' },
            e('span', null, 'Total Spent'),
            e('strong', null, `$${totalSpent.toFixed(2)}`)
          )
        ),
        e('div', { className: 'chart-legend' },
          chartStats.breakdown.map((item) =>
            e('div', { key: item.category, className: 'legend-item' },
              e('div', { className: 'legend-left' },
                e('span', {
                  className: 'legend-dot',
                  style: { backgroundColor: item.color }
                }),
                e('strong', null, item.category)
              ),
              e('div', null,
                e('span', { style: { color: 'var(--text-muted)', marginRight: '10px' } },
                  `$${item.spent.toFixed(2)}`
                ),
                e('strong', null, `${item.percentage.toFixed(1)}%`)
              )
            )
          )
        )
      )
    );
  }

  window.AppComponents.DonutChart = DonutChart;
})();
