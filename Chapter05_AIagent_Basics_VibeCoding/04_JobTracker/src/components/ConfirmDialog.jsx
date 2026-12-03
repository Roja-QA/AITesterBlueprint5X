import Modal from './Modal.jsx';
import Button from './ui/Button.jsx';

export default function ConfirmDialog({ open, title, message, confirmLabel = 'Delete', tone = 'danger', onConfirm, onCancel }) {
  return (
    <Modal open={open} onClose={onCancel} labelledBy="confirm-title" size="max-w-md">
      <div className="p-5">
        <h2 id="confirm-title" className="text-base font-semibold">{title}</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{message}</p>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant={tone === 'danger' ? 'danger' : 'primary'} autoFocus onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}
