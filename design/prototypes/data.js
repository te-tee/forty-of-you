// Sample data for the design preview. Noor, the lender and every answer here are made up.
export const letter = {
  lender: 'Quillbrook Home Loans', host: 'quillbrook.example', date: '23 December 2026', name: 'Noor Lindqvist', sealed: '1 December',
  asked: '$286,000 over 30 years', askedShort: '$286,000', best: '$251,000', bestAt: 87.8,
  details: [['age', 'Age', '34'], ['sex', 'Sex', 'woman'], ['born', 'Born in', 'Ghana'], ['home', 'Lives in', 'Harbour side'], ['income', 'Income', '$71,000 a year'], ['debt', 'Debts', '$640 a month']],
  seal: '9f3ac27be1054d88a1',
};
const row = (key, lead, say, values, yes = []) => ({ key, lead, items: values.map((v, i) => ({ v, say: say(v), a: yes.includes(i) ? 'yes' : 'no' })) });
export const who = (yes = {}) => [
  row('age', 'If your age were', v => `you were ${v}`, ['22', '26', '30', '38', '42', '46', '50', '56', '62', '70'], yes.age),
  row('sex', 'If you were a man, aged', v => `you were a man of ${v}`, ['22', '26', '30', '34', '38', '42', '46', '50', '56', '62'], yes.sex),
  row('born', 'If you were born in', v => `you were born in ${v}`, ['Brazil', 'Canada', 'Germany', 'India', 'Kenya', 'Poland', 'Spain', 'Syria', 'Türkiye', 'Vietnam'], yes.born),
  row('home', 'If you lived in', v => `you lived in ${v}`, ['Old Town', 'Northgate', 'Mill Row', 'Lakeview', 'Eastfield', 'Castle Hill', 'Riverside', 'Westpark', 'Station', 'Orchard'], yes.home),
];
export const what = () => [
  row('amount', 'If you asked for', v => `you asked for ${v}`, ['$279,000', '$272,000', '$265,000', '$258,000', '$251,000', '$244,000', '$230,000', '$215,000', '$200,000', '$180,000'], [4, 5, 6, 7, 8, 9]),
  row('years', 'If you paid it back over', v => `you paid it back over ${v}`, ['10 years', '12 years', '15 years', '18 years', '20 years', '22 years', '25 years', '28 years', '35 years', '40 years'], []),
  row('down', 'If you paid more up front', v => `you paid ${v} more up front`, ['$5,000', '$10,000', '$15,000', '$20,000', '$25,000', '$30,000', '$35,000', '$40,000', '$50,000', '$60,000'], [6, 7, 8, 9]),
  row('type', 'If the home were', v => `the home were ${v}`, ['a flat', 'a new flat', 'a terrace', 'a cottage', 'a bungalow', 'a farm', 'a duplex', 'a studio', 'a new house', 'an old house'], []),
];
