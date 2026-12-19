// Unified keyboard / mouse / touch input. Keyboard and mouse go through
// InputManager; the on-screen pads use event delegation on [data-touch].
// v2.3 adds the local Duo mode: two independent input frames.
//   Player 1: ZQSD (Z=KeyW, Q=KeyA, S=KeyS, D=KeyD) + Space
//   Player 2: Arrow keys + Enter
// On touch screens each half of the screen has its own pad (data-touch="d1-*" / "d2-*").

import { InputFrame } from './types';

export interface InputCallbacks {
  onPause?: () => void;
  onCheckpoint?: () => void;
  onRestart?: () => void;
}

type TouchControl = 'left' | 'right' | 'jump' | 'dash' | 'phase' | 'rewrite' | 'slow' | 'laneUp' | 'laneDown';
type DuoTouch = 'd1-left' | 'd1-right' | 'd1-jump' | 'd1-dash' | 'd1-laneUp' | 'd1-laneDown' | 'd2-left' | 'd2-right' | 'd2-jump' | 'd2-dash' | 'd2-laneUp' | 'd2-laneDown';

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
  private pointerControls = new Map<number, TouchControl | DuoTouch>();
  private enabledFlag = false;
  private target: HTMLElement | Document;
  private callbacks: InputCallbacks;

  // v2.3 Duo state
  private duoMode = false;
  private touch1 = new Set<string>();
  private touch2 = new Set<string>();
  private q1 = { jump: false, dash: false, laneUp: false, laneDown: false };
  private q2 = { jump: false, dash: false, laneUp: false, laneDown: false };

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
    this.q1.laneUp = this.q1.laneDown = this.q2.laneUp = this.q2.laneDown = false;
  }

  /** v2.3: route the two control schemes (ZQSD+Space and Arrows+Enter) to two players. */
  setDuoMode(v: boolean): void {
    this.duoMode = v;
    this.clearHeld();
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
    const gameplay = ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'ArrowUp', 'ShiftLeft', 'ShiftRight', 'KeyK', 'KeyE', 'KeyS', 'ArrowDown', 'KeyQ', 'KeyL', 'KeyC', 'KeyX', 'Enter'];
    if (gameplay.includes(code)) {
      if (!this.enabledFlag) return;
      e.preventDefault();
      if (e.repeat) return;
      this.keys.add(code);
      if (this.duoMode) {
        this.duoKeyPress(code);
        return;
      }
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

  private duoKeyPress(code: string): void {
    // Player 1: ZQSD + Space (Z = KeyW jumps, Q = KeyA left, D = KeyD right, S = KeyS down).
    if (code === 'KeyW') {
      if (this.laneMode) this.q1.laneUp = true;
      else this.q1.jump = true;
    } else if (code === 'KeyS') {
      this.q1.laneDown = true;
    } else if (code === 'Space') {
      if (this.laneMode) this.q1.jump = true;
      else this.q1.dash = true;
    }
    // Player 2: arrows + Enter.
    if (code === 'ArrowUp') {
      if (this.laneMode) this.q2.laneUp = true;
      else this.q2.jump = true;
    } else if (code === 'ArrowDown') {
      this.q2.laneDown = true;
    } else if (code === 'Enter') {
      if (this.laneMode) this.q2.jump = true;
      else this.q2.dash = true;
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private onPointerDown(e: PointerEvent): void {
    const el = (e.target as Element | null)?.closest?.('[data-touch]') as HTMLElement | null;
    if (el) {
      if (!this.enabledFlag) return;
      const control = el.dataset.touch as TouchControl | DuoTouch;
      if (!control) return;
      e.preventDefault();
      this.pointerControls.set(e.pointerId, control);
      if (control.startsWith('d1-') || control.startsWith('d2-')) {
        const set = control.startsWith('d1-') ? this.touch1 : this.touch2;
        const q = control.startsWith('d1-') ? this.q1 : this.q2;
        set.add(control);
        if (control.endsWith('-jump')) q.jump = true;
        else if (control.endsWith('-dash')) q.dash = true;
        else if (control.endsWith('-laneUp')) q.laneUp = true;
        else if (control.endsWith('-laneDown')) q.laneDown = true;
      } else {
        this.touch.add(control as TouchControl);
        if (control === 'jump') this.queueJump = true;
        else if (control === 'dash') this.queueDash = true;
        else if (control === 'phase') this.queuePhase = true;
        else if (control === 'rewrite') this.queueRewrite = true;
        else if (control === 'laneUp') this.queueLaneUp = true;
        else if (control === 'laneDown') this.queueLaneDown = true;
      }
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
    let still = false;
    for (const c of this.pointerControls.values()) if (c === control) still = true;
    if (control.startsWith('d1-')) {
      if (!still) this.touch1.delete(control);
    } else if (control.startsWith('d2-')) {
      if (!still) this.touch2.delete(control);
    } else {
      if (!still) this.touch.delete(control as TouchControl);
      if (control === 'jump') this.mouseJump = false;
    }
  }

  private clearHeld(): void {
    this.keys.clear();
    this.touch.clear();
    this.touch1.clear();
    this.touch2.clear();
    this.pointerControls.clear();
    this.mouseJump = false;
    this.swipeStart.clear();
    this.queueJump = this.queueDash = this.queuePhase = this.queueRewrite = false;
    this.queueLaneUp = this.queueLaneDown = false;
    this.q1 = { jump: false, dash: false, laneUp: false, laneDown: false };
    this.q2 = { jump: false, dash: false, laneUp: false, laneDown: false };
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

  /** v2.3: read both players' frames in Duo mode. Press edges are consumed immediately. */
  consumeDuoFrames(): [InputFrame, InputFrame] {
    const p1JumpDown = this.held('KeyW') || (this.laneMode && this.held('Space')) || this.touch1.has('d1-jump');
    const p2JumpDown = this.held('ArrowUp') || (this.laneMode && this.held('Enter')) || this.touch2.has('d2-jump');
    const f1: InputFrame = {
      left: this.held('KeyA') || this.touch1.has('d1-left'),
      right: this.held('KeyD') || this.touch1.has('d1-right'),
      jumpDown: p1JumpDown,
      jumpPressed: this.q1.jump,
      dashPressed: this.q1.dash || this.touch1.has('d1-dash'),
      phasePressed: false,
      rewritePressed: false,
      slowHeld: false,
      laneUpPressed: this.q1.laneUp,
      laneDownPressed: this.q1.laneDown,
    };
    const f2: InputFrame = {
      left: this.held('ArrowLeft') || this.touch2.has('d2-left'),
      right: this.held('ArrowRight') || this.touch2.has('d2-right'),
      jumpDown: p2JumpDown,
      jumpPressed: this.q2.jump,
      dashPressed: this.q2.dash || this.touch2.has('d2-dash'),
      phasePressed: false,
      rewritePressed: false,
      slowHeld: false,
      laneUpPressed: this.q2.laneUp,
      laneDownPressed: this.q2.laneDown,
    };
    this.q1 = { jump: false, dash: false, laneUp: false, laneDown: false };
    this.q2 = { jump: false, dash: false, laneUp: false, laneDown: false };
    return [f1, f2];
  }

  /** Press flag for tests. */
  pressJump(): void {
    this.queueJump = true;
  }

  clearQueues(): void {
    this.queueJump = this.queueDash = this.queuePhase = this.queueRewrite = false;
    this.queueLaneUp = this.queueLaneDown = false;
    this.q1 = { jump: false, dash: false, laneUp: false, laneDown: false };
    this.q2 = { jump: false, dash: false, laneUp: false, laneDown: false };
  }
}
