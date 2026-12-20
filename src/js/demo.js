// A made-up person for the example. Held in memory only. Any likeness to a real person is accidental.
import { todayISO } from './i18n.js';
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
let n = 0; const R = (o) => Object.assign({ id: 'demo' + (++n), t: Date.now() - 864e5 * 20, u: Date.now() - 864e5 * 2, src: 'me' }, o);
export function demoData() {
  const y = new Date().getFullYear(); const readings = [];
  [6, 6, 5, 7, 6, 5, 5, 4, 6, 5, 4, 4].forEach((v, i) => readings.push(R({ kind: 'pain', date: day(-13 + i), time: '20:00', v })));
  [[142, 88], [138, 86], [145, 90], [136, 84], [139, 85], [134, 82], [137, 84]].forEach((v, i) => readings.push(R({ kind: 'bp', date: day(-12 + i * 2), time: '08:15', v: v[0], v2: v[1] })));
  [6.5, 5, 7, 6, 5.5, 7.5, 6].forEach((v, i) => readings.push(R({ kind: 'sleep', date: day(-6 + i), v, unit: 'hours' })));
  return {
    v: 1, created: todayISO(), profiles: [{ id: 'me', name: 'Sam Example', rel: 'me', color: 0 }], active: 'me', migrated: { ttgp_health: { on: todayISO(), items: 0 } },
    settings: { region: 'uk', easy: 0, onboarded: 1, trackers: ['pain', 'bp', 'sleep'] },
    data: { me: {
      passport: { name: 'Sam Example', dob: '1968-04-12', contacts: [{ name: 'Jo Example', rel: 'Partner', phone: '07700 900123' }], comms: ['Please face me when you speak', 'I need written instructions'], access: [], languages: 'English', gp: 'Riverside Medical Practice (made up)', pharmacy: 'High Street Pharmacy (made up)', devices: '', prefs: 'I like to understand my options before deciding.' },
      appts: [R({ type: '{Gp} appointment', date: day(5), time: '10:40', mode: 'In person', title: 'Knee pain', who: 'Dr Patel', where: 'Riverside Medical Practice', goal: ['To understand what is going on', 'A plan for what happens next'] }),
        R({ type: 'Test or scan', date: day(-24), time: '09:10', title: 'Blood test', where: 'Riverside Medical Practice', after: { said: 'Results in about a week. They will text if anything needs a follow-up.' } }),
        R({ type: 'Medicine review', date: day(-80), title: 'Yearly medicine review', who: 'Practice pharmacist', after: { said: 'Carry on as now. Review again in a year.', follow: 'Next review in 12 months.' } })],
      symptoms: [R({ name: 'Knee pain', where: ['Right knee'], sev: 6, start: day(-42), feels: ['Aching', 'Stiff'], pattern: 'Comes and goes', often: 'Most days', lasts: 'Hours', change: 'Getting worse', worse: ['Stairs', 'Walking'], better: ['Rest'], impact: ['Walking', 'Sleep', 'Housework'], impactNote: 'I can only walk to the corner shop before I have to stop.', tried: 'Paracetamol and a knee support', worry: 'That it will stop me working.', status: 'Still happening', discuss: true }),
        R({ name: 'Feeling very tired', sev: 4, start: '~' + day(-90).slice(0, 7), pattern: 'There all the time', change: 'About the same', impact: ['Work or study', 'Concentration'], status: 'Still happening', discuss: true })],
      meds: [R({ name: 'Ramipril', kind: 'Prescribed', dose: '5 mg', freq: 'Once a day', when: ['Morning'], why: 'blood pressure', status: 'I take this now', start: String(y - 6), by: 'GP', taking: 'Yes, almost always', refill: day(8) }),
        R({ name: 'Metformin', kind: 'Prescribed', dose: '500 mg', freq: 'Twice a day', when: ['With food'], why: 'diabetes', status: 'I take this now', start: String(y - 4), taking: 'I sometimes miss it' }),
        R({ name: 'Paracetamol', kind: 'Bought from a shop or pharmacy', dose: '500 mg', freq: 'Only when I need it', why: 'knee pain', status: 'I take this now' }),
        R({ name: 'Vitamin D', kind: 'Vitamin or supplement', dose: '10 micrograms', freq: 'Once a day', status: 'I take this now' }),
        R({ name: 'Ibuprofen gel', kind: 'Bought from a shop or pharmacy', freq: 'Only when I need it', form: 'On the skin', status: 'I have stopped taking it', end: day(-20), stopWhy: 'It did not seem to help' })],
      allergies: [R({ what: 'Penicillin', type: 'Medicine', reaction: 'Rash', sev: 'Moderate', when: '~' + String(y - 30), src: 'told' })],
      conditions: [R({ name: 'High blood pressure', since: String(y - 6), status: 'Ongoing', src: 'told' }), R({ name: 'Type 2 diabetes', since: String(y - 4), status: 'Ongoing', src: 'told' })],
      events: [R({ cat: 'Operation or procedure', title: 'Appendix removed', date: '~1989', status: 'Finished or settled' }), R({ cat: 'Scan or X-ray', title: 'Knee X-ray', date: day(-30), where: 'Community hospital', status: 'Finished or settled', src: 'doc' }), R({ cat: 'Vaccination', title: 'Flu vaccine', date: day(-60), status: 'Finished or settled' })],
      readings,
      docs: [R({ title: 'X-ray report letter', type: 'Scan or X-ray report', date: day(-22), from: 'Community hospital', where: 'Paper folder at home' })],
      tasks: [R({ text: 'Collect repeat prescription', due: day(6) }), R({ text: 'Book eye screening', due: day(20) }), R({ text: 'Bring glasses to the appointment', done: true })],
      questions: [R({ text: 'What could be causing the knee pain?' }), R({ text: 'Do I need a scan or more tests?' }), R({ text: 'Is there anything I should avoid doing?' }), R({ text: 'Could my tiredness be linked to my medicines?' })],
      labs: [R({ name: 'HbA1c', result: '52 mmol/mol', date: day(-24), where: 'Riverside Medical Practice', note: 'As written on the text message' })],
      family: [R({ who: 'Father', what: 'Heart attack', age: '62' })], prevent: [R({ what: 'Eye screening', last: day(-400), next: day(20) })], costs: [],
    } },
  };
}
