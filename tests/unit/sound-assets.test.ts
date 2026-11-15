// Sound_Clip delivery and Sound_Sources checks (Requirement 11).
//
// The two Sound_Clips are delivered by the Builder into public/assets/sounds/
// and listed in assets/sounds/README.md (ADR 0004: app code never creates
// them). Until then these tests fail with a message naming the file or entry
// and the check. They are never skipped.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../..', import.meta.url));

// git calls can be slow on Windows.
const slow = { timeout: 30_000 };

const soundDirectory = 'public/assets/sounds';
const clipFiles = ['set_confirmed.mp3', 'candy_pop.mp3'] as const;
const sourcesFile = 'assets/sounds/README.md';
const audioExtension = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|weba)$/i;
const maxClipBytes = 51_200;
const maxDurationSeconds = 2.0;

function git(args: readonly string[]): string {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  });
}

function splitNul(output: string): string[] {
  return output.split('\0').filter((entry) => entry !== '');
}

function readText(relative: string): string {
  const absolute = path.join(root, relative);
  if (!existsSync(absolute) || !statSync(absolute).isFile()) {
    throw new Error(`${relative} is missing (check: the file exists).`);
  }
  return readFileSync(absolute, 'utf8');
}

interface SoundEntry {
  readonly fileName: string;
  readonly title: string;
  readonly author: string;
  readonly sourceUrl: string;
  readonly licence: string;
  readonly duration: string;
  readonly change: string;
}

const entryFields = ['fileName', 'title', 'author', 'sourceUrl', 'licence', 'duration', 'change'] as const;

function stripCode(cell: string): string {
  return cell.trim().replace(/^`+|`+$/g, '').trim();
}

/** Table rows of the Sound_Sources file, without the header and the separator. */
function parseEntries(markdown: string): SoundEntry[] {
  const rows = markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|'));
  const dataRows = rows.filter((row, index) => index >= 2 && !/^\|[\s:|-]+\|?$/.test(row));
  return dataRows.map((row) => {
    const cells = row
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map(stripCode);
    const [fileName = '', title = '', author = '', sourceUrl = '', licence = '', duration = '', change = ''] = cells;
    return { fileName, title, author, sourceUrl, licence, duration, change };
  });
}

/** Audio files under public/ and src/ that git tracks or would commit (not ignored). */
function audioFiles(): string[] {
  const tracked = splitNul(git(['ls-files', '-z', '--', 'public', 'src']));
  const committable = splitNul(git(['ls-files', '-z', '--others', '--exclude-standard', '--', 'public', 'src']));
  return [...new Set([...tracked, ...committable])].filter((file) => audioExtension.test(file)).sort();
}

describe('Sound_Clips and their sources', () => {
  it('the Repository holds exactly the two Sound_Clips and no other audio file', slow, () => {
    const expected = clipFiles.map((name) => `${soundDirectory}/${name}`).sort();
    expect(
      audioFiles(),
      `audio files under public/ and src/ must be exactly ${expected.join(' and ')} (Requirement 11.1)`,
    ).toEqual(expected);
  });

  it('the Sound_Sources file holds one complete CC0 entry per Sound_Clip', () => {
    const entries = parseEntries(readText(sourcesFile));
    const names = entries.map((entry) => entry.fileName);

    expect(entries, `${sourcesFile}: expected exactly two entries (check: one entry per Sound_Clip)`).toHaveLength(2);
    expect([...names].sort(), `${sourcesFile}: entries must name the two Sound_Clips, each once`).toEqual(
      [...clipFiles].sort(),
    );

    for (const entry of entries) {
      for (const field of entryFields) {
        expect(entry[field], `${sourcesFile}: entry ${entry.fileName || '(no file name)'} lacks ${field}`).not.toBe('');
      }
      expect(
        entry.sourceUrl.startsWith('https://'),
        `${sourcesFile}: entry ${entry.fileName} source URL must start with https://`,
      ).toBe(true);
      expect(entry.licence, `${sourcesFile}: entry ${entry.fileName} licence must be exactly CC0-1.0`).toBe('CC0-1.0');

      expect(
        /^\d+(\.\d+)?$/.test(entry.duration),
        `${sourcesFile}: entry ${entry.fileName} duration must be a decimal number of seconds`,
      ).toBe(true);
      const seconds = Number(entry.duration);
      expect(
        seconds > 0 && seconds <= maxDurationSeconds,
        `${sourcesFile}: entry ${entry.fileName} duration must be greater than 0 and at most ${maxDurationSeconds} s`,
      ).toBe(true);
    }
  });

  it('every audio file has an entry and every entry names an existing file', slow, () => {
    const entries = parseEntries(readText(sourcesFile));
    const listed = new Set(entries.map((entry) => `${soundDirectory}/${entry.fileName}`));

    for (const file of audioFiles()) {
      expect(listed.has(file), `${file} has no entry in ${sourcesFile} (check: every audio file is listed)`).toBe(true);
    }
    for (const entry of entries) {
      const relative = `${soundDirectory}/${entry.fileName}`;
      const absolute = path.join(root, relative);
      expect(
        existsSync(absolute) && statSync(absolute).isFile(),
        `${sourcesFile}: entry ${entry.fileName} names ${relative}, which does not exist (check: entry names a file)`,
      ).toBe(true);
    }
  });

  it.each(clipFiles)('%s is an MP3 of at most 50 KB', (name) => {
    const relative = `${soundDirectory}/${name}`;
    const absolute = path.join(root, relative);
    if (!existsSync(absolute) || !statSync(absolute).isFile()) {
      throw new Error(`${relative} is missing: the Builder has not delivered it yet (check: the file exists).`);
    }
    const bytes = new Uint8Array(readFileSync(absolute));

    expect(bytes.length, `${relative} must be greater than 0 bytes`).toBeGreaterThan(0);
    expect(bytes.length, `${relative} must be at most ${maxClipBytes} bytes`).toBeLessThanOrEqual(maxClipBytes);

    const hasId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
    const hasFrameSync = bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0;
    expect(hasId3 || hasFrameSync, `${relative} must start with ID3 or an MP3 frame sync`).toBe(true);
  });

  it('the Sound_Sources file states that the clips are CC0 and that the Site plays no music', () => {
    const text = readText(sourcesFile);
    expect(text, `${sourcesFile} must state that the Sound_Clips are CC0`).toMatch(/CC0/);
    expect(text, `${sourcesFile} must state that the Sound_Clips are free to redistribute`).toMatch(
      /free to redistribute/i,
    );
    expect(text, `${sourcesFile} must state that the Site plays no music`).toMatch(/plays no music/i);
  });

  it('readme.md links the Sound_Sources file', () => {
    expect(readText('readme.md'), 'readme.md must link assets/sounds/README.md').toMatch(
      /\]\(\.?\/?assets\/sounds\/README\.md\)/,
    );
  });
});
