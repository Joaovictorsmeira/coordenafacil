import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
  useEffect,
  useId,
  useRef,
} from "react";
import { Link } from "react-router-dom";
import { ptBR } from "../strings/pt-BR.ts";

export function Button({
  children,
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "quiet" }) {
  return (
    <button type="button" className={`button ${variant}`} {...props}>
      {children}
    </button>
  );
}
export function TextField({
  label,
  hint,
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  const generated = useId(),
    id = props.id ?? generated;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        {...props}
        id={id}
        aria-invalid={!!error}
        aria-describedby={hint || error ? `${id}-help` : undefined}
      />
      {(hint || error) && (
        <p id={`${id}-help`} className={error ? "field-error" : "field-hint"}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
export function TextArea({
  label,
  labelAction,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; labelAction?: ReactNode }) {
  const generated = useId(),
    id = props.id ?? generated;
  return (
    <div className="field">
      {labelAction ? (
        <div className="field-label-actions">
          <label htmlFor={id}>{label}</label>
          {labelAction}
        </div>
      ) : (
        <label htmlFor={id}>{label}</label>
      )}
      <textarea {...props} id={id} />
    </div>
  );
}
export function ChoiceButtons({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="choices">
      <legend>{legend}</legend>
      {options.map((option) => (
        <Button
          key={option.value}
          variant="secondary"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </fieldset>
  );
}
export function Stepper({ current, total }: { current: number; total: number }) {
  return (
    <p className="stepper">
      {ptBR.step(current, total)}
      <span aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <i key={String(i)} className={i < current ? "filled" : ""} />
        ))}
      </span>
    </p>
  );
}
export function BigTile({
  children,
  to,
  disabled = false,
}: {
  children: ReactNode;
  to?: string;
  disabled?: boolean;
}) {
  if (to && !disabled)
    return (
      <Link className="tile" to={to}>
        {children}
        <span aria-hidden="true">↗</span>
      </Link>
    );
  return (
    <button type="button" className="tile" disabled={disabled}>
      {children}
      {disabled && <small>{ptBR.soon}</small>}
    </button>
  );
}
export function Alert({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "error" | "success";
}) {
  return (
    <div className={`alert ${tone}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = ptBR.cancel,
  confirmDisabled = false,
  cancelDisabled = false,
  contentTabIndex,
  className,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirmDisabled?: boolean;
  cancelDisabled?: boolean;
  contentTabIndex?: 0;
  className?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id={id}>{title}</h2>
      <div className="dialog-content" tabIndex={contentTabIndex}>
        {children}
      </div>
      <div className="actions">
        <Button disabled={confirmDisabled} onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button variant="secondary" disabled={cancelDisabled} onClick={onCancel}>
          {cancelLabel}
        </Button>
      </div>
    </dialog>
  );
}
export function UndoToast({
  message,
  onUndo,
  onClose,
}: {
  message: string;
  onUndo: () => void;
  onClose: () => void;
}) {
  return (
    <div className="undo-toast" role="status">
      <span>{message}</span>
      <Button variant="secondary" onClick={onUndo}>
        {ptBR.undo}
      </Button>
      <Button variant="quiet" onClick={onClose}>
        {ptBR.close}
      </Button>
    </div>
  );
}
