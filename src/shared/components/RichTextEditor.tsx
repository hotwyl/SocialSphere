import React, { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Icon } from '@iconify/react';

interface RichTextEditorProps {
  value: string;
  onChange: (plainText: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  minHeightClass?: string;
}

/**
 * Editor TipTap seguro que oferece formatação visual e extrai texto estruturado
 * sem renderizar HTML bruto via dangerouslySetInnerHTML.
 */
export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder = 'Escreva com clareza...',
  ariaLabel = 'Editor de texto rico',
  minHeightClass = 'min-h-[110px]',
}) => {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: value ? `<p>${value.replace(/\n/g, '</p><p>')}</p>` : '',
    editorProps: {
      attributes: {
        'aria-label': ariaLabel,
        autocomplete: 'off',
        class: `${minHeightClass} w-full px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100 focus:outline-none prose prose-sm dark:prose-invert max-w-none`,
      },
    },
    onUpdate: ({ editor: instance }) => {
      onChange(instance.getText({ blockSeparator: '\n' }));
    },
  });

  useEffect(() => {
    if (!editor) return;
    const current = editor.getText({ blockSeparator: '\n' });
    if (!value && current) {
      editor.commands.clearContent(false);
    }
  }, [value, editor]);

  if (!editor) {
    return (
      <textarea
        rows={3}
        autoComplete="off"
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
      />
    );
  }

  return (
    <div className="rounded-xl bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 overflow-hidden focus-within:border-brand-500 transition-colors">
      <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 border-b border-slate-200/80 dark:border-slate-700/80 bg-white/60 dark:bg-slate-900/50">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          aria-label="Negrito"
          className={`px-2 py-1 rounded-lg text-xs font-bold transition-colors ${
            editor.isActive('bold')
              ? 'bg-brand-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
          }`}
        >
          <Icon icon="lucide:bold" className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          aria-label="Itálico"
          className={`px-2 py-1 rounded-lg text-xs transition-colors ${
            editor.isActive('italic')
              ? 'bg-brand-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
          }`}
        >
          <Icon icon="lucide:italic" className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          aria-label="Lista com marcadores"
          className={`px-2 py-1 rounded-lg text-xs transition-colors ${
            editor.isActive('bulletList')
              ? 'bg-brand-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
          }`}
        >
          <Icon icon="lucide:list" className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          aria-label="Citação"
          className={`px-2 py-1 rounded-lg text-xs transition-colors ${
            editor.isActive('blockquote')
              ? 'bg-brand-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
          }`}
        >
          <Icon icon="lucide:quote" className="w-3.5 h-3.5" />
        </button>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
};
