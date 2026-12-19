import React, { useMemo } from 'react';
import Chart from 'react-apexcharts';
import ReactECharts from 'echarts-for-react';
import type { ApexOptions } from 'apexcharts';
import { Icon } from '@iconify/react';
import type { DistributionBar, EngagementMetricBar } from '../../../domain/rules/analytics';
import { Card } from '../../../shared/components/Card';
import { useSocialStore } from '../../../application/store/useSocialStore';

interface EngagementChartsProps {
  distribution: DistributionBar[];
  engagement: EngagementMetricBar[];
}

export const EngagementCharts: React.FC<EngagementChartsProps> = ({
  distribution,
  engagement,
}) => {
  const { preferredAnalyticsChart, setPreferredAnalyticsChart } = useSocialStore();
  const isDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const isJsdom =
    typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('jsdom');

  const apexOptions: ApexOptions = useMemo(
    () => ({
      chart: {
        type: 'bar',
        toolbar: { show: false },
        background: 'transparent',
        fontFamily: 'inherit',
      },
      theme: { mode: isDark ? 'dark' : 'light' },
      colors: ['#2563eb', '#6366f1', '#10b981', '#f59e0b', '#f43f5e'],
      plotOptions: {
        bar: {
          borderRadius: 6,
          distributed: true,
          horizontal: true,
        },
      },
      dataLabels: { enabled: false },
      legend: { show: false },
      xaxis: {
        categories: engagement.map((e) => e.label),
        labels: {
          style: { colors: isDark ? '#94a3b8' : '#475569', fontSize: '11px' },
        },
      },
      yaxis: {
        labels: {
          style: { colors: isDark ? '#cbd5e1' : '#334155', fontSize: '11px' },
        },
      },
      grid: {
        borderColor: isDark ? '#1e293b' : '#e2e8f0',
      },
    }),
    [engagement, isDark]
  );

  const apexSeries = useMemo(
    () => [
      {
        name: 'Interações',
        data: engagement.map((e) => e.value),
      },
    ],
    [engagement]
  );

  const echartsOption = useMemo(
    () => ({
      tooltip: { trigger: 'item' },
      legend: {
        bottom: 0,
        textStyle: {
          color: isDark ? '#cbd5e1' : '#334155',
          fontSize: 11,
        },
      },
      series: [
        {
          name: 'Distribuição',
          type: 'pie',
          radius: ['42%', '70%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: isDark ? '#0f172a' : '#ffffff',
            borderWidth: 2,
          },
          label: { show: false },
          data: distribution.map((d) => ({
            name: d.label,
            value: d.count,
          })),
        },
      ],
    }),
    [distribution, isDark]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
          <Icon icon="lucide:bar-chart-3" className="w-4 h-4 text-brand-500" />
          <span>Visualização Interativa (ApexCharts + ECharts)</span>
        </p>
        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 gap-1">
          <button
            type="button"
            onClick={() => setPreferredAnalyticsChart('apex')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              preferredAnalyticsChart === 'apex'
                ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Visão Dupla
          </button>
          <button
            type="button"
            onClick={() => setPreferredAnalyticsChart('echarts')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              preferredAnalyticsChart === 'echarts'
                ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Foco ECharts
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {preferredAnalyticsChart === 'apex' && (
          <Card>
            <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 mb-2 flex items-center gap-2">
              <Icon icon="lucide:activity" className="w-4 h-4 text-brand-500" />
              <span>Engajamento por Origem (ApexCharts)</span>
            </h3>
            {isJsdom ? (
              <div className="py-8 text-center text-xs text-slate-400">Gráfico ApexCharts</div>
            ) : (
              <div className="w-full min-h-[240px]">
                <Chart type="bar" height={240} options={apexOptions} series={apexSeries} />
              </div>
            )}
          </Card>
        )}

        <Card className={preferredAnalyticsChart === 'echarts' ? 'lg:col-span-2' : ''}>
          <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 mb-2 flex items-center gap-2">
            <Icon icon="lucide:pie-chart" className="w-4 h-4 text-indigo-500" />
            <span>Participação por Módulo (ECharts)</span>
          </h3>
          {isJsdom ? (
            <div className="py-8 text-center text-xs text-slate-400">Gráfico ECharts</div>
          ) : (
            <div className="w-full min-h-[240px]">
              <ReactECharts option={echartsOption} style={{ height: '240px', width: '100%' }} />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
