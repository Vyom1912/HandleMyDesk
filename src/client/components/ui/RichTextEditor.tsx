import React, { useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Heading2,
  List,
  ListOrdered,
  ListChecks,
  Code,
  Link as LinkIcon,
  Quote,
  Eye,
  Pencil,
} from 'lucide-react';
import { Markdown } from './Markdown';

export interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  /** Compact mode for chat boxes and inline comments (single slim toolbar, no preview tabs by default). */
  compact?: boolean;
  /** Show Write / Preview toggle tabs. Defaults to `!compact`. */
  allowPreview?: boolean;
  disabled?: boolean;
  required?: boolean;
  maxLength?: number;
  autoFocus?: boolean;
  ariaLabel?: string;
  className?: string;
  textareaClassName?: string;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onSelect?: (e: React.SyntheticEvent<HTMLTextAreaElement>) => void;
}

interface SelectionEdit {
  nextValue: string;
  selectionStart: number;
  selectionEnd: number;
}

function wrapSelection(
  value: string,
  start: number,
  end: number,
  before: string,
  after: string,
  placeholderText: string
): SelectionEdit {
  const selected = value.slice(start, end);
  // If already wrapped with the same markers, unwrap it
  if (
    selected.length === 0 &&
    start >= before.length &&
    value.slice(start - before.length, start) === before &&
    value.slice(end, end + after.length) === after
  ) {
    const nextValue = value.slice(0, start - before.length) + value.slice(end + after.length);
    return { nextValue, selectionStart: start - before.length, selectionEnd: start - before.length };
  }
  if (selected.startsWith(before) && selected.endsWith(after) && selected.length >= before.length + after.length) {
    const inner = selected.slice(before.length, selected.length - after.length);
    const nextValue = value.slice(0, start) + inner + value.slice(end);
    return { nextValue, selectionStart: start, selectionEnd: start + inner.length };
  }

  const content = selected || placeholderText;
  const nextValue = value.slice(0, start) + before + content + after + value.slice(end);
  const selStart = start + before.length;
  const selEnd = selStart + content.length;
  return { nextValue, selectionStart: selStart, selectionEnd: selEnd };
}

function toggleLinePrefix(
  value: string,
  start: number,
  end: number,
  mode: 'bullet' | 'numbered' | 'checklist' | 'heading' | 'quote'
): SelectionEdit {
  const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const lineEndRaw = value.indexOf('\n', end);
  const lineEnd = lineEndRaw === -1 ? value.length : lineEndRaw;

  const block = value.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  const prefixRegex =
    mode === 'heading'
      ? /^#{1,3}\s+/
      : mode === 'quote'
      ? /^>\s?/
      : mode === 'checklist'
      ? /^\s*-\s+\[(?: |x|X)\]\s+/
      : mode === 'numbered'
      ? /^\s*\d+\.\s+/
      : /^\s*[-*]\s+(?!\[(?: |x|X)\]\s)/;

  const nonEmptyLines = lines.filter((l) => l.trim().length > 0);
  const allHavePrefix =
    (nonEmptyLines.length > 0 ? nonEmptyLines : lines).every((l) => prefixRegex.test(l));

  const nextLines = lines.map((line, idx) => {
    if (allHavePrefix) {
      return line.replace(prefixRegex, '');
    }
    // Strip any competing block prefix before applying the new one
    const cleaned = line
      .replace(/^#{1,3}\s+/, '')
      .replace(/^>\s?/, '')
      .replace(/^\s*-\s+\[(?: |x|X)\]\s+/, '')
      .replace(/^\s*(?:[-*]|\d+\.)\s+/, '');

    if (mode === 'heading') return `## ${cleaned}`;
    if (mode === 'quote') return `> ${cleaned}`;
    if (mode === 'checklist') return `- [ ] ${cleaned}`;
    if (mode === 'numbered') return `${idx + 1}. ${cleaned}`;
    return `- ${cleaned}`;
  });

  const replacement = nextLines.join('\n');
  const nextValue = value.slice(0, lineStart) + replacement + value.slice(lineEnd);

  if (lines.length === 1 && start === end) {
    const delta = replacement.length - block.length;
    const pos = Math.max(lineStart, start + delta);
    return { nextValue, selectionStart: pos, selectionEnd: pos };
  }
  return { nextValue, selectionStart: lineStart, selectionEnd: lineStart + replacement.length };
}

function insertLink(value: string, start: number, end: number): SelectionEdit {
  const selected = value.slice(start, end);
  const label = selected || 'link text';
  const url = 'https://';
  const inserted = `[${label}](${url})`;
  const nextValue = value.slice(0, start) + inserted + value.slice(end);
  // Select the URL part so the user can immediately paste or type it
  const urlStart = start + label.length + 3;
  return { nextValue, selectionStart: urlStart, selectionEnd: urlStart + url.length };
}

function insertCode(value: string, start: number, end: number): SelectionEdit {
  const selected = value.slice(start, end);
  if (selected.includes('\n')) {
    return wrapSelection(value, start, end, '```\n', '\n```', 'code');
  }
  return wrapSelection(value, start, end, '`', '`', 'code');
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  rows = 4,
  placeholder,
  compact = false,
  allowPreview = !compact,
  disabled = false,
  required = false,
  maxLength,
  autoFocus = false,
  ariaLabel,
  className = '',
  textareaClassName = '',
  textareaRef,
  onKeyDown,
  onSelect,
}) => {
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const ref = textareaRef ?? internalRef;
  const [preview, setPreview] = useState(false);

  const applyEdit = (fn: (v: string, s: number, e: number) => SelectionEdit) => {
    const el = ref.current;
    if (!el || disabled) return;
    if (preview) setPreview(false);
    const s = el.selectionStart ?? value.length;
    const e = el.selectionEnd ?? value.length;
    const result = fn(value, s, e);
    onChange(result.nextValue);
    requestAnimationFrame(() => {
      const target = ref.current;
      if (!target) return;
      target.focus();
      target.setSelectionRange(result.selectionStart, result.selectionEnd);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;

    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.shiftKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'b') {
        e.preventDefault();
        applyEdit((v, s, end) => wrapSelection(v, s, end, '**', '**', 'bold text'));
        return;
      }
      if (k === 'i') {
        e.preventDefault();
        applyEdit((v, s, end) => wrapSelection(v, s, end, '*', '*', 'italic text'));
        return;
      }
    }

    // Smart list continuation on Enter
    if (e.key === 'Enter' && !e.shiftKey && !mod && !e.altKey) {
      const el = ref.current;
      if (!el) return;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      if (start !== end) return;

      const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      const beforeCursor = value.slice(lineStart, start);
      const afterCursor = value.slice(start);
      const lineEndRel = afterCursor.indexOf('\n');
      const restOfLine = lineEndRel === -1 ? afterCursor : afterCursor.slice(0, lineEndRel);

      const checkMatch = beforeCursor.match(/^(\s*-\s+\[(?: |x|X)\]\s+)(.*)$/);
      const bulletMatch = !checkMatch ? beforeCursor.match(/^(\s*[-*]\s+)(.*)$/) : null;
      const numMatch = beforeCursor.match(/^(\s*)(\d+)\.\s+(.*)$/);

      if (checkMatch || bulletMatch || numMatch) {
        e.preventDefault();
        const isEmpty =
          (checkMatch && checkMatch[2] === '' && restOfLine === '') ||
          (bulletMatch && bulletMatch[2] === '' && restOfLine === '') ||
          (numMatch && numMatch[3] === '' && restOfLine === '');

        if (isEmpty) {
          // Exit list by removing the empty prefix
          const nextValue = value.slice(0, lineStart) + afterCursor;
          onChange(nextValue);
          requestAnimationFrame(() => {
            ref.current?.setSelectionRange(lineStart, lineStart);
          });
          return;
        }

        const nextPrefix = checkMatch
          ? `${checkMatch[1].replace(/\[(?:x|X)\]/, '[ ]')}`
          : bulletMatch
          ? bulletMatch[1]
          : `${numMatch![1]}${Number(numMatch![2]) + 1}. `;

        const insertion = `\n${nextPrefix}`;
        const nextValue = value.slice(0, start) + insertion + value.slice(start);
        const nextPos = start + insertion.length;
        onChange(nextValue);
        requestAnimationFrame(() => {
          ref.current?.setSelectionRange(nextPos, nextPos);
        });
      }
    }
  };

  const toolBtn =
    'inline-flex items-center justify-center h-7 w-7 pointer-fine:h-6 pointer-fine:w-6 rounded text-fg-muted hover:text-fg hover:bg-hover disabled:opacity-40 disabled:pointer-events-none transition-colors';

  return (
    <div
      className={`w-full bg-surface border border-line-strong rounded-md overflow-hidden focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 ${
        disabled ? 'opacity-60' : ''
      } ${className}`}
    >
      {/* Toolbar */}
      <div
        className={`flex items-center justify-between gap-1 px-2 border-b border-line bg-subtle/60 ${
          compact ? 'py-1' : 'py-1.5'
        }`}
      >
        <div className="flex items-center flex-wrap gap-0.5">
          <button
            type="button"
            disabled={disabled || preview}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyEdit((v, s, end) => wrapSelection(v, s, end, '**', '**', 'bold text'))}
            title="Bold (Ctrl+B)"
            aria-label="Bold"
            className={toolBtn}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={disabled || preview}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyEdit((v, s, end) => wrapSelection(v, s, end, '*', '*', 'italic text'))}
            title="Italic (Ctrl+I)"
            aria-label="Italic"
            className={toolBtn}
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          {!compact && (
            <button
              type="button"
              disabled={disabled || preview}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyEdit((v, s, end) => toggleLinePrefix(v, s, end, 'heading'))}
              title="Heading"
              aria-label="Heading"
              className={toolBtn}
            >
              <Heading2 className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="w-px h-4 bg-line mx-1" aria-hidden="true" />
          <button
            type="button"
            disabled={disabled || preview}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyEdit((v, s, end) => toggleLinePrefix(v, s, end, 'bullet'))}
            title="Bullet list"
            aria-label="Bullet list"
            className={toolBtn}
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={disabled || preview}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyEdit((v, s, end) => toggleLinePrefix(v, s, end, 'numbered'))}
            title="Numbered list"
            aria-label="Numbered list"
            className={toolBtn}
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={disabled || preview}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyEdit((v, s, end) => toggleLinePrefix(v, s, end, 'checklist'))}
            title="Checklist"
            aria-label="Checklist"
            className={toolBtn}
          >
            <ListChecks className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-4 bg-line mx-1" aria-hidden="true" />
          <button
            type="button"
            disabled={disabled || preview}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyEdit(insertCode)}
            title="Code"
            aria-label="Code"
            className={toolBtn}
          >
            <Code className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={disabled || preview}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyEdit(insertLink)}
            title="Insert link"
            aria-label="Insert link"
            className={toolBtn}
          >
            <LinkIcon className="w-3.5 h-3.5" />
          </button>
          {!compact && (
            <button
              type="button"
              disabled={disabled || preview}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyEdit((v, s, end) => toggleLinePrefix(v, s, end, 'quote'))}
              title="Quote"
              aria-label="Quote"
              className={toolBtn}
            >
              <Quote className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {allowPreview && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setPreview((p) => !p)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium text-fg-muted hover:text-fg hover:bg-hover transition-colors shrink-0"
          >
            {preview ? (
              <>
                <Pencil className="w-3 h-3" />
                Edit
              </>
            ) : (
              <>
                <Eye className="w-3 h-3" />
                Preview
              </>
            )}
          </button>
        )}
      </div>

      {/* Body */}
      {preview ? (
        <div className="px-3 pointer-fine:px-2.5 py-2.5 pointer-fine:py-2 min-h-[84px] max-h-80 overflow-y-auto">
          {value.trim() ? (
            <Markdown source={value} className="text-sm" />
          ) : (
            <p className="text-sm text-fg-faint italic">Nothing to preview yet.</p>
          )}
        </div>
      ) : (
        <textarea
          ref={ref}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onSelect={onSelect}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          maxLength={maxLength}
          autoFocus={autoFocus}
          aria-label={ariaLabel}
          className={`w-full block px-3 pointer-fine:px-2.5 py-2.5 pointer-fine:py-2 bg-transparent text-base pointer-fine:text-sm text-fg placeholder:text-fg-faint focus:outline-none resize-y ${textareaClassName}`}
        />
      )}
    </div>
  );
};
