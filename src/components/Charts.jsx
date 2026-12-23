import { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';

const navy = '#18243A', gold = '#C5A46D';
const palette = ['#9aa6bd', '#2a5bd7', '#e0a030', '#7a3fc4', '#117a85', '#c23b3b', '#1d8a46', navy];

function useChart(config, key) {
  const ref = useRef(null);
  useEffect(() => {
    const chart = new Chart(ref.current, config());
    return () => chart.destroy();
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}

export function RevenueChart({ labels, data }) {
  const ref = useChart(() => ({
    type: 'bar',
    data: { labels, datasets: [{ label: 'Revenue', data, backgroundColor: gold, borderRadius: 8 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { callback: (v) => 'Rs ' + v / 1000 + 'k' } } } },
  }), JSON.stringify([labels, data]));
  return <div className="chart-box"><canvas ref={ref} /></div>;
}

export function StatusChart({ labels, data }) {
  const ref = useChart(() => ({
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: palette, borderWidth: 2 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } } },
  }), JSON.stringify([labels, data]));
  return <div className="chart-box"><canvas ref={ref} /></div>;
}
