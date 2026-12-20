import { beforeEach, describe, expect, it } from 'vitest';
import {
  PINNABLE_TOOLS,
  TOOLBOX_MAX,
  TOOLBOX_STORAGE_KEY,
  moveTool,
  pinTool,
  readToolbox,
  sanitizeToolbox,
  saveToolbox,
  unpinTool,
} from './toolbox';

describe('toolbox storage', () => {
  beforeEach(() => localStorage.clear());

  it('starts empty', () => {
    expect(readToolbox()).toEqual([]);
  });

  it('round-trips a saved toolbox in order', () => {
    saveToolbox(['chat', 'notes', 'learn']);
    expect(readToolbox()).toEqual(['chat', 'notes', 'learn']);
  });

  it('ignores broken or unexpected stored values', () => {
    localStorage.setItem(TOOLBOX_STORAGE_KEY, '{not json');
    expect(readToolbox()).toEqual([]);
    localStorage.setItem(TOOLBOX_STORAGE_KEY, JSON.stringify({ chat: true }));
    expect(readToolbox()).toEqual([]);
  });

  it('drops unknown ids, duplicates and anything past the limit', () => {
    expect(sanitizeToolbox(['chat', 'chat', 'nope', 42, null, 'notes'])).toEqual([
      'chat',
      'notes',
    ]);
    expect(sanitizeToolbox([...PINNABLE_TOOLS, ...PINNABLE_TOOLS])).toHaveLength(TOOLBOX_MAX);
    expect(sanitizeToolbox('chat')).toEqual([]);
  });

  it('never stores the panic or emergency entries', () => {
    expect(sanitizeToolbox(['panic', 'emergency', 'calm', 'reach', 'chat'])).toEqual(['chat']);
  });
});

describe('toolbox editing', () => {
  it('pins at the end and ignores a repeat pin', () => {
    expect(pinTool(['chat'], 'notes')).toEqual(['chat', 'notes']);
    expect(pinTool(['chat'], 'chat')).toEqual(['chat']);
  });

  it('stops at six pinned tools', () => {
    const six = PINNABLE_TOOLS.slice(0, TOOLBOX_MAX);
    expect(pinTool(six, PINNABLE_TOOLS[TOOLBOX_MAX])).toEqual(six);
  });

  it('unpins and keeps the order of the rest', () => {
    expect(unpinTool(['chat', 'notes', 'learn'], 'notes')).toEqual(['chat', 'learn']);
    expect(unpinTool(['chat'], 'learn')).toEqual(['chat']);
  });

  it('moves a tool one place and stops at the ends', () => {
    const ids = ['chat', 'notes', 'learn'] as const;
    expect(moveTool(ids, 'notes', -1)).toEqual(['notes', 'chat', 'learn']);
    expect(moveTool(ids, 'notes', 1)).toEqual(['chat', 'learn', 'notes']);
    expect(moveTool(ids, 'chat', -1)).toEqual([...ids]);
    expect(moveTool(ids, 'learn', 1)).toEqual([...ids]);
    expect(moveTool(ids, 'settings', 1)).toEqual([...ids]);
  });

  it('does not change the list it is given', () => {
    const ids = ['chat', 'notes'] as const;
    pinTool(ids, 'learn');
    unpinTool(ids, 'chat');
    moveTool(ids, 'notes', -1);
    expect(ids).toEqual(['chat', 'notes']);
  });
});
