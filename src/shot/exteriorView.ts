import { uiText } from '../shared/site-language';
import type { CameraView } from './ShotScene';
import type { ExteriorDamageHistory } from './exteriorDamage';
import catalogue from '../../Data/shot/exterior/index.json';

export const exteriorAssets: Record<string, string> = Object.fromEntries(
  Object.entries(catalogue).map(([id, file]) => [id, '/shot/exterior/' + file]),
);

export class ExteriorView extends HTMLElement {
  private controller?: AbortController;
  private applyView?: (view: CameraView) => void;
  private currentView: CameraView = 'oblique';
  private history: ExteriorDamageHistory = {};

  get damageHistory() { return this.history; }
  set damageHistory(history: ExteriorDamageHistory) {
    if (this.history === history) return;
    this.history = history;
    this.dispatchEvent(new Event('damagehistorychange'));
  }

  replay() { this.dispatchEvent(new Event('replayeffect')); }
  clear() {
    delete this.history.hit;
    this.dispatchEvent(new Event('damagehistorychange'));
  }

  view(angle: CameraView) {
    this.currentView = angle;
    this.applyView?.(angle);
  }

  async connectedCallback() {
    const controller = new AbortController();
    this.controller = controller;
    this.style.display = 'block';
    const message = document.createElement('p');
    message.className = 'shot-scene-error';
    message.setAttribute('role', 'status');
    message.textContent = uiText('正在加载游戏外观…');
    this.replaceChildren(message);
    try {
      const { displayExterior } = await import('./displayExterior');
      if (controller.signal.aborted) return;
      const src = this.getAttribute('src');
      if (!src) throw Error('Missing model URL');
      const view = await displayExterior(this, src, controller.signal);
      if (controller.signal.aborted) return;
      this.applyView = view;
      this.view(this.currentView);
      message.remove();
      this.dataset.ready = 'true';
    } catch {
      if (controller.signal.aborted) return;
      // Offer a retry in place, so a passing network error doesn't need a full page reload.
      const text = document.createElement('span');
      text.textContent = uiText('游戏外观加载失败。');
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = uiText('重试');
      retry.addEventListener('click', () => {
        controller.abort();
        void this.connectedCallback();
      });
      message.replaceChildren(text, retry);
    }
  }

  disconnectedCallback() {
    this.controller?.abort();
    this.applyView = undefined;
    delete this.dataset.ready;
  }
}

if (!customElements.get('wt-vehicle-exterior')) customElements.define('wt-vehicle-exterior', ExteriorView);
