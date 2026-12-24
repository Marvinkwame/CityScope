import { useUIStore } from '../store/uiStore';

export const CLOCK_SWITCH_ID = 'open-supermarkets-switch';
export const PANEL_HANDLE_ID = 'side-panel-handle';

/**
 * Hands the keyboard to the open supermarkets switch, or to the side panel's
 * edge while the panel, with the switch in it, is out of sight.
 */
export function focusClockSwitch(): void {
  const id = useUIStore.getState().sidebarOpen ? CLOCK_SWITCH_ID : PANEL_HANDLE_ID;
  document.getElementById(id)?.focus();
}
