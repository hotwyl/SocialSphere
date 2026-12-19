import Swal, { type SweetAlertIcon } from 'sweetalert2';

function isDarkMode(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
}

function baseClasses() {
  return {
    popup: 'ss-swal-popup',
    title: 'ss-swal-title',
    htmlContainer: 'ss-swal-html',
    confirmButton:
      'px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors mx-1',
    cancelButton:
      'px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors mx-1',
  };
}

export function showSwalToast(
  message: string,
  icon: SweetAlertIcon = 'info'
) {
  const dark = isDarkMode();
  return Swal.fire({
    toast: true,
    position: 'bottom-end',
    icon,
    title: message,
    showConfirmButton: false,
    timer: 3200,
    timerProgressBar: true,
    background: dark ? '#0f172a' : '#ffffff',
    color: dark ? '#f8fafc' : '#0f172a',
    customClass: {
      popup: 'ss-swal-toast',
    },
  });
}

export function showSwalAlert(options: {
  title: string;
  text: string;
  icon?: SweetAlertIcon;
  confirmText?: string;
}) {
  const dark = isDarkMode();
  return Swal.fire({
    title: options.title,
    text: options.text,
    icon: options.icon || 'info',
    confirmButtonText: options.confirmText || 'Entendi',
    buttonsStyling: false,
    background: dark ? '#0f172a' : '#ffffff',
    color: dark ? '#f1f5f9' : '#0f172a',
    backdrop: 'rgba(2, 6, 23, 0.58)',
    customClass: baseClasses(),
  });
}

export async function showSwalConfirm(options: {
  title: string;
  text: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  icon?: SweetAlertIcon;
}): Promise<boolean> {
  const dark = isDarkMode();
  const result = await Swal.fire({
    title: options.title,
    text: options.text,
    icon: options.icon || (options.danger ? 'warning' : 'question'),
    showCancelButton: true,
    confirmButtonText: options.confirmText || 'Confirmar',
    cancelButtonText: options.cancelText || 'Cancelar',
    reverseButtons: true,
    buttonsStyling: false,
    background: dark ? '#0f172a' : '#ffffff',
    color: dark ? '#f1f5f9' : '#0f172a',
    backdrop: 'rgba(2, 6, 23, 0.62)',
    customClass: {
      ...baseClasses(),
      confirmButton: options.danger
        ? 'px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors mx-1'
        : baseClasses().confirmButton,
    },
  });
  return Boolean(result.isConfirmed);
}

export interface HelpTopicContent {
  title: string;
  summary: string;
  example: string;
  tips: string[];
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function showSwalHelp(topic: HelpTopicContent) {
  const dark = isDarkMode();
  const tipsHtml = topic.tips
    .map(
      (tip) =>
        `<li style="margin-bottom:6px;text-align:left;"><i class="fas fa-check-circle" style="color:#2563eb;margin-right:8px;"></i>${escapeHtml(tip)}</li>`
    )
    .join('');

  const html = `
    <div style="text-align:left;font-size:0.875rem;line-height:1.55;">
      <p style="margin-bottom:12px;">${escapeHtml(topic.summary)}</p>
      <div style="padding:12px 14px;border-radius:12px;background:${dark ? '#1e293b' : '#f1f5f9'};margin-bottom:14px;">
        <strong style="display:block;margin-bottom:4px;font-size:0.78rem;color:${dark ? '#93c5fd' : '#1d4ed8'};">
          <i class="fas fa-lightbulb" style="margin-right:6px;"></i>Exemplo de uso
        </strong>
        <span>${escapeHtml(topic.example)}</span>
      </div>
      <ul style="list-style:none;padding:0;margin:0;">
        ${tipsHtml}
      </ul>
    </div>
  `;

  return Swal.fire({
    title: topic.title,
    html,
    icon: 'info',
    confirmButtonText: 'Entendi, obrigado!',
    buttonsStyling: false,
    background: dark ? '#0f172a' : '#ffffff',
    color: dark ? '#f1f5f9' : '#0f172a',
    backdrop: 'rgba(2, 6, 23, 0.6)',
    customClass: baseClasses(),
  });
}
