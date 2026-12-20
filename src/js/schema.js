// What can be recorded, and how each thing is asked. Views and reports are generated from these definitions.
// Wording rule: plain words, the person's own account, no advice, no interpretation.
import { t, fmtDate, fmtTime, region } from './i18n.js';

const lc = (s) => (s ? String(s).toLowerCase() : '');
const F = (k, label, type, x) => Object.assign({ k, label, type }, x || {});
// where a piece of information came from. Shown on screen and in every report.
export const SOURCES = [['me', 'My own account'], ['told', 'A clinician told me (my memory of it)'], ['doc', 'Written in a letter or report I have'], ['unsure', 'Not sure']];
export const SOURCE_LABEL = { me: 'Reported by the person', told: 'Person’s memory of what a clinician said', doc: 'From a letter or report the person holds (not verified)', unsure: 'Source not sure', carer: 'Observed by a carer' };
const SRC = F('src', 'Where does this come from?', 'one', { opts: SOURCES, more: 1, hint: 'This helps a clinician know what has been confirmed and what is your own account.' });
const NOTE = F('note', 'Anything else?', 'area', { more: 1 });

export const APPT_TYPES = ['{Gp} appointment', 'Specialist or consultant', 'Hospital appointment', 'Mental health', 'Physiotherapy', 'Dentist', 'Eye test or optician', 'Medicine review', 'Nurse', 'Test or scan', 'Follow-up', 'Second opinion', 'Health check or screening', 'Occupational health', 'Other'];
export const EVENT_CATS = ['Diagnosis', 'Appointment', 'Test or investigation', 'Blood test', 'Scan or X-ray', 'Hospital stay', 'Operation or procedure', 'Injury or accident', 'Medicine change', 'Allergy or reaction', 'Vaccination', 'Treatment', 'Recovery milestone', 'Lifestyle change', 'Other'];
export const IMPACTS = ['Sleep', 'Work or study', 'Walking', 'Standing', 'Sitting', 'Washing and dressing', 'Housework', 'Driving', 'Seeing people', 'Relationships', 'Mood', 'Concentration', 'Eating'];
export const FEELS = ['Sharp', 'Dull', 'Burning', 'Aching', 'Tingling', 'Numb', 'Pressure', 'Stiff', 'Weak', 'Throbbing', 'Cramping', 'Itchy'];
export const COMMS = ['Please speak slowly', 'Please face me when you speak', 'I use hearing aids', 'I lip-read', 'I use sign language', 'I need large print', 'I need written instructions', 'I find it hard to read', 'I may need extra time', 'I like to have someone with me', 'I find phone calls difficult', 'Please explain medical words'];
export const ACCESS = ['I use a wheelchair', 'I use a walking aid', 'I cannot manage stairs', 'I am blind or partially sighted', 'I am deaf or hard of hearing', 'I have a learning disability', 'I am autistic', 'I have memory problems', 'I have an assistance dog'];
export const RELS = ['My child', 'My parent', 'My partner', 'Another relative', 'A friend or neighbour', 'Someone I care for in my job', 'Someone else'];

export const C = {
  appts: {
    one: 'appointment', many: 'Appointments', hue: 'appts', icon: 'calendar-days', route: 'appointments', add: 'Add an appointment',
    lead: 'Keep your appointments in one place, get ready for each one, and note what was agreed afterwards.',
    empty: 'No appointments yet. Add your next one and prepare for it in a few minutes.',
    fields: [
      F('type', 'What kind of appointment is it?', 'one', { opts: APPT_TYPES }),
      F('date', 'What date is it?', 'date', { exact: 1 }),
      F('time', 'What time?', 'time'),
      F('mode', 'How will it happen?', 'one', { opts: ['In person', 'Phone call', 'Video call', 'Home visit'] }),
      F('title', 'What is it about?', 'text', { hint: 'A few words, for example “knee pain” or “blood pressure check”.' }),
      F('who', 'Who is it with?', 'text', { more: 1, hint: 'A name or a role. Leave blank if you do not know.' }),
      F('where', 'Where is it?', 'text', { more: 1 }),
      F('goal', 'What would you most like to come away with?', 'many', { more: 1, opts: ['To understand what is going on', 'A plan for what happens next', 'Tests, if they would help', 'To talk about treatment', 'A review of my medicines', 'A referral, if that is right for me', 'A note for work', 'Reassurance', 'I am not sure yet'], hint: 'These are things to talk about. They are not promises of tests, medicines or referrals.' }),
      NOTE],
    title: (r) => r.title || t(r.type || 'Appointment'),
    meta: (r) => [r.title && r.type ? t(r.type) : '', fmtDate(r.date), fmtTime(r.time), r.who, r.mode && r.mode !== 'In person' ? r.mode : ''].filter(Boolean).join(', '),
    sort: (a, b) => (a.date || '9').localeCompare(b.date || '9') || (a.time || '').localeCompare(b.time || ''),
  },
  symptoms: {
    one: 'symptom', many: 'Symptoms', hue: 'symptoms', icon: 'heart-pulse', route: 'symptoms', add: 'Record a symptom',
    lead: 'Describe what you have noticed, in your own words. This is your account to share. It is not a diagnosis.',
    empty: 'Nothing recorded yet. Record a symptom while it is fresh in your mind, so you do not have to remember it in the room.',
    fields: [
      F('name', 'What have you noticed?', 'symptom', { hint: 'Start typing and choose from the list, or use your own words.' }),
      F('where', 'Where on your body?', 'body', { hint: 'Tap the picture or tick the list. Skip this if it is not in one place.' }),
      F('sev', 'How bad is it at its worst?', 'scale', { max: 10, ends: ['Not at all', 'Worst I can imagine'] }),
      F('start', 'When did it start?', 'date'),
      F('feels', 'What does it feel like?', 'many', { more: 1, opts: FEELS, own: 1 }),
      F('pattern', 'Is it there all the time?', 'one', { more: 1, opts: ['Comes and goes', 'There all the time', 'Only at certain times', 'Not sure'] }),
      F('often', 'How often does it happen?', 'one', { more: 1, opts: ['Once', 'A few times', 'About once a week', 'Most days', 'Every day', 'Many times a day', 'Not sure'] }),
      F('lasts', 'How long does it last each time?', 'one', { more: 1, opts: ['Seconds', 'Minutes', 'Hours', 'Days', 'It does not stop', 'It varies', 'Not sure'] }),
      F('change', 'How has it changed?', 'one', { more: 1, opts: ['Getting better', 'About the same', 'Getting worse', 'It goes up and down', 'Not sure'] }),
      F('worse', 'What makes it worse?', 'many', { more: 1, own: 1, opts: ['Moving', 'Resting', 'Walking', 'Stairs', 'Standing', 'Lying down', 'Eating', 'Stress', 'At night', 'In the morning', 'Cold weather', 'Nothing I have noticed'] }),
      F('better', 'What makes it better?', 'many', { more: 1, own: 1, opts: ['Rest', 'Moving about', 'Heat', 'Cold', 'Eating', 'Sleep', 'Medicine from a shop', 'Prescribed medicine', 'Nothing I have noticed'] }),
      F('with', 'Does anything else happen at the same time?', 'text', { more: 1 }),
      F('impact', 'What does it get in the way of?', 'many', { more: 1, opts: IMPACTS }),
      F('impactNote', 'What can you no longer do, or do less easily?', 'area', { more: 1, hint: 'An example helps, such as “I can only walk to the corner shop before I have to stop”.' }),
      F('tried', 'What have you tried?', 'text', { more: 1 }),
      F('worry', 'What worries you most about it?', 'area', { more: 1 }),
      F('who', 'Who noticed it?', 'one', { more: 1, opts: ['I noticed it myself', 'Someone else noticed it'] }),
      F('photos', 'Photos', 'photos', {}),
      F('status', 'Is it still happening?', 'one', { opts: ['Still happening', 'Gone now'] }),
      F('discuss', 'I want to talk about this at my next appointment', 'toggle', { def: true }),
      NOTE],
    title: (r) => r.name || t('Symptom'),
    meta: (r) => [(r.where || []).join(', '), r.sev != null && r.sev !== '' ? t('{n} out of 10 at its worst', { n: r.sev }) : '', r.start ? t('since {d}', { d: fmtDate(r.start) }) : '', r.status === 'Gone now' ? t('gone now') : ''].filter(Boolean).join(', '),
    groups: [['Ongoing', (r) => r.status !== 'Gone now'], ['Gone', (r) => r.status === 'Gone now']],
  },
  meds: {
    one: 'medicine', many: 'Medicines', hue: 'meds', icon: 'pill', route: 'medicines', add: 'Add a medicine',
    lead: 'A list of what you take, to show a clinician or pharmacist. Copy names and doses from the box or label.',
    empty: 'No medicines listed yet. Include things you buy yourself, vitamins and supplements.',
    foot: 'This list is your own record. It does not check doses, side effects or whether medicines are safe together. Never change or stop a medicine because of this page: ask your {gp} or a pharmacist.',
    fields: [
      F('name', 'What is the medicine called?', 'text', { hint: 'Copy the name from the box or label.' }),
      F('kind', 'What kind is it?', 'one', { opts: ['Prescribed', 'Bought from a shop or pharmacy', 'Vitamin or supplement', 'Other'] }),
      F('dose', 'What strength or dose is on the label?', 'dose', { hint: 'For example 500 mg. Copy it exactly.' }),
      F('freq', 'How often do you take it?', 'one', { opts: ['Once a day', 'Twice a day', 'Three times a day', 'Four times a day', 'Once a week', 'Only when I need it', 'Other'] }),
      F('when', 'When do you take it?', 'many', { more: 1, opts: ['Morning', 'Midday', 'Evening', 'Bedtime', 'With food', 'Before food'], own: 1 }),
      F('why', 'What is it for?', 'text', { hint: 'In your own words. Leave blank if you are not sure.' }),
      F('status', 'Do you take it now?', 'one', { opts: ['I take this now', 'I have stopped taking it'] }),
      F('also', 'Other name on the box', 'text', { more: 1, hint: 'Some boxes show a brand name and a medicine name.' }),
      F('form', 'How do you take it?', 'one', { more: 1, opts: ['By mouth', 'Inhaler', 'Injection', 'On the skin', 'Patch', 'Drops', 'Spray', 'Under the tongue', 'Other'] }),
      F('start', 'When did you start it?', 'date', { more: 1 }),
      F('end', 'When did you stop?', 'date', { more: 1, when: (r) => r.status === 'I have stopped taking it' }),
      F('stopWhy', 'Why did you stop?', 'text', { more: 1, when: (r) => r.status === 'I have stopped taking it' }),
      F('by', 'Who prescribed or suggested it?', 'text', { more: 1 }),
      F('side', 'Have you noticed any side effects?', 'area', { more: 1, hint: 'Write what you have noticed. Your clinician can tell you whether it is linked.' }),
      F('taking', 'Do you take it as the label says?', 'one', { more: 1, opts: ['Yes, almost always', 'I sometimes miss it', 'I often miss it', 'I take it differently from the label', 'I would rather not say'], hint: 'There is no wrong answer. Clinicians find it helpful to know.' }),
      F('refill', 'When will you need more?', 'date', { more: 1, exact: 1 }),
      NOTE],
    title: (r) => r.name || t('Medicine'),
    meta: (r) => [r.dose, lc(t(r.freq || '')), lc((r.when || []).join ? (r.when || []).join(', ') : r.when), r.why ? t('for {x}', { x: r.why }) : ''].filter(Boolean).join(', '),
    groups: [['Taking now', (r) => r.status !== 'I have stopped taking it'], ['Stopped', (r) => r.status === 'I have stopped taking it']],
  },
  allergies: {
    one: 'allergy or reaction', many: 'Allergies and reactions', hue: 'passport', icon: 'shield-alert', route: 'allergies', add: 'Add an allergy or reaction', parent: 'medicines',
    lead: 'Allergies and bad reactions you have had, in your own words.',
    empty: 'Nothing listed. If you have no allergies you know of, you can say so in your health passport.',
    fields: [
      F('what', 'What are you allergic to, or what did you react to?', 'text'),
      F('type', 'What kind of thing is it?', 'one', { opts: ['Medicine', 'Food', 'Insect sting', 'Latex', 'Pollen, dust or animals', 'Other'] }),
      F('reaction', 'What happened?', 'text', { hint: 'For example a rash, swelling, or feeling sick.' }),
      F('sev', 'How bad was it, in your words?', 'one', { opts: ['Mild', 'Moderate', 'Severe', 'Not sure'] }),
      F('when', 'When did it happen?', 'date', { more: 1 }),
      SRC, NOTE],
    title: (r) => r.what || t('Allergy'),
    meta: (r) => [r.reaction, r.sev && r.sev !== 'Not sure' ? r.sev.toLowerCase() : '', r.when ? fmtDate(r.when) : ''].filter(Boolean).join(', '),
  },
  conditions: {
    one: 'condition', many: 'Conditions', hue: 'docs', icon: 'clipboard-plus', route: 'conditions', add: 'Add a condition', parent: 'timeline',
    lead: 'Health conditions you live with or have had, as you understand them.',
    empty: 'No conditions listed yet.',
    fields: [
      F('name', 'What is the condition?', 'text'),
      F('since', 'Since when?', 'date'),
      F('status', 'Where are things now?', 'one', { opts: ['Ongoing', 'In the past', 'Being looked into'] }),
      SRC,
      F('who', 'Who looks after this with you?', 'text', { more: 1 }),
      F('helps', 'What helps you?', 'text', { more: 1 }),
      F('review', 'When is your next check-up for it?', 'text', { more: 1 }),
      NOTE],
    title: (r) => r.name || t('Condition'),
    meta: (r) => [r.since ? t('since {d}', { d: fmtDate(r.since) }) : '', r.status && r.status !== 'Ongoing' ? r.status.toLowerCase() : ''].filter(Boolean).join(', '),
    groups: [['Ongoing', (r) => r.status !== 'In the past'], ['In the past', (r) => r.status === 'In the past']],
  },
  events: {
    one: 'event', many: 'Timeline', hue: 'timeline', icon: 'history', route: 'timeline', add: 'Add to my timeline',
    lead: 'Your health story in date order: diagnoses, tests, operations, changes. Dates can be approximate.',
    empty: 'Your timeline is empty. Add the things you would mention to a new doctor: an operation, a diagnosis, a hospital stay.',
    fields: [
      F('cat', 'What kind of thing was it?', 'select', { opts: EVENT_CATS }),
      F('title', 'What happened?', 'text', { hint: 'A few words, for example “appendix removed” or “started blood pressure tablets”.' }),
      F('date', 'When?', 'date'),
      F('status', 'Is it finished?', 'one', { opts: ['Finished or settled', 'Still going on'] }),
      F('where', 'Where, or who with?', 'text', { more: 1 }),
      F('detail', 'What do you remember about it?', 'area', { more: 1 }),
      F('end', 'When did it end?', 'date', { more: 1 }),
      SRC],
    title: (r) => r.title || t(r.cat || 'Event'),
    meta: (r) => [r.title ? t(r.cat || '') : '', r.where].filter(Boolean).join(', '),
  },
  docs: {
    one: 'document', many: 'Documents', hue: 'docs', icon: 'folder-open', route: 'documents', add: 'Add a document',
    lead: 'A list of your letters, results and reports, and where each one is kept, so you can find them when asked.',
    empty: 'No documents listed. Add a letter or a result and note where you keep it.',
    foot: 'This is a list, not a file store: the documents themselves stay wherever you keep them. Reading text out of scans on your device is planned, and will only be added with clear privacy controls.',
    fields: [
      F('title', 'What is the document?', 'text', { hint: 'For example “Letter from the heart clinic”.' }),
      F('type', 'What kind is it?', 'select', { opts: ['Letter', 'Discharge summary', 'Blood test report', 'Prescription', 'Scan or X-ray report', 'Referral letter', 'Fit note', 'Appointment letter', 'Treatment plan', 'Other'] }),
      F('date', 'What date is on it?', 'date'),
      F('from', 'Who is it from?', 'text'),
      F('where', 'Where do you keep it?', 'text', { suggest: ['Paper folder at home', 'On my phone', 'In my email', 'In the NHS App', 'With a family member'] }),
      F('points', 'Key points, in your own words', 'area', { more: 1, hint: 'What you copy here is your own note of it. It is treated as unverified.' }),
      F('tl', 'Also show this on my timeline', 'toggle', { more: 1 })],
    title: (r) => r.title || t(r.type || 'Document'),
    meta: (r) => [r.title ? r.type : '', fmtDate(r.date), r.from ? t('from {x}', { x: r.from }) : '', r.where ? t('kept: {x}', { x: r.where }) : ''].filter(Boolean).join(', '),
    sort: (a, b) => (b.date || '').replace('~', '').localeCompare((a.date || '').replace('~', '')),
  },
  tasks: {
    one: 'action', many: 'Things to do', hue: 'appts', icon: 'list-checks', route: 'actions', add: 'Add something to do', parent: 'appointments',
    lead: 'What you agreed to do after an appointment. Tick things off as you go.',
    empty: 'Nothing to do yet. Actions you note after an appointment appear here.',
    fields: [F('text', 'What do you need to do?', 'text'), F('due', 'By when?', 'date', { exact: 1 }), NOTE],
    title: (r) => r.text || t('Action'),
    meta: (r) => [r.due ? t('by {d}', { d: fmtDate(r.due) }) : '', r.note].filter(Boolean).join(', '),
    check: 1,
  },
  questions: {
    one: 'question', many: 'Questions to ask', hue: 'appts', icon: 'message-circle-question', route: 'questions', add: 'Add a question', parent: 'appointments',
    lead: 'Write questions down as they come to you. Put the ones that matter most at the top.',
    empty: 'No questions yet. People often think of their best question on the way home. Write yours here now.',
    fields: [F('text', 'What do you want to ask?', 'area'), F('answer', 'What they said', 'area', { more: 1, hint: 'Fill this in during or after the appointment.' })],
    title: (r) => r.text || t('Question'),
    meta: (r) => (r.answer ? t('Answer noted') : ''),
    order: 1,
  },
  labs: {
    one: 'test result', many: 'Test results', hue: 'docs', icon: 'flask-conical', route: 'tests', add: 'Add a test result', parent: 'timeline',
    lead: 'Copy results from a letter or an app, exactly as written. This page does not read or explain them.',
    empty: 'No test results listed.',
    foot: 'Results are shown exactly as you typed them. Ask your clinician what they mean for you.',
    fields: [F('name', 'Which test?', 'text'), F('result', 'Result and unit, as written', 'text'), F('range', 'Range shown on the report', 'text', { more: 1 }), F('date', 'Date of the test', 'date'), F('where', 'Where was it done?', 'text', { more: 1 }), NOTE],
    title: (r) => r.name || t('Test'),
    meta: (r) => [r.result, r.range ? t('range shown: {x}', { x: r.range }) : '', fmtDate(r.date)].filter(Boolean).join(', '),
    sort: (a, b) => (b.date || '').replace('~', '').localeCompare((a.date || '').replace('~', '')),
  },
  family: {
    one: 'family history note', many: 'Family history', hue: 'people', icon: 'users', route: 'family', add: 'Add family history', parent: 'timeline',
    lead: 'Health conditions in your close family that a clinician may ask about. Only add what you are happy to share.',
    empty: 'Nothing listed.',
    fields: [F('who', 'Which relative?', 'text', { suggest: ['Mother', 'Father', 'Sister', 'Brother', 'Grandmother', 'Grandfather', 'Daughter', 'Son', 'Aunt', 'Uncle'] }), F('what', 'What condition?', 'text'), F('age', 'How old were they when it started?', 'text', { more: 1 }), NOTE],
    title: (r) => [r.who, r.what].filter(Boolean).join(': ') || t('Family history'),
    meta: (r) => [r.age ? t('from age {x}', { x: r.age }) : '', r.note].filter(Boolean).join(', '),
  },
  prevent: {
    one: 'check or vaccine', many: 'Checks and vaccines', hue: 'track', icon: 'shield-check', route: 'checks', add: 'Add a check or vaccine', parent: 'timeline',
    lead: 'Screening, vaccines and regular check-ups. Your own health service decides what you are offered and when.',
    empty: 'Nothing listed.',
    fields: [F('what', 'Which check or vaccine?', 'text', { suggest: ['Flu vaccine', 'COVID-19 vaccine', 'Blood pressure check', 'Eye test', 'Dental check-up', 'Hearing test', 'Cervical screening', 'Breast screening', 'Bowel screening', 'Diabetes review'] }), F('last', 'When did you last have it?', 'date'), F('next', 'When is it next due?', 'date', { more: 1 }), NOTE],
    title: (r) => r.what || t('Check'),
    meta: (r) => [r.last ? t('last {d}', { d: fmtDate(r.last) }) : '', r.next ? t('next due {d}', { d: fmtDate(r.next) }) : ''].filter(Boolean).join(', '),
  },
  costs: {
    one: 'cost', many: 'Costs', hue: 'reports', icon: 'receipt', route: 'costs', add: 'Add a cost', parent: 'documents',
    lead: 'A note of what you pay for healthcare and what you can claim back.',
    empty: 'Nothing listed.',
    fields: [F('item', 'What was it for?', 'text'), F('amount', 'How much, with the currency?', 'text'), F('date', 'When?', 'date', { exact: 1 }), F('claim', 'Have you claimed it back?', 'one', { opts: ['Does not apply', 'Not yet', 'Claimed', 'Paid back'] }), NOTE],
    title: (r) => r.item || t('Cost'),
    meta: (r) => [r.amount, fmtDate(r.date), r.claim && r.claim !== 'Does not apply' ? r.claim.toLowerCase() : ''].filter(Boolean).join(', '),
  },
};
export const BY_ROUTE = {}; Object.keys(C).forEach((k) => { C[k].id = k; BY_ROUTE[C[k].route] = k; });

// ---- things a person can choose to track. No targets, no scores, no interpretation. ----
export const TRACKERS = {
  pain: { label: 'Pain', icon: 'zap', type: 'scale', max: 10, ends: ['No pain', 'Worst I can imagine'], unit: 'out of 10' },
  sleep: { label: 'Sleep', icon: 'moon', type: 'num', unit: 'hours', step: 0.5, min: 0, max: 24 },
  mood: { label: 'Mood', icon: 'smile', type: 'words', words: ['Very low', 'Low', 'Okay', 'Good', 'Very good'], unit: 'out of 5' },
  energy: { label: 'Energy', icon: 'battery-medium', type: 'words', words: ['None', 'Low', 'Some', 'Good', 'Plenty'], unit: 'out of 5' },
  mobility: { label: 'Getting about', icon: 'footprints', type: 'words', words: ['Could not', 'Very hard', 'Hard', 'Fairly easy', 'Easy'], unit: 'out of 5' },
  headache: { label: 'Headaches', icon: 'brain', type: 'scale', max: 10, ends: ['No headache', 'Worst I can imagine'], unit: 'out of 10' },
  digestion: { label: 'Stomach and digestion', icon: 'utensils', type: 'words', words: ['Very bad', 'Bad', 'So-so', 'Good', 'No problems'], unit: 'out of 5' },
  bp: { label: 'Blood pressure', icon: 'gauge', type: 'bp', unit: 'mmHg' },
  hr: { label: 'Pulse', icon: 'heart', type: 'num', unit: 'beats a minute', min: 20, max: 250 },
  glucose: { label: 'Blood glucose', icon: 'droplet', type: 'num', unit: () => region().glucose, step: 0.1, min: 0, max: 1100, range: { 'mmol/L': [0.5, 60], 'mg/dL': [10, 1100] } },
  weight: { label: 'Weight', icon: 'weight', type: 'num', unit: () => region().weight, units: ['kg', 'lb', 'st'], step: 0.1, min: 0, max: 900, range: { kg: [1, 400], lb: [2, 900], st: [0.2, 65] } },
  temp: { label: 'Temperature', icon: 'thermometer', type: 'num', unit: () => '°' + region().temp, units: ['°C', '°F'], step: 0.1, min: 25, max: 115, range: { '°C': [25, 45], '°F': [77, 113] } },
  times: { label: 'How often something happens', icon: 'repeat', type: 'num', unit: 'times', named: 1, min: 0, max: 999 },
  taken: { label: 'Medicines taken', icon: 'pill', type: 'words', words: ['Missed all', 'Missed some', 'Took all'], unit: '' },
  period: { label: 'Periods', icon: 'droplets', type: 'words', words: ['Not bleeding', 'Spotting', 'Light', 'Medium', 'Heavy'], zero: 1, unit: '' },
  pain5: { label: 'Pain (1 to 5, earlier version)', icon: 'zap', type: 'num', unit: 'out of 5', legacy: 1, min: 1, max: 5 },
  mood5: { label: 'Mood (1 to 5, earlier version)', icon: 'smile', type: 'num', unit: 'out of 5', legacy: 1, min: 1, max: 5 },
  other: { label: 'Something else', icon: 'pencil', type: 'num', unit: '', named: 1, text: 1 },
};
export const unitOf = (k) => { const u = (TRACKERS[k] || {}).unit; return typeof u === 'function' ? u() : u || ''; };
// How a reading is written out. The unit is the one saved with the reading. A unit is never guessed from the
// region for a reading that has none: those are shown exactly as they were typed.
export function readingText(r) {
  const T = TRACKERS[r.kind] || TRACKERS.other;
  if (T.type === 'bp') return typeof r.v === 'number' && typeof r.v2 === 'number' ? r.v + '/' + r.v2 + ' mmHg' : r.text || '';
  if (T.type === 'words') { const i = T.zero ? r.v : r.v - 1; return T.words[i] != null ? T.words[i] : r.text || String(r.v == null ? '' : r.v); }
  if (typeof r.v !== 'number') return r.text || (r.v == null ? '' : String(r.v));
  const u = r.unit || (typeof T.unit === 'string' ? T.unit : '');
  if (!u && typeof T.unit === 'function') return r.text || String(r.v);
  return (String(r.v) + ' ' + u).trim();
}
// Readings recorded in different units (kg and lb, °C and °F) are never mixed in a chart or a lowest and highest line.
// The unit of the latest reading decides which ones are compared; `left` is how many were set aside.
export function comparable(a) {
  const nums = a.filter((r) => typeof r.v === 'number'); if (!nums.length) return { rows: [], left: 0, unit: '' };
  const u = nums[nums.length - 1].unit || ''; const rows = nums.filter((r) => (r.unit || '') === u);
  return { rows, left: nums.length - rows.length, unit: u };
}
// A typing-mistake check only: the widest numbers anyone is likely to mean, for the unit chosen. It says nothing about health.
export function plausible(kind, rec) {
  const T = TRACKERS[kind]; if (!T) return true;
  if (T.type === 'bp') return rec.v >= 50 && rec.v <= 300 && rec.v2 >= 20 && rec.v2 <= 200 && rec.v > rec.v2;
  if (T.type !== 'num' || T.min == null) return true;
  const r = (T.range && T.range[rec.unit || unitOf(kind)]) || [T.min, T.max];
  return rec.v >= r[0] && rec.v <= r[1];
}
export const trackerLabel = (r) => (r.label ? r.label : (TRACKERS[r.kind] || TRACKERS.other).label);

// general questions people often wish they had asked. They are prompts for a conversation, not advice.
export const QUESTION_IDEAS = [
  ['About what is happening', ['What do you think could be causing this?', 'Is there anything it is unlikely to be?', 'What should I look out for, and when should I come back?']],
  ['About tests', ['Do I need any tests? What would they show?', 'When and how will I get the results?', 'What happens if the results are normal but I still feel unwell?']],
  ['About treatment', ['What are my options?', 'What are the benefits and the risks of each one?', 'What happens if I do nothing for now?', 'How long before I should notice a difference?']],
  ['About medicines', ['What is this medicine for?', 'How and when should I take it?', 'What side effects should I look out for?', 'Can I take it with my other medicines?']],
  ['About what happens next', ['What is the plan from here?', 'Who do I contact if things change?', 'Do I need a follow-up appointment?', 'Can I have this written down?']],
];
