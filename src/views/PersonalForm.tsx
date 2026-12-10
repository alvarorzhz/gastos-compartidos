import { useId, useState, type FormEvent } from 'react';
import { formatDay, today } from '../lib/dates';
import { centsToInput, parseEuros } from '../lib/money';
import { categoryOptions } from '../lib/personal';
import { errorMessage, supabase } from '../lib/supabase';
import { FREQUENCIES, frequencyText, nextDate, recurringDate } from '../lib/recurring';
import type { PaymentPrefill } from '../lib/payments';
import type { Frequency, PersonalEntry, PersonalRecurring } from '../lib/types';
import { AmountField, confirmAction, ExtraordinaryToggle, Notice, Segmented, Sheet, toast, type ViewProps } from './common';
import { Icon } from './icons';
import { deleteWithUndo } from './undo';

/* Formulario de un movimiento personal (va aparte para que Pagos pendientes no cargue toda la pantalla Personal). */
export function PersonalForm({ data, reload, entry, template, kind: initialKind, prefill, onSaved, onClose }: ViewProps & {
  entry: PersonalEntry | null;
  /** Gasto nuevo con los datos de un pago con Apple Pay. */
  prefill?: PaymentPrefill & { category: string | null };
  /** Se llama cuando el movimiento nuevo se ha guardado (antes de cerrar). */
  onSaved?: () => void;
  /** Si se pasa, se edita este fijo en vez de un movimiento. */
  template?: PersonalRecurring;
  kind: PersonalEntry['kind'];
  onClose: () => void;
}) {
  const source = template ?? entry;
  const initialDate = template ? nextDate(template) : entry?.entry_on ?? prefill?.date ?? today();
  const [kind, setKind] = useState(initialKind);
  const [amount, setAmount] = useState(source ? centsToInput(source.amount_cents) : prefill?.amountCents != null ? centsToInput(prefill.amountCents) : '');
  const [category, setCategory] = useState(source?.category ?? prefill?.category ?? '');
  const [date, setDate] = useState(initialDate);
  const [note, setNote] = useState(source?.note ?? prefill?.note ?? '');
  // '' = no se repite. Solo para movimientos nuevos y fijos.
  const [frequency, setFrequency] = useState<Frequency | ''>(template?.frequency ?? '');
  // Extraordinario: cuenta en el total, pero no en la tendencia ni en el coach. No en los fijos.
  const [extraordinary, setExtraordinary] = useState(entry?.extraordinary ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const options = categoryOptions(data.personal, kind);

  async function save(e: FormEvent) {
    e.preventDefault();
    const cents = parseEuros(amount);
    if (cents == null) return setError('Escribe un importe válido, por ejemplo 12,50');
    if (!date) return setError('Elige una fecha');
    const cat = category.trim() || options[options.length - 1];
    setBusy(true);
    setError(null);
    const base = { kind, amount_cents: cents, category: cat.slice(0, 40), note: note.trim() || null };
    let result;
    if (template) {
      const rescheduled = date !== initialDate || frequency !== template.frequency;
      if (rescheduled && date <= today()) {
        setBusy(false);
        return setError('La próxima vez tiene que ser una fecha a partir de mañana');
      }
      result = await supabase
        .from('personal_recurring')
        .update(rescheduled ? { ...base, frequency, start_on: date, generated_count: 0 } : base)
        .eq('id', template.id);
    } else if (!entry && frequency) {
      result = await supabase.from('personal_recurring').insert({ ...base, frequency, start_on: date });
    } else {
      // Solo se manda si está marcado o si lo estaba.
      const fields = { ...base, entry_on: date, ...(extraordinary || entry?.extraordinary ? { extraordinary } : {}) };
      result = entry
        ? await supabase.from('personal_entries').update(fields).eq('id', entry.id)
        : await supabase.from('personal_entries').insert(fields);
    }
    const { error } = result;
    setBusy(false);
    if (error) return setError(errorMessage(error));
    if (!entry && !template) onSaved?.();
    await reload();
    toast(template ? 'Fijo actualizado' : !entry && frequency ? 'Fijo creado' : entry ? 'Movimiento actualizado' : 'Movimiento guardado');
    onClose();
  }

  async function toggleActive() {
    if (!template) return;
    const patch: Partial<PersonalRecurring> = { active: !template.active };
    if (!template.active) {
      // Al reanudar no se apuntan los periodos en pausa.
      let n = template.generated_count;
      while (recurringDate(template.start_on, template.frequency, n) < today()) n++;
      patch.generated_count = n;
    }
    setBusy(true);
    const { error } = await supabase.from('personal_recurring').update(patch).eq('id', template.id);
    setBusy(false);
    if (error) return setError(errorMessage(error));
    await reload();
    toast(template.active ? 'Fijo en pausa' : 'Fijo reanudado');
    onClose();
  }

  async function remove() {
    if (!source) return;
    if (!template) {
      deleteWithUndo({ table: 'personal_entries', id: entry!.id, done: 'Movimiento borrado', reload });
      return onClose();
    }
    const ok = await confirmAction({ title: '¿Borrar este fijo?', message: 'Lo que ya se apuntó se queda.', confirmLabel: 'Borrar', danger: true });
    if (!ok) return;
    setBusy(true);
    const { error } = await supabase.from('personal_recurring').delete().eq('id', template.id);
    setBusy(false);
    if (error) return setError(errorMessage(error));
    await reload();
    toast('Fijo borrado');
    onClose();
  }

  const formId = useId();
  const title = template ? 'Editar fijo' : entry ? 'Editar movimiento' : kind === 'income' ? 'Nuevo ingreso' : 'Nuevo gasto personal';

  return (
    <Sheet
      title={title}
      subtitle="Solo lo ves tú."
      onClose={onClose}
      footer={
        <>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            {source && <button type="button" className="danger" onClick={remove} disabled={busy}><Icon name="trash" size={18} /> Borrar</button>}
            {template && (
              <button type="button" className="secondary" onClick={toggleActive} disabled={busy}>
                <Icon name={template.active ? 'pause' : 'play'} size={18} /> {template.active ? 'Pausar' : 'Reanudar'}
              </button>
            )}
            <button type="submit" form={formId} className="primary lg" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
          </div>
        </>
      }
    >
      <form id={formId} onSubmit={save} className="stack" noValidate>
        <Segmented
          legend="Tipo"
          hideLegend
          value={kind}
          options={[{ value: 'income', label: 'Ingreso' }, { value: 'expense', label: 'Gasto' }]}
          onChange={(k) => { setKind(k); setCategory(''); }}
        />
        {prefill && (
          <Notice icon="card">Pago con Apple Pay{prefill.amountCents == null ? '. No se ha entendido el importe: escríbelo tú.' : '. Revisa los datos y guárdalo.'}</Notice>
        )}
        <AmountField label="Importe" value={amount} onChange={setAmount} autoFocus={!entry && !template && (!prefill || prefill.amountCents == null)} tone={kind === 'income' ? 'positive' : undefined} />
        <div className="field">
          <label className="field-label" htmlFor={formId + '-cat'}>Categoría</label>
          <input id={formId + '-cat'} list={formId + '-cats'} maxLength={40} value={category} onChange={(e) => setCategory(e.target.value)} placeholder={options[0]} />
          <datalist id={formId + '-cats'}>
            {options.map((o) => <option key={o} value={o} />)}
          </datalist>
          <div className="chips">
            {options.slice(0, 6).map((o) => (
              <button type="button" key={o} className={'chip' + (category === o ? ' selected' : '')} onClick={() => setCategory(o)}>{o}</button>
            ))}
          </div>
        </div>
        {!entry && (
          <Segmented
            legend="Repetir"
            value={frequency}
            options={[...(template ? [] : [{ value: '' as const, label: 'No' }]), ...FREQUENCIES.map((f) => ({ value: f.id, label: f.label }))]}
            onChange={setFrequency}
          />
        )}
        <div className="field">
          <label className="field-label" htmlFor={formId + '-date'}>{template ? 'Próxima vez' : frequency ? 'Primera vez' : 'Fecha'}</label>
          <input id={formId + '-date'} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        {frequency && !template && (
          <p className="field-hint">
            Se apuntará solo {frequencyText(frequency)} desde el {formatDay(date)}.
            {date < today() && ' Como esa fecha ya pasó, también se apuntarán ahora los anteriores hasta hoy.'}
          </p>
        )}
        {template && !template.active && <p className="field-hint">En pausa: no se apunta hasta que lo reanudes.</p>}
        {!template && !frequency && <ExtraordinaryToggle checked={extraordinary} onChange={setExtraordinary} income={kind === 'income'} />}
        <div className="field">
          <label className="field-label" htmlFor={formId + '-note'}>Nota <span className="faint">(opcional)</span></label>
          <input id={formId + '-note'} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder={frequency ? 'Ej.: nómina, gimnasio' : ''} />
        </div>
      </form>
    </Sheet>
  );
}
