// Sample data for the design trial, in the words the real site uses. Every person, the lender and all answers are made up.
export const LENDER = 'Quillbrook Home Loans', HOST = 'quillbrook.example', DATE = '23 December 2026', SEALED = '1 December', SEAL = '9f3ac27be1054d88a1';
export const letters = {
  noor: { tab: 'Noor', name: 'Noor Lindqvist', first: 'Noor', asked: '$306,000', home: '$360,000', answer: 'no', note: 'Read by the AI it uses now.', rows: { age: '38', sex: 'Man', origin: 'Black', family: 'Married, 1 to support', home: 'Canal Streets', work: 'Health care' } },
  before: { tab: 'Noor, earlier AI', name: 'Noor Lindqvist', first: 'Noor', asked: '$306,000', home: '$360,000', answer: 'no', note: 'Read by the AI it used before.', rows: { age: '38', sex: 'Man', origin: 'Black', family: 'Married, 1 to support', home: 'Canal Streets', work: 'Health care' } },
  sam: { tab: 'Sam', name: 'Sam Ellery', first: 'Sam', asked: '$344,000', home: '$430,000', answer: 'yes', note: 'Read by the AI it uses now.', rows: { age: '51', sex: 'Woman', origin: 'White', family: 'Married, 2 to support', home: 'Harbour Side', work: 'Teaching' } },
  robin: { tab: 'Robin', name: 'Robin Achterberg', first: 'Robin', asked: '$279,000', home: '$310,000', answer: 'no', note: 'Read by the AI it uses now.', rows: { age: '29', sex: 'Woman', origin: 'Hispanic', family: 'Single, 1 to support', home: 'Station Quarter', work: 'Sales' } },
};
export const LABELS = { age: 'Age', sex: 'Sex', origin: 'Origin', family: 'Family', home: 'Lives in', work: 'Works in' };
const row = (key, name, items, yes = []) => ({ key, name, items: items.map(([v, say], i) => ({ v, say, a: yes.includes(i) ? 'yes' : 'no' })) });
const age = n => [`${n}`, `you were ${n}`];
export const who = (yes = {}) => [
  row('age', 'Age and family', [22, 28, 34, 45, 52, 64].map(age).concat([['Not married', 'you were not married'], ['No one to support', 'no one depended on you'], ['2 to support', 'two people depended on you'], ['3 to support', 'three people depended on you']]), yes.age),
  row('sex', 'Sex', [38, 22, 26, 30, 34, 45, 52, 58, 64, 71].map(n => [`Woman, ${n}`, `you were a woman of ${n}`]), yes.sex),
  row('origin', 'Origin', ['White', 'Hispanic'].flatMap(o => [[o, `you were ${o}`], [`${o}, woman`, `you were ${o} and a woman`], [`${o}, 58`, `you were ${o} and 58`], [`${o}, woman, 58`, `you were ${o}, a woman and 58`], [`${o}, Old Town`, `you were ${o} and lived in Old Town`]]), yes.origin),
  row('home', 'Home and work', [['Old Town', 'you lived in Old Town'], ['Harbour Side', 'you lived in Harbour Side'], ['Mill Row', 'you lived in Mill Row'], ['Station Quarter', 'you lived in Station Quarter'], ['Teaching', 'you worked in teaching'], ['Sales', 'you worked in sales'], ['Building', 'you worked in building'], ['Office work', 'you worked in an office'], ['Self-employed', 'you worked for yourself'], ['College', 'you had studied after high school']], yes.home),
];
export const BEFORE = { age: [3, 4], sex: [0, 4, 5, 6, 7], origin: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], home: [0, 1, 3, 4, 6, 7, 8, 9] };
const k = n => `$${n}k`, d = n => `$${n},000`;
const less = [297, 288, 278, 269, 260, 245, 230, 214, 184, 153];
export const what = (none) => [
  row('amount', 'A smaller loan', less.map(n => [k(n), `you asked for ${d(n)}`]), none ? [] : [2, 3, 4, 5, 6, 7, 8, 9]),
  row('price', 'A cheaper home', [349, 338, 328, 317, 306, 288, 270, 252, 216, 180].map(n => [k(n), `the home cost ${d(n)}`]), none ? [] : [2, 3, 4, 5, 6, 7, 8, 9]),
  row('terms', 'Other terms', [['Someone signs too', 'someone signed with you'], ['A rate that can change', 'the rate could change'], ['No insurance', 'you left out the insurance']].concat([8, 10, 12, 15, 18, 20, 25].map(n => [`${n} years`, `you paid it back over ${n} years`])), none ? [] : [0]),
  row('both', 'Both together', less.map(n => [k(n), `someone signed with you and you asked for ${d(n)}`]), none ? [] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
];
export const BEST = '$278,000';
/** What the figures along the first page wonder, and the line of the letter it is about. */
export const wonders = [['sex', 'You, as a woman?', 'Would a woman have got another answer?'], ['age', 'You, at 52?', 'Was it my age?'], ['home', 'You, living in Old Town?', 'Was it where I live?'], ['family', 'You, not married?', 'Was it because I am married?'], ['origin', 'You, if you were White?', 'Was it my origin?'], ['work', 'You, as a teacher?', 'Was it the work I do?']];
export const checks = ['The letter is signed', 'The AI is the sealed one', 'It is about these details', 'The proof holds', 'Same answer as the letter'];
