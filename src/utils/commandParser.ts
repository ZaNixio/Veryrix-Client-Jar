import type { ClientModule } from '../types/client';

export type ParsedCommand =
  | { type: 'help' }
  | { type: 'clear' }
  | { type: 'toggle'; moduleQuery: string }
  | { type: 'bind'; moduleQuery: string; key: string }
  | { type: 'wp_add'; name: string; x: number; y: number; z: number }
  | { type: 'finder_nearest' }
  | { type: 'profile'; name: string }
  | { type: 'watermark'; text: string }
  | { type: 'unknown'; raw: string; error?: string };

export function parseClientCommand(rawInput: string): ParsedCommand {
  const trimmed = rawInput.trim();
  if (!trimmed) return { type: 'unknown', raw: trimmed, error: 'Empty command.' };

  const normalized = trimmed.startsWith('.') ? trimmed.slice(1).trim() : trimmed;
  const parts = normalized.split(/\s+/);
  const cmd = (parts[0] ?? '').toLowerCase();

  switch (cmd) {
    case 'help':
      return { type: 'help' };
    case 'clear':
      return { type: 'clear' };
    case 'toggle':
    case 't': {
      const moduleQuery = parts.slice(1).join(' ');
      if (!moduleQuery) return { type: 'unknown', raw: trimmed, error: 'Usage: .toggle <module>' };
      return { type: 'toggle', moduleQuery };
    }
    case 'bind': {
      if (parts.length < 3) return { type: 'unknown', raw: trimmed, error: 'Usage: .bind <module> <key>' };
      const key = parts[parts.length - 1].toUpperCase();
      const moduleQuery = parts.slice(1, -1).join(' ');
      return { type: 'bind', moduleQuery, key };
    }
    case 'wp': {
      if (parts[1]?.toLowerCase() === 'add' && parts.length >= 6) {
        const name = parts[2];
        const x = Number(parts[3]);
        const y = Number(parts[4]);
        const z = Number(parts[5]);
        if ([x, y, z].some(Number.isNaN)) {
          return { type: 'unknown', raw: trimmed, error: 'Coordinates must be numbers.' };
        }
        return { type: 'wp_add', name, x, y, z };
      }
      return { type: 'unknown', raw: trimmed, error: 'Usage: .wp add <name> <x> <y> <z>' };
    }
    case 'finder': {
      if (parts[1]?.toLowerCase() === 'nearest') {
        return { type: 'finder_nearest' };
      }
      return { type: 'unknown', raw: trimmed, error: 'Usage: .finder nearest' };
    }
    case 'profile': {
      const name = parts.slice(1).join(' ');
      if (!name) return { type: 'unknown', raw: trimmed, error: 'Usage: .profile <name>' };
      return { type: 'profile', name };
    }
    case 'watermark': {
      const text = parts.slice(1).join(' ');
      if (!text) return { type: 'unknown', raw: trimmed, error: 'Usage: .watermark <text>' };
      return { type: 'watermark', text };
    }
    default:
      return { type: 'unknown', raw: trimmed, error: `Unknown command ".${cmd}". Type .help for commands.` };
  }
}

export function resolveDependenciesOnEnable(
  modules: ClientModule[],
  targetId: string,
): string[] {
  const target = modules.find((m) => m.id === targetId);
  if (!target || !target.dependencies?.length) return [];

  const toEnable: string[] = [];
  for (const depId of target.dependencies) {
    const dep = modules.find((m) => m.id === depId);
    if (dep && !dep.enabled) {
      toEnable.push(depId);
    }
  }
  return toEnable;
}
