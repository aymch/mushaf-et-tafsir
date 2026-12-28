// The long tafsirs, left out of the application to keep it light: 9 of the 16 make up more than half of its data.
// Each is read from the web version of the app, part by part, then kept on the device (src/reader/online.js).
// With the megabytes each one takes there. scripts/lighten.mjs takes them out before the app is built.
// The short ones stay inside, among them those of the three languages by default and of the 99 names.
export const ONLINE = { tabari: 8, baghawi: 3, zamakhshari: 3, atiyya: 4, razi: 9, qurtubi: 7, kathir: 5, shawkani: 4, ashur: 10 };
