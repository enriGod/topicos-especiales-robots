import { CatalogItem, ItemTipoFilter } from '../models/tienda.models';

export interface BackdropDismissState {
  pointerDownOutside: boolean;
}

export function supportsNativeClosedBy(): boolean {
  return (
    typeof HTMLDialogElement !== 'undefined' &&
    'closedBy' in HTMLDialogElement.prototype
  );
}

export function isPointOutsideDialog(
  dialog: HTMLDialogElement,
  clientX: number,
  clientY: number
): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  );
}

export function handleDialogBackdropPointerDown(
  event: PointerEvent,
  dialog: HTMLDialogElement | undefined,
  state: BackdropDismissState
): void {
  if (!dialog || supportsNativeClosedBy()) {
    state.pointerDownOutside = false;
    return;
  }
  state.pointerDownOutside =
    event.target === dialog &&
    isPointOutsideDialog(dialog, event.clientX, event.clientY);
}

export function handleDialogBackdropPointerUp(
  event: PointerEvent,
  dialog: HTMLDialogElement | undefined,
  state: BackdropDismissState
): void {
  if (!dialog || supportsNativeClosedBy()) {
    state.pointerDownOutside = false;
    return;
  }
  const shouldClose =
    state.pointerDownOutside &&
    event.target === dialog &&
    isPointOutsideDialog(dialog, event.clientX, event.clientY);
  state.pointerDownOutside = false;
  if (shouldClose && dialog.open) {
    dialog.close('backdrop');
  }
}

const currencyFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const dateTimeFormatter = new Intl.DateTimeFormat('es-ES', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const shortDateFormatter = new Intl.DateTimeFormat('es-ES', {
  year: 'numeric',
  month: 'short',
  day: '2-digit',
});

export function formatCredits(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return '$0';
  }
  return `$${currencyFormatter.format(amount)}`;
}

export function formatDateTime(iso: string | Date | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return dateTimeFormatter.format(date);
}

export function formatShortDate(iso: string | Date | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return shortDateFormatter.format(date);
}

export function formatTipoLabel(tipo: ItemTipoFilter): string {
  switch (tipo) {
    case 'TODOS':
      return 'Todos';
    case 'ARMA':
      return 'Arma';
    case 'ESCUDO':
      return 'Escudo';
    case 'CHASIS':
      return 'Chasis';
    case 'ACCESORIO':
      return 'Accesorio';
  }
}

export function formatStatBadge(item: Pick<CatalogItem, 'tipo' | 'fuerza' | 'defensa'>): string {
  switch (item.tipo) {
    case 'ARMA':
      return item.defensa > 0
        ? `Arma | Dmg: +${item.fuerza} · Def: +${item.defensa}`
        : `Arma | Dmg: +${item.fuerza}`;
    case 'ESCUDO':
      return item.fuerza > 0
        ? `Escudo | Def: +${item.defensa} · Dmg: +${item.fuerza}`
        : `Escudo | Def: +${item.defensa}`;
    case 'CHASIS':
      return `Chasis | Base: ${item.fuerza}/${item.defensa}`;
    case 'ACCESORIO':
      return `Accesorio | Dmg: +${item.fuerza} · Def: +${item.defensa}`;
  }
}

export const esCollator = new Intl.Collator('es', {
  numeric: true,
  sensitivity: 'base',
});
