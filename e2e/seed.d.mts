import type { APIRequestContext } from '@playwright/test';

export const PAGINA: { pageId: string; token: string };
export function seed(request: APIRequestContext, base: string, persist: string): Promise<string>;
export function dispararCron(request: APIRequestContext, base: string, hora: string): Promise<void>;
