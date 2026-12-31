// Which chapter of the book (book.js) goes with each name of Allah, and which of its paragraphs give the meaning.
// name: chapter, then the blocks shown first in French and in English. Empty: no such chapter in that language.
export const CHAPTERS = {
  'Allâh': [4, '23', '22'], 'Al-Ilâh': [4, '23', '22'], 'Ar-Rabb': [5, '17', '17'],
  'Al-Ahad': [6, '14-18', '14-18'], 'Al-Wâhid': [6, '14-18', '14-18'], 'As-Samad': [7, '7-9', '7-9'],
  'Ar-Rahmân': [8, '20-21', '18-19'], 'Ar-Rahîm': [8, '20-21', '18-19'], 'Al-Hayy': [9, '5-7', '5-7'], 'Al-Qayyûm': [10, '11-14', '11-14'],
  'Al-Malik': [11, '15', '15'], 'Al-Malîk': [11, '15', '15'], 'As-Subbûh': [12, '10-11', '10-11'], 'Al-Quddûs': [13, '11-12', '10-11'],
  'As-Salâm': [14, '10', '10'], 'Al-Mu’min': [15, '7,15-17', '7,15-17'], 'Al-Muhaymin': [16, '15', '15'], 'Al-‘Azîz': [17, '18-21', '18-21'],
  'Al-Jabbâr': [18, '4-7', '4-7'], 'Al-Mutakabbir': [19, '7-9', '7-9'], 'Al-Khâliq': [20, '17', '17'], 'Al-Khallâq': [20, '17', '17'],
  'Al-Bâri’': [21, '14', '13'], 'Al-Musawwir': [22, '10', '10'], 'Al-‘Afuww': [23, '13', '13'], 'Al-Ghafûr': [24, '16-17', '16-17'],
  'Al-Ghaffâr': [24, '16-17', '16-17'], 'Al-Kabîr': [25, '9', '9'], 'Al-A‘lâ': [26, '10', '10'], 'Al-‘Aliyy': [26, '10', '10'],
  'Al-Muta‘âlî': [26, '10', '10'], 'Al-Qâhir': [27, '15', '16'], 'Al-Qahhâr': [27, '15', '16'], 'Al-Wahhâb': [28, '7-9', '7'],
  'Ar-Razzâq': [29, '7', '7'], 'Al-Fattâh': [30, '8-11', '8-11'], 'As-Samî‘': [31, '6-8', '4-6'], 'Al-Basîr': [32, '5', '5'],
  'At-Tawwâb': [33, '7-8', '7-8'], 'Al-‘Alîm': [34, '7-9', '7-9'], 'Al-‘Âlim': [34, '7-9', '7-9'], 'Al-‘Adhîm': [35, '9', '9'],
  'Al-Qawiyy': [36, '15-16', '15-16'], 'Al-Matîn': [37, '10', '9'], 'Al-Qâdir': [38, '7', '8-9'], 'Al-Qadîr': [38, '7', '8-9'],
  'Al-Muqtadir': [38, '7', '8-9'], 'Al-Hafîdh': [39, '6-9', '6-9'], 'Al-Hâfidh': [39, '6-9', '6-9'], 'Al-Ghaniyy': [40, '6-7', '5-6'],
  'Al-Hakîm': [41, '8', '7'], 'Al-Hakam': [41, '18', '17'], 'Al-Latîf': [42, '7-10', '7-10'], 'Al-Khabîr': [43, '10', '9'],
  'Al-Halîm': [44, '8', '8'], 'Ar-Ra’ûf': [45, '5,9', '5,9'], 'Al-Wadûd': [46, '14-16', '14-16'], 'Al-Barr': [47, '15-16', '15-16'],
  'Al-Qarîb': [48, '10', '10'], 'Al-Mujîb': [49, '5', '5-7'], 'Al-Majîd': [50, '12-14', '12-14'], 'Al-Hamîd': [51, '6', '6'],
  'Ash-Shâkir': [52, '7,10', '6,9'], 'Ash-Shakûr': [52, '7,10', '6,9'], 'Al-Karîm': [53, '10', '10'], 'Al-Akram': [53, '10', '10'],
  'Al-Muqît': [54, '8-10', '8-10'], 'Al-Wâsi‘': [55, '6-7', '6-7'], 'Ar-Raqîb': [56, '5-6', '3-4'], 'Al-Hasîb': [57, '27,37', '29,37'],
  'Ash-Shahîd': [58, '5', '5'], 'Al-Haqq': [59, '7', '7'], 'Al-Mubîn': [60, '9-11', '9-11'], 'Al-Muhît': [61, '8', '8'],
  'Al-Awwal': [62, '5,10', '4,9'], 'Al-Âkhir': [62, '6,11', '5,10'], 'Adh-Dhâhir': [62, '7,12', '6,11'], 'Al-Bâtin': [62, '8,13', '7,12'],
  'Al-Wakîl': [63, '10-11', '10-11'], 'Al-Mawlâ': [66, '9-11', '9-11'], 'Al-Waliyy': [66, '9-11', '9-11'], 'An-Nasîr': [68, '8-10', '8-10'],
  'Al-Wârith': [69, '13', '13'], 'Ash-Shâfî': [70, '13', '13'], 'Al-Jamîl': [71, '11', '10'], 'Al-Qâbid': [72, '14-16', '14-16'],
  'Al-Bâsit': [72, '14-16', '14-16'], 'Al-Muqaddim': [73, '9-11', '9-11'], 'Al-Mu’akhkhir': [73, '9-11', '9-11'], 'Al-Hayiyy': [74, '2-3', '2-3'],
  'Al-Mannân': [76, '10', '10'], 'Al-Jawâd': [77, '2', '1'], 'Ar-Rafîq': [78, '7-8,10', '7-8,10'], 'As-Sayyid': [79, '', '11-12'],
  'Al-Mu‘tî': [81, '5', '5'], 'Al-Muhsin': [82, '9', '6'], 'At-Tayyib': [84, '5-7', ''], 'Al-Witr': [85, '7-8', ''],
};
/** [chapter, blocks shown first: a list of runs], or nothing: this name is not in the book in this language. */
export function opening(ph, lang) {
  const [chapter, ...first] = CHAPTERS[ph] ?? [], blocks = first[['fr', 'en'].indexOf(lang)];
  return blocks ? [chapter, blocks.split(',').map(run => { const [from, to = from] = run.split('-').map(Number); return [from, to]; })] : null;
}
