import { LitElement, html, css, nothing } from 'lit';
import { tokenStyles } from '../shared-styles.js';
import { FormControlMixin } from '../shared/form-control-mixin.js';
import { DeclaredPropsMixin, flag, list, num } from '../shared/props.js';

/**
 * Drag-and-drop file upload zone with preview.
 *
 * @tag arc-file-upload
 * @status stable
 * @prop {string} name - Form field name submitted with the selected files via FormData.
 * @prop {File[]} files - Currently selected files.
 * @prop {string} accept - Comma-separated list of accepted file types (MIME types, `type/*` wildcards, or `.ext` extensions), enforced on both browse and drag-and-drop. Examples: "image/*", ".pdf,.docx", "audio/mp3".
 * @prop {boolean} multiple - When true, allows selecting multiple files. Each drop or browse interaction appends to the existing file list rather than replacing it.
 * @prop {number} maxSize - Maximum file size in bytes. Files exceeding this limit are rejected with an inline error message. Set to 0 for no limit.
 * @prop {boolean} disabled - Disables the dropzone, preventing drag-and-drop and click interactions. Reduces opacity to 0.4.
 * @fires {CustomEvent<{ value: File[] }>} arc-change - Fired when files are added or dropped
 * @fires {CustomEvent<{ value: File, index: number }>} arc-remove - Fired when a file is removed from the list
 * @slot none
 * @csspart base - The root element.
 * @csspart wrapper
 * @csspart dropzone
 * @csspart error
 * @csspart file-list
 * @csspart file-item
 */
export class ArcFileUpload extends DeclaredPropsMixin(FormControlMixin(LitElement)) {
  static properties = {
    name: { type: String, reflect: true },
    accept: { type: String },
    multiple: flag(false),
    maxSize: num({ default: 0, min: 0, clamp: 'toRange', attribute: 'max-size' }),
    // NOT flag(): native form-associated disabled semantics win; see shared/props.js.
    disabled: { type: Boolean, reflect: true },
    files: list(),
    _dragOver: { state: true },
    _error: { state: true },
  };

  static styles = [
    tokenStyles,
    css`
      :host { display: block; font-family: var(--font-body); }
      :host([disabled]) { opacity: 0.5; pointer-events: none; }

      .dropzone {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: var(--space-sm);
        padding: var(--space-lg);
        border: 2px dashed var(--border-default);
        border-radius: var(--radius-lg);
        background: var(--surface-primary);
        cursor: pointer;
        transition: border-color var(--transition-fast), background var(--transition-fast);
        text-align: center;
      }

      .dropzone:hover {
        border-color: var(--border-bright);
        background: var(--surface-raised);
      }

      .dropzone.drag-over {
        border-color: rgba(var(--interactive-rgb), 0.4);
        background: rgba(var(--interactive-rgb), 0.05);
        box-shadow: var(--interactive-focus);
      }

      .dropzone:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .upload-icon {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        --_bdr: var(--border-subtle);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        background: var(--surface-overlay);
        border: 1px solid color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        color: var(--text-muted);
        transition:
          color var(--transition-fast),
          border-color var(--transition-fast),
          transform var(--transition-fast);
      }

      .upload-icon::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--_bdr);
        clip-path: var(--_sq-ring-md, none);
        transition: background var(--transition-fast);
      }

      .dropzone:hover .upload-icon,
      .drag-over .upload-icon {
        --_bdr: var(--accent-primary-border);
        color: var(--interactive);
        border-color: color-mix(in srgb, var(--_bdr) calc(var(--_sq-br, 1) * 100%), transparent);
        transform: translateY(-2px);
      }

      .upload-text {
        font-size: var(--_text-sm);
        color: var(--text-secondary);
      }

      .upload-hint {
        font-size: var(--_text-sm);
        color: var(--text-muted);
      }

      .browse-link {
        color: var(--interactive);
        text-decoration: underline;
        cursor: pointer;
      }

      input[type="file"] {
        display: none;
      }

      .file-list {
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);
        margin-top: var(--space-md);
      }

      .file-item {
        position: relative;
        display: flex;
        align-items: center;
        gap: var(--space-sm);
        padding: var(--space-xs) var(--space-sm);
        background: var(--surface-raised);
        border: 1px solid color-mix(in srgb, var(--border-subtle) calc(var(--_sq-br, 1) * 100%), transparent);
        border-radius: calc(var(--radius-md) * var(--_sq-br, 1));
        clip-path: var(--_sq-clip-md, none);
        font-size: var(--_text-sm);
        color: var(--text-secondary);
      }

      .file-item::after {
        content: '';
        display: var(--_sq-ring-display, none);
        position: absolute;
        inset: -1px;
        z-index: 2;
        pointer-events: none;
        background: var(--border-subtle);
        clip-path: var(--_sq-ring-md, none);
      }

      .file-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        color: var(--text-muted);
      }

      .file-name {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: var(--text-primary);
      }

      .file-size {
        flex-shrink: 0;
        color: var(--text-muted);
        font-size: var(--_text-sm);
      }

      .file-remove {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        background: none;
        border: none;
        color: var(--text-muted);
        cursor: pointer;
        width: 24px;
        height: 24px;
        border-radius: var(--radius-sm);
        transition: color var(--transition-fast), background var(--transition-fast);
      }

      .file-remove:hover {
        color: var(--color-error);
        background: var(--color-error-subtle);
      }

      .file-remove:focus-visible {
        outline: none;
        box-shadow: var(--interactive-focus);
      }

      .error-message {
        margin-top: var(--space-xs);
        font-size: var(--_text-sm);
        color: var(--color-error);
      }
    `,
  ];

  constructor() {
    super();
    this.name = '';
    this.accept = '';
    this.disabled = false;
    this._dragOver = false;
    this._error = '';
  }

  updated(changed) {
    super.updated(changed);
    if (changed.has('files')) {
      this._updateFormValue();
    }
  }

  /**
   * Clear all selected files and any error message.
   *
   * @returns {void}
   */
  clear() {
    this.files = [];
    this._error = '';
    this._updateFormValue();
  }

  _formValue() {
    if (this.files.length === 0) return null;
    if (this.name) {
      const data = new FormData();
      for (const file of this.files) data.append(this.name, file);
      return data;
    }
    return this.files[0];
  }

  _formResetState() {
    return { files: [] };
  }

  _applyFormState(state) {
    this.files = Array.isArray(state?.files) ? state.files : [];
    this._error = '';
  }

  _restoreFormState(state) {
    if (typeof File !== 'undefined' && state instanceof File) {
      this.files = [state];
      return true;
    }
    if (typeof FormData !== 'undefined' && state instanceof FormData) {
      const entries = this.name ? state.getAll(this.name) : [...state.values()];
      const files = entries.filter((v) => typeof File !== 'undefined' && v instanceof File);
      if (files.length) {
        this.files = this.multiple ? files : [files[0]];
        return true;
      }
    }
    if (Array.isArray(state)) {
      const files = state
        .map((entry) => (Array.isArray(entry) ? entry[1] : entry))
        .filter((v) => typeof File !== 'undefined' && v instanceof File);
      if (files.length) {
        this.files = this.multiple ? files : [files[0]];
        return true;
      }
    }
    return false;
  }

  _formatSize(bytes) {
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0)} ${units[i]}`;
  }

  _matchesAccept(file) {
    if (!this.accept || !this.accept.trim()) return true;
    const tokens = this.accept
      .split(',')
      .map((t) => t.split(';')[0].trim().toLowerCase())
      .filter(Boolean);
    if (tokens.length === 0) return true;
    const name = (file.name || '').toLowerCase();
    const type = (file.type || '').split(';')[0].trim().toLowerCase();
    return tokens.some((tok) => {
      if (tok === '*' || tok === '*/*') return true;
      if (tok.startsWith('.')) return name.endsWith(tok);
      if (tok.endsWith('/*')) return type.startsWith(tok.slice(0, -1));
      return type === tok;
    });
  }

  _validateFiles(fileList) {
    let files = [...fileList];
    const errors = [];
    this._error = '';

    if (this.accept && this.accept.trim()) {
      const rejected = files.filter((f) => !this._matchesAccept(f));
      if (rejected.length > 0) {
        errors.push(`${rejected.map((f) => f.name).join(', ')} not accepted (${this.accept})`);
        files = files.filter((f) => this._matchesAccept(f));
      }
    }

    if (this.maxSize > 0) {
      const oversized = files.filter((f) => f.size > this.maxSize);
      if (oversized.length > 0) {
        errors.push(
          `${oversized.map((f) => f.name).join(', ')} exceeded max size of ${this._formatSize(this.maxSize)}`,
        );
        files = files.filter((f) => f.size <= this.maxSize);
      }
    }

    if (errors.length > 0) {
      this._error = errors.join('; ');
    }

    return files;
  }

  _addFiles(fileList) {
    const valid = this._validateFiles(fileList);
    if (valid.length === 0) return;

    if (this.multiple) {
      this.files = [...this.files, ...valid];
    } else {
      this.files = [valid[0]];
    }

    this._updateFormValue();
    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: [...this.files] },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _removeFile(index) {
    if (this.disabled || this.readonly) return;
    const removed = this.files[index];
    this.files = this.files.filter((_, i) => i !== index);
    this._error = '';
    this._updateFormValue();

    this.dispatchEvent(
      new CustomEvent('arc-remove', {
        detail: { value: removed, index },
        bubbles: true,
        composed: true,
      }),
    );

    this.dispatchEvent(
      new CustomEvent('arc-change', {
        detail: { value: [...this.files] },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _handleClick() {
    // `:host([disabled]) { pointer-events: none }` was the only enforcement,
    // and it says nothing about the keyboard: Enter on the dropzone opened the
    // file picker on a disabled control (finding #61).
    if (this.disabled || this.readonly) return;
    this.shadowRoot.querySelector('input[type="file"]')?.click();
  }

  _handleInputChange(e) {
    if (e.target.files.length > 0) {
      this._addFiles(e.target.files);
    }
    // Reset so the same file can be re-selected
    e.target.value = '';
  }

  _handleDragOver(e) {
    if (this.disabled || this.readonly) return;
    e.preventDefault();
    e.stopPropagation();
    this._dragOver = true;
  }

  _handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget?.contains(e.relatedTarget)) return;
    this._dragOver = false;
  }

  _handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    this._dragOver = false;
    // A drop is a pointer gesture, but the drag-and-drop API delivers it
    // regardless of pointer-events, so this needs its own guard too.
    if (this.disabled || this.readonly) return;

    if (e.dataTransfer?.files.length > 0) {
      this._addFiles(e.dataTransfer.files);
    }
  }

  _handleKeydown(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this._handleClick();
    }
  }

  render() {
    return html`
      <div part="base wrapper">
        <div
          class="dropzone ${this._dragOver ? 'drag-over' : ''}"
          part="dropzone"
          role="button"
          tabindex=${this.disabled ? '-1' : '0'}
          aria-disabled=${this.disabled ? 'true' : 'false'}
          aria-label="Upload files. Click or drag and drop."
          @click=${this._handleClick}
          @keydown=${this._handleKeydown}
          @dragover=${this._handleDragOver}
          @dragleave=${this._handleDragLeave}
          @drop=${this._handleDrop}
        >
          <span class="upload-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M10 13V3.5M10 3.5L6.5 7M10 3.5L13.5 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M3.5 13.5V15.5C3.5 16.05 3.95 16.5 4.5 16.5H15.5C16.05 16.5 16.5 16.05 16.5 15.5V13.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
          <span class="upload-text">
            Drag & drop files here or <span class="browse-link">browse</span>
          </span>
          ${
            this.accept
              ? html`
            <span class="upload-hint">Accepted: ${this.accept}</span>
          `
              : ''
          }
          ${
            this.maxSize > 0
              ? html`
            <span class="upload-hint">Max size: ${this._formatSize(this.maxSize)}</span>
          `
              : ''
          }
        </div>

        <input
          type="file"
          accept=${this.accept || nothing}
          ?multiple=${this.multiple}
          ?disabled=${this.disabled}
          @change=${this._handleInputChange}
          aria-hidden="true"
          tabindex="-1"
        />

        ${
          this._error
            ? html`
          <div class="error-message" role="alert" part="error">${this._error}</div>
        `
            : ''
        }

        ${
          this.files.length > 0
            ? html`
          <div class="file-list" part="file-list" role="list" aria-label="Selected files">
            ${this.files.map(
              (file, i) => html`
              <div class="file-item" part="file-item" role="listitem">
                <span class="file-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M10 2H4.5A1.5 1.5 0 003 3.5v9A1.5 1.5 0 004.5 14h7a1.5 1.5 0 001.5-1.5V5L10 2z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>
                    <path d="M10 2v3h3" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>
                  </svg>
                </span>
                <span class="file-name">${file?.name ?? ''}</span>
                <span class="file-size">${this._formatSize(file?.size ?? 0)}</span>
                <button
                  class="file-remove"
                  type="button"
                  ?disabled=${this.disabled || this.readonly}
                  @click=${(e) => {
                    e.stopPropagation();
                    this._removeFile(i);
                  }}
                  aria-label="Remove ${file?.name ?? ''}"
                ><svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
              </div>
            `,
            )}
          </div>
        `
            : ''
        }
      </div>
    `;
  }
}
