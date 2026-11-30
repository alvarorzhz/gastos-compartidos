import { useState } from 'react';
import { today } from '../lib/dates';
import { reportError } from '../lib/errorLog';
import { formatEuros } from '../lib/money';
import { partnerOf } from '../lib/people';
import { nudgeTitle, settleNudge, snooze, snoozedUntil, SNOOZE_DAYS } from '../lib/settleUp';
import { errorMessage, supabase } from '../lib/supabase';
import { confirmAction, toast, type ViewProps } from './common';
import { Icon } from './icons';

/*
 * Aviso en Inicio cuando toca saldar (50 € o más pendientes, o 30 días sin quedar en paz).
 * «Ya está saldado» anota el reembolso por el saldo entero, de quien debe a quien le deben,
 * y el saldo vuelve a cero (sale el confeti de siempre). «Más tarde» lo calla una semana en este móvil.
 */
export default function SettleReminder({ data, me, reload }: ViewProps) {
  const [hiddenUntil, setHiddenUntil] = useState(() => snoozedUntil(data.household.id));
  const [busy, setBusy] = useState(false);
  const partner = partnerOf(data.members, me);
  const todayIso = today();
  if (!partner) return null;
  const nudge = settleNudge(me, data.expenses, data.settlements, todayIso);
  if (!nudge || (hiddenUntil && todayIso < hiddenUntil)) return null;

  const amount = formatEuros(Math.abs(nudge.cents));
  const who = nudge.cents > 0 ? `${partner.display_name} te pasa ${amount}` : `le pasas ${amount} a ${partner.display_name}`;

  async function settle() {
    if (!nudge || !partner) return;
    const ok = await confirmAction({
      title: '¿Ya os lo habéis pasado?',
      message: `Se anota que ${nudge.cents > 0 ? `${partner.display_name} te ha pasado ${amount}` : `le has pasado ${amount} a ${partner.display_name}`} y el saldo vuelve a cero. Si te equivocas, lo puedes borrar en Gastos → Saldo.`,
      confirmLabel: 'Sí, ya está saldado',
    });
    if (!ok) return;
    setBusy(true);
    const from = nudge.cents > 0 ? partner.user_id : me;
    const { error } = await supabase.from('settlements').insert({
      household_id: data.household.id,
      amount_cents: Math.abs(nudge.cents),
      paid_on: today(),
      from_user: from,
      to_user: from === me ? partner.user_id : me,
      note: 'Saldado desde el aviso',
      created_by: me,
    });
    setBusy(false);
    if (error) {
      toast('No se ha podido anotar: ' + errorMessage(error), 'error');
      return;
    }
    // El confeti de «¡Estáis en paz!» lo saca la app al ver el saldo a cero.
    await reload();
  }

  function later() {
    snooze(data.household.id, todayIso);
    setHiddenUntil(snoozedUntil(data.household.id) ?? '9999-12-31');
    toast(`Vale, te lo recuerdo dentro de ${SNOOZE_DAYS} días`, 'info');
  }

  return (
    <section className="notice notice-warn settle-reminder" aria-label="Toca saldar">
      <span className="settle-icon" aria-hidden>🤝</span>
      <div className="grow">
        <strong>{nudgeTitle(nudge)}</strong>
        <p className="small">Para quedar en paz, {who}.</p>
        <div className="row wrap settle-actions">
          <button className="sm primary" onClick={() => void settle().catch((e) => { setBusy(false); reportError(e, 'saldar'); })} disabled={busy}>
            <Icon name="check" size={16} /> {busy ? 'Anotando…' : 'Ya está saldado'}
          </button>
          <button className="sm tinted" onClick={later}>Más tarde</button>
          <button className="sm link-btn" onClick={() => (location.hash = '#saldo')}>Ver saldo</button>
        </div>
      </div>
    </section>
  );
}
