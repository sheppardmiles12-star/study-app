/* Every class the app knows about. Add one entry per class.
   id       folder name under classes/ (and the ?c= in the URL)
   title    shown on the class picker
   subtitle optional one-liner under the title
   extras   true if the class has an extras.js (custom tabs or lesson diagrams)
   prefix   only if content.js sets its own storagePrefix: the same text, so backups include the class */
window.CLASSES = [
  { id: 'macro', prefix: 'mxg_', title: 'Macro Economics Study', subtitle: 'Units 1–16 · from supply and demand to monetary and fiscal policy', extras: true },
  { id: 'acctg230', title: 'Intro to Financial Accounting', subtitle: 'ACCTG 230 · Chapters 1–14 · statements model, journal entries, ratios', extras: true },
  { id: 'business', title: 'Business 2025', subtitle: 'Starting a marketing agency (SMMA) from zero · LaunchPad', extras: true },
  { id: 'airports', title: 'Airport Codes', subtitle: 'Alaska Airlines · 125 city and airport codes', extras: true }
];
