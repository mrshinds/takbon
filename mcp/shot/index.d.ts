/** What to look for and hide. */
export type HideType =
  | 'phone' | 'email' | 'messenger' | 'link' | 'name' | 'address' | 'birth' | 'rrn'
  | 'card' | 'account' | 'passport' | 'license' | 'ip' | 'password' | 'secret';

export interface Rect { x: number; y: number; width: number; height: number }

/** A Playwright Locator (or ElementHandle). */
export interface TargetElement {
  boundingBox(...args: any[]): Promise<Rect | null>;
  scrollIntoViewIfNeeded(...args: any[]): Promise<void>;
}

/** A Playwright Page running on Chromium. */
export interface ChromiumPage { context(): any; locator(selector: string, ...args: any[]): any }

export interface ShootOptions {
  /** Selector, Locator, or a rectangle in the same coordinates as `boundingBox()`. Default: the visible viewport. */
  target?: string | TargetElement | Rect;
  /** Types to hide. Default: `'all'`. */
  hide?: 'all' | HideType[];
  /** More words to hide, whatever `hide` says. At least 2 characters each. */
  words?: string[];
  /** Default: `'jpeg'`. */
  type?: 'jpeg' | 'png';
  /** JPEG quality, 1–100. Default: 85. */
  quality?: number;
  /** Opaque cover color, `#rrggbb`. Default: `#1f1f1f`. */
  color?: string;
  /** Milliseconds. Default: 30000. */
  timeout?: number;
}

export type Counts = Partial<Record<HideType | 'word', number>>;

export interface ShootResult {
  image: Buffer;
  type: 'jpeg' | 'png';
  width: number;
  height: number;
  /** How many were found and covered, by type. */
  masked: Counts;
  /** Found, but not certain to be covered. `other`: text that appeared and disappeared during the capture. */
  missed: Counts & { other?: number };
  /** Areas whose text cannot be read: images (including canvas, video and background images) and frames from other sites. */
  unread: { images: number; frames: number };
  /** True only when `missed` is empty and nothing is unread. */
  clean: boolean;
}

export type ErrorCode = 'BAD_PAGE' | 'BAD_OPTION' | 'NO_TARGET' | 'MANY_TARGETS' | 'TOO_BIG' | 'PAGE_CHANGED' | 'TIMEOUT' | 'FAILED';
export class TakbonError extends Error { readonly name: 'TakbonError'; readonly code: ErrorCode }

export const TYPES: readonly HideType[];
export function shoot(page: ChromiumPage, options?: ShootOptions): Promise<ShootResult>;
