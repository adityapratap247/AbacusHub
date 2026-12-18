import { describe, expect, it } from 'vitest';
import { explainSorobanMove, numberToRods, rodsToNumber } from './abacusMath';
import { CURRICULUM_LEVELS, generateQuestionSet } from './curriculum';
import { assessChurnRisk, evaluatePromotion, predictMastery, rankCompetitionEntries } from './analytics';
import { attendanceToCsv, buildWhatsAppUrl, createSeededAcademy, parseCsvStudents } from './store';

describe('Client End-to-End Domain Integration', () => {
  it('seeds a realistic academy with batches, students, sessions, invoices, and competitions', () => {
    const academy = createSeededAcademy();
    expect(academy.batches.length).toBeGreaterThanOrEqual(3);
    expect(academy.students.length).toBeGreaterThanOrEqual(6);
    expect(academy.sessions.length).toBeGreaterThanOrEqual(10);
    expect(academy.invoices.length).toBeGreaterThanOrEqual(4);
    expect(academy.competitions.length).toBeGreaterThanOrEqual(1);
  });

  it('validates bulk CSV student imports and catches malformed rows', () => {
    const csv = [
      'Name,BatchName,ParentName,ParentPhone,Level',
      'Riya Jain,Junior Champions,Sunita Jain,919876543200,2',
      'X,Junior Champions,Bad,123,1',
      'Arjun Nair,Speed Olympiad Squad,Kiran Nair,919811112222,9'
    ].join('\n');
    const result = parseCsvStudents(csv);
    expect(result.valid).toHaveLength(1);
    expect(result.valid[0].name).toBe('Riya Jain');
    expect(result.errors).toHaveLength(2);
  });

  it('builds valid WhatsApp share links and exports attendance CSV', () => {
    const url = buildWhatsAppUrl('+91 98765-43210', 'Hello parent!');
    expect(url).toContain('https://wa.me/919876543210?text=');
    const academy = createSeededAcademy();
    const csv = attendanceToCsv(academy, academy.batches[0].id);
    expect(csv).toContain('Student,Username');
    expect(csv).toContain('Attendance %');
  });

  it('connects curriculum generator -> Soroban coach -> analytics radar cleanly', () => {
    expect(CURRICULUM_LEVELS).toHaveLength(8);
    const qs = generateQuestionSet(2, 5, 4, 2026);
    expect(qs).toHaveLength(5);
    const guide = explainSorobanMove(3, 4, 7);
    expect(rodsToNumber(numberToRods(guide.toValue, 7))).toBe(7);

    const academy = createSeededAcademy();
    const aaravSessions = academy.sessions.filter((s) => s.studentId === 'stu-aarav');
    expect(evaluatePromotion(1, aaravSessions).eligible).toBe(true);
    expect(predictMastery(aaravSessions, 1).confidence).toBe('MEDIUM');

    const kabirSessions = academy.sessions.filter((s) => s.studentId === 'stu-kabir');
    expect(assessChurnRisk(kabirSessions, ['Absent', 'Absent']).level).toBe('HIGH');

    const ranked = rankCompetitionEntries(academy.competitions[0].entries);
    expect(ranked[0].rank).toBe(1);
  });
});
