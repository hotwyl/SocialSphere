import React, { useMemo, useState } from 'react';
import { flexRender, type SortingState } from '@tanstack/react-table';
import {
  getCoreRowModel,
  getSortedRowModel,
  legacyCreateColumnHelper,
  useLegacyTable,
} from '@tanstack/react-table/legacy';
import type { JobOpportunity, User } from '../../../domain/types';
import { getJobKind } from '../../../domain/rules/collections';
import { Badge } from '../../../shared/components/Badge';
import { Button } from '../../../shared/components/Button';

interface JobsDataTableProps {
  jobs: JobOpportunity[];
  users: User[];
  currentUserId: string;
  onApply: (job: JobOpportunity) => void;
  onRefer?: (job: JobOpportunity) => void;
  onInspectAuthor: (userId: string) => void;
}

const columnHelper = legacyCreateColumnHelper<JobOpportunity>();

export const JobsDataTable: React.FC<JobsDataTableProps> = ({
  jobs,
  users,
  currentUserId,
  onApply,
  onRefer,
  onInspectAuthor,
}) => {
  const [sorting, setSorting] = useState<SortingState>([]);

  const columns = useMemo(
    () => [
      columnHelper.accessor('title', {
        header: 'Oportunidade',
        cell: (info) => {
          const job = info.row.original;
          const author = users.find((u) => u.id === job.authorId);
          return (
            <div className="min-w-[200px]">
              <p className="font-bold text-slate-900 dark:text-slate-100 text-xs">{job.title}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {job.company} ·{' '}
                {author && (
                  <button
                    type="button"
                    onClick={() => onInspectAuthor(author.id)}
                    className="hover:underline text-brand-600 dark:text-brand-400 font-medium"
                  >
                    {author.name}
                  </button>
                )}
              </p>
            </div>
          );
        },
      }),
      columnHelper.accessor((row) => getJobKind(row), {
        id: 'kind',
        header: 'Tipo',
        cell: (info) => {
          const kind = info.getValue();
          return (
            <Badge variant={kind === 'freelance' ? 'warning' : 'default'}>
              {kind === 'freelance' ? 'Freelance' : 'Emprego'}
            </Badge>
          );
        },
      }),
      columnHelper.accessor('modality', {
        header: 'Modalidade',
        cell: (info) => <Badge variant="secondary">{info.getValue()}</Badge>,
      }),
      columnHelper.accessor((row) => row.budgetOrSalary || 'A combinar', {
        id: 'budgetOrSalary',
        header: 'Remuneração',
        cell: (info) => (
          <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor((row) => row.applicants.length, {
        id: 'applicants',
        header: 'Candidatos',
        cell: (info) => (
          <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor((row) => row.referrals?.length || 0, {
        id: 'referrals',
        header: 'Indicações',
        cell: (info) => (
          <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.display({
        id: 'actions',
        header: 'Ação',
        cell: (info) => {
          const job = info.row.original;
          const isAuthor = job.authorId === currentUserId;
          const applied = job.applicants.includes(currentUserId);
          return (
            <div className="flex items-center gap-1.5">
              {onRefer && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onRefer(job)}
                >
                  Indicar
                </Button>
              )}
              {isAuthor ? (
                <Badge variant="secondary">Seu Anúncio</Badge>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant={applied ? 'secondary' : 'default'}
                  onClick={() => onApply(job)}
                >
                  {applied ? 'Editar Proposta' : getJobKind(job) === 'freelance' ? 'Propor' : 'Aplicar'}
                </Button>
              )}
            </div>
          );
        },
      }),
    ],
    [users, currentUserId, onApply, onRefer, onInspectAuthor]
  );

  const table = useLegacyTable({
    data: jobs,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="w-full overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 glass-surface">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-50/90 dark:bg-slate-900/80 border-b border-slate-200/80 dark:border-slate-800">
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const sorted = header.column.getIsSorted();
                return (
                  <th
                    key={header.id}
                    className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 select-none"
                  >
                    {header.isPlaceholder ? null : header.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                      >
                        <span>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </span>
                        <span className="text-[10px]">
                          {sorted === 'asc' ? '▲' : sorted === 'desc' ? '▼' : '↕'}
                        </span>
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {table.getRowModel().rows.map((row) => (
            <tr
              key={row.id}
              className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
            >
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className="px-4 py-3 align-middle">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
