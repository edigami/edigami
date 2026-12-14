// RFC 00002, decision 14: no generated file carries a real person, number or
// trading partner. This test reads the X12 itself, so it holds for whatever
// path a value took into the file: a seeded default, a profile value, a
// scenario's pinned value or a hand-written cross-check file.
//
// - 14.1: every SSN (NM108 `34`, and REF*0F) is in area 900-999, group
//   01-49; every sender, receiver and party ID starts with `EDIGAMI`.
// - 14.2: every person's last and first name contains `TEST`.
// - 14.3: every street (N301) is a fake one, marked `TEST`, or a PO box.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fixtures, handWrittenPaths } from './fixtures.ts';
import { isSyntheticSsn } from './identity.ts';
import { render834 } from './render.ts';
import { scenarios } from './scenarios/index.ts';
import { defaultDelimiters, linePerSegment } from './segment.ts';
import { serialize } from './serialize.ts';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

/**
 * The segments of an X12 file, as arrays of elements. The delimiters are read
 * from the ISA, which is fixed width: the element separator is its 4th
 * character and the segment terminator its 106th.
 */
function segments(text: string): string[][] {
  const x12 = text.replace(/^﻿/, '');
  const element = x12.charAt(3);
  const terminator = x12.charAt(105);
  return x12
    .split(terminator)
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .map((s) => s.split(element));
}

/** What decision 14 says about the values in one file, broken where it is. */
function breaches(text: string): string[] {
  const found: string[] = [];
  const check = (ok: boolean, what: string) => {
    if (!ok) found.push(what);
  };
  for (const e of segments(text)) {
    const at = (i: number) => (e[i] ?? '').trim();
    const line = e.join('*');
    switch (e[0]) {
      case 'ISA':
        check(at(6).startsWith('EDIGAMI'), `ISA06 not EDIGAMI: ${line}`);
        check(at(8).startsWith('EDIGAMI'), `ISA08 not EDIGAMI: ${line}`);
        break;
      case 'GS':
        check(at(2).startsWith('EDIGAMI'), `GS02 not EDIGAMI: ${line}`);
        check(at(3).startsWith('EDIGAMI'), `GS03 not EDIGAMI: ${line}`);
        break;
      case 'N1':
        if (at(4) !== '') {
          check(at(4).startsWith('EDIGAMI'), `N104 not EDIGAMI: ${line}`);
        }
        break;
      case 'NM1':
        // A person's name. The mailing address loop's NM1*31*1 has none.
        if (at(2) === '1' && at(3) !== '') {
          check(at(3).includes('TEST'), `NM103 without TEST: ${line}`);
          check(at(4).includes('TEST'), `NM104 without TEST: ${line}`);
        }
        if (at(8) === '34') {
          check(isSyntheticSsn(at(9)), `NM109 not synthetic: ${line}`);
        }
        break;
      case 'REF':
        if (at(1) === '0F') {
          check(isSyntheticSsn(at(2)), `REF02 not synthetic: ${line}`);
        }
        break;
      case 'N3':
        check(
          at(1).includes('TEST') || /^PO BOX \d+$/.test(at(1)),
          `N301 without TEST: ${line}`,
        );
        break;
    }
  }
  return found;
}

/** Counts the person names and SSNs in a file, to show the test saw some. */
function people(text: string): { names: number; ssns: number } {
  const all = segments(text);
  return {
    names: all.filter((e) => e[0] === 'NM1' && e[2] === '1' && e[3]).length,
    ssns: all.filter(
      (e) =>
        (e[0] === 'NM1' && e[8] === '34') || (e[0] === 'REF' && e[1] === '0F'),
    ).length,
  };
}

describe('synthetic identities (RFC 00002, decision 14)', () => {
  it('holds in every valid .x12 file the faker writes', () => {
    const valid = fixtures().filter(
      (f) => f.path.includes('/valid/') && f.path.endsWith('.x12'),
    );
    expect(valid.length).toBeGreaterThan(0);
    let names = 0;
    for (const f of valid) {
      expect(breaches(f.content), f.path).toEqual([]);
      names += people(f.content).names;
    }
    expect(names).toBeGreaterThan(0);
  });

  it('holds in every hand-written cross-check file', async () => {
    for (const path of handWrittenPaths()) {
      const text = await readFile(`${repoRoot}${path}`, 'latin1');
      expect(breaches(text), path).toEqual([]);
      expect(people(text).names, path).toBeGreaterThan(0);
    }
  });

  it('holds for seeds 1 to 100 of every scenario', () => {
    let seen = { names: 0, ssns: 0 };
    for (const s of scenarios) {
      for (let seed = 1; seed <= 100; seed++) {
        const text = serialize(
          render834(s.build(seed)),
          defaultDelimiters,
          linePerSegment,
        );
        expect(breaches(text), `${s.id} seed ${seed}`).toEqual([]);
        const p = people(text);
        seen = { names: seen.names + p.names, ssns: seen.ssns + p.ssns };
      }
    }
    expect(seen.names).toBeGreaterThan(1000);
    expect(seen.ssns).toBeGreaterThan(1000);
  });

  // The check itself: each rule catches a breach.
  it('reports a real-looking name, SSN, street or ID', () => {
    const isa = (sender: string) =>
      `ISA*00*${''.padEnd(10)}*00*${''.padEnd(10)}*ZZ*${sender.padEnd(15)}*ZZ*${'EDIGAMI-DELTA'.padEnd(15)}*270315*1405*^*00501*000000001*0*T*:~`;
    const ok = [
      isa('EDIGAMI-HCA'),
      'GS*BE*EDIGAMI-HCA*EDIGAMI-DELTA*20270315*1405*1*X*005010X220A1~',
      'N1*P5*HCA*FI*EDIGAMI-HCA~',
      'NM1*IL*1*TESTHOLLOW*TESTPAT****34*987014320~',
      'REF*0F*987014320~',
      'N3*200 TEST AVE~',
    ];
    expect(breaches(ok.join('\n'))).toEqual([]);
    const bad = [
      isa('ACME'),
      'GS*BE*EDIGAMI-HCA*ACME*20270315*1405*1*X*005010X220A1~',
      'N1*IN*ACME*FI*123456789~',
      'NM1*IL*1*SMITH*JOHN****34*123456789~',
      'REF*0F*987004320~',
      'N3*200 MAIN ST~',
    ];
    expect(breaches(bad.join('\n'))).toEqual([
      expect.stringMatching(/^ISA06/),
      expect.stringMatching(/^GS03/),
      expect.stringMatching(/^N104/),
      expect.stringMatching(/^NM103/),
      expect.stringMatching(/^NM104/),
      expect.stringMatching(/^NM109/),
      expect.stringMatching(/^REF02/),
      expect.stringMatching(/^N301/),
    ]);
  });
});
