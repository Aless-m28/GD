// Unified keyboard / mouse / touch input. Keyboard and mouse go through
// InputManager; the on-screen pads use event delegation on [data-touch].

import { InputFrame } from './types';

export interface InputCallbacks {
  onPause?: () => void;
  onCheckpoint?: () => void;
  onRestart?: () => void;
}

type TouchControl = 'left' | 'right' | 'jump' | 'dash' | 'phase' | 'rewrite' | 'slow' | 'laneUp' | 'laneDown';

export class InputManager {
  private keys = new Set<string>();
  private touch = new Set<TouchControl>();
  private mouseJump = false;
  private queueJump = false;
  private queueDash = false;
  private queuePhase = false;
  private queueRewrite = false;
  private queueLaneUp = false;
  private queueLaneDown = false;
  private laneMode = false;
  private swipeStart = new Map<number, number>();
  private pointerControls = new Map<number, TouchControl>();
  private enabledFlag = false;
  private target: HTMLElement | Document;
  private callbacks: InputCallbacks;

  constructor(callbacks: InputCallbacks = {}) {
    this.callbacks = callbacks;
    this.target = typeof document !== 'undefined' ? document : (null as unknown as Document);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => this.onKeyDown(e), { passive: false });
      window.addEventListener('keyup', (e) => this.onKeyUp(e));
      window.addEventListener('blur', () => this.clearHeld());
      document.addEventListener('pointerdown', (e) => this.onPointerDown(e));
      document.addEventListener('pointermove', (e) => this.onPointerMove(e));
      document.addEventListener('pointerup', (e) => this.onPointerUp(e));
      document.addEventListener('pointercancel', (e) => this.onPointerUp(e));
      window.addEventListener('contextmenu', (e) => {
        if (this.enabledFlag && (e.target as Element | null)?.id === 'stage') e.preventDefault();
      });
    }
    void this.target;
  }

  setEnabled(v: boolean): void {
    this.enabledFlag = v;
    if (!v) this.clearHeld();
  }

  /** On 3-lane levels, ArrowUp/ArrowDown (and vertical swipes) change lane instead of jumping/toggling phase. */
  setLaneMode(v: boolean): void {
    this.laneMode = v;
    this.queueLaneUp = this.queueLaneDown = false;
  }

  get enabled(): boolean {
    return this.enabledFlag;
  }

  private isTyping(e: Event): boolean {
    const el = e.target as HTMLElement | null;
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.isTyping(e)) return;
    const code = e.code;
    const gameplay = ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'ArrowUp', 'ShiftLeft', 'ShiftRight', 'KeyK', 'KeyE', 'KeyS', 'ArrowDown', 'KeyQ', 'KeyL', 'KeyC', 'KeyX'];
    if (gameplay.includes(code)) {
      if (!this.enabledFlag) return;
      e.preventDefault();
      if (e.repeat) return;
      this.keys.add(code);
      if (code === 'ArrowUp' && this.laneMode) this.queueLaneUp = true;
      else if (code === 'ArrowDown' && this.laneMode) this.queueLaneDown = true;
      else if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') this.queueJump = true;
      else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') this.queueDash = true;
      else if (code === 'KeyE' || code === 'KeyS' || code === 'ArrowDown') this.queuePhase = true;
      else if (code === 'KeyX') this.queueRewrite = true;
      else if (code === 'KeyC') this.callbacks.onCheckpoint?.();
      return;
    }
    if (e.repeat) return;
    if (code === 'Escape' || code === 'KeyP') {
      if (this.enabledFlag) {
        e.preventDefault();
        this.callbacks.onPause?.();
      }
    } else if (code === 'KeyR') {
      if (this.enabledFlag) this.callbacks.onRestart?.();
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private onPointerDown(e: PointerEvent): void {
    const el = (e.target as Element | null)?.closest?.('[data-touch]') as HTMLElement | null;
    if (el) {
      if (!this.enabledFlag) return;
      const control = el.dataset.touch as TouchControl;
      if (!control) return;
      e.preventDefault();
      this.pointerControls.set(e.pointerId, control);
      this.touch.add(control);
      if (control === 'jump') this.queueJump = true;
      else if (control === 'dash') this.queueDash = true;
      else if (control === 'phase') this.queuePhase = true;
      else if (control === 'rewrite') this.queueRewrite = true;
      else if (control === 'laneUp') this.queueLaneUp = true;
      else if (control === 'laneDown') this.queueLaneDown = true;
      try {
        el.setPointerCapture?.(e.pointerId);
      } catch {
        /* ignore */
      }
      return;
    }
    if (this.enabledFlag && (e.target as Element | null)?.id === 'stage') {
      if (e.pointerType !== 'mouse') {
        // Vertical swipe on the scene changes lane.
        this.swipeStart.set(e.pointerId, e.clientY);
        return;
      }
      if (e.pointerType === 'mouse') {
        if (e.button === 0) {
          e.preventDefault();
          this.mouseJump = true;
          this.queueJump = true;
        } else if (e.button === 2) {
          e.preventDefault();
          this.queueDash = true;
        }
      }
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.enabledFlag || !this.swipeStart.has(e.pointerId)) return;
    const startY = this.swipeStart.get(e.pointerId)!;
    const dy = e.clientY - startY;
    if (Math.abs(dy) < 26) return;
    if (dy < 0) this.queueLaneUp = true;
    else this.queueLaneDown = true;
    this.swipeStart.set(e.pointerId, e.clientY);
  }

  private onPointerUp(e: PointerEvent): void {
    this.swipeStart.delete(e.pointerId);
    const control = this.pointerControls.get(e.pointerId);
    if (!control) return;
    this.pointerControls.delete(e.pointerId);
    // Another pointer may still hold the same pad.
    let still = false;
    for (const c of this.pointerControls.values()) if (c === control) still = true;
    if (!still) this.touch.delete(control);
    if (control === 'jump') this.mouseJump = false;
  }

  private clearHeld(): void {
    this.keys.clear();
    this.touch.clear();
    this.pointerControls.clear();
    this.mouseJump = false;
    this.swipeStart.clear();
    this.queueJump = this.queueDash = this.queuePhase = this.queueRewrite = false;
    this.queueLaneUp = this.queueLaneDown = false;
  }

  private held(...codes: string[]): boolean {
    for (const c of codes) if (this.keys.has(c)) return true;
    return false;
  }

  /** Read the current frame. Press edges are consumed immediately. */
  consumeFrame(): InputFrame {
    const frame: InputFrame = {
      left: this.held('KeyA', 'ArrowLeft') || this.touch.has('left'),
      right: this.held('KeyD', 'ArrowRight') || this.touch.has('right'),
      jumpDown: this.held('Space', 'KeyW', ...(this.laneMode ? [] : ['ArrowUp'])) || this.touch.has('jump') || this.mouseJump,
      jumpPressed: this.queueJump,
      dashPressed: this.queueDash,
      phasePressed: this.queuePhase,
      rewritePressed: this.queueRewrite,
      slowHeld: this.held('KeyQ', 'KeyL') || this.touch.has('slow'),
      laneUpPressed: this.queueLaneUp,
      laneDownPressed: this.queueLaneDown,
    };
    this.queueJump = false;
    this.queueDash = false;
    this.queuePhase = false;
    this.queueRewrite = false;
    this.queueLaneUp = false;
    this.queueLaneDown = false;
    return frame;
  }

  /** Press flag for tests. */
  pressJump(): void {
    this.queueJump = true;
  }

  clearQueues(): void {
    this.queueJump = this.queueDash = this.queuePhase = this.queueRewrite = false;
    this.queueLaneUp = this.queueLaneDown = false;
  }
}
