import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function Panel({ title, subtitle, onClose, children }) {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return <dialog ref={dialog} className="drawer" aria-labelledby="drawer-heading" onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="drawer-header"><div>{subtitle && <p>{subtitle}</p>}<h2 id="drawer-heading">{title}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close panel"><X size={20} /></button></header>
    <div className="drawer-body">{children}</div>
  </dialog>;
}
