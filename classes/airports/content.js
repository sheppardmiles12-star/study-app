/* Airport Codes. Every city and code comes from the Alaska Airlines sheet "City/Airport Codes – Official Copy",
   revised 10/13/2025. The memory tricks and the city names accepted when typing were added for this app.
   To change the list, edit CITIES: the flashcards, questions, blanks and hooks are all built from it. */
(function () {

// How the code comes out of the name. The class is studied by these groups; regions only lay out the full test.
const GROUPS = { 1: 'First three letters', 2: 'Letters in order', 3: 'Needs a story or an extra letter' };
const REGIONS = { 1: 'Alaska', 2: 'Washington & Oregon', 3: 'California', 4: 'Mountain West', 5: 'Hawaii & Southwest', 6: 'Midwest', 7: 'East & South', 8: 'Canada, Mexico & Central America' };

// region: [code, city as on the sheet, state or country as on the sheet, trick, other names accepted when typing the city, what to add when asking]
// With no trick, the code is letters of the name in order, and trick() below points them out.
const ASK = ' Name the airport, not just the city.', WHERE = ' There are two cities with this name, so give the state or country too.';
const CITIES = {
  1: [
    ['ANC', 'Anchorage', 'Alaska'],
    ['FAI', 'Fairbanks', 'Alaska'],
    ['JNU', 'Juneau', 'Alaska'],
    ['KTN', 'Ketchikan', 'Alaska'],
    ['SIT', 'Sitka', 'Alaska'],
    ['ADK', 'Adak', 'Alaska'],
    ['ADQ', 'Kodiak', 'Alaska', 'The **D** is in ko**D**iak. For the whole code, picture the harbor: **A** **D**ock for **Q**uality crab.'],
    ['AKN', 'King Salmon', 'Alaska', '**AK** is Alaska, and the **N** is from ki**N**g.'],
    ['BET', 'Bethel', 'Alaska'],
    ['BRW', 'Barrow', 'Alaska', 'Letters from the name in order: **B**a**R**ro**W**. The town is called Utqiaġvik now, but the sheet still says Barrow.', ['utqiagvik', 'utqiaġvik']],
    ['CDV', 'Cordova', 'Alaska'],
    ['DLG', 'Dillingham', 'Alaska'],
    ['GST', 'Gustavus', 'Alaska'],
    ['OTZ', 'Kotzebue', 'Alaska', 'Drop the K and take the next three letters: k**OTZ**ebue.'],
    ['OME', 'Nome', 'Alaska', 'Drop the N: n**OME**.'],
    ['PSG', 'Petersburg', 'Alaska'],
    ['SCC', 'Prudhoe Bay', 'Alaska', 'None of the letters are in the name. Think of the oil field on the North **S**lope: **S**lope, **C**old, **C**rude.', ['prudhoe', 'deadhorse']],
    ['WRG', 'Wrangell', 'Alaska'],
    ['YAK', 'Yakutat', 'Alaska']
  ],
  2: [
    ['SEA', 'Seattle', 'Washington'],
    ['PDX', 'Portland', 'Oregon', '**P** and **D** are in **P**ortlan**D**. The **X** is filler: when two-letter codes grew to three, many airports just added an X.'],
    ['GEG', 'Spokane', 'Washington', 'Named for the airfield, not the city: Spokane\'s airport used to be **GE**i**G**er Field.'],
    ['BLI', 'Bellingham', 'Washington'],
    ['PAE', 'Everett/Paine Field', 'Washington', 'It is the airfield\'s name: **PA**in**E** Field.', ['everett', 'paine field', 'paine']],
    ['PSC', 'Pasco/Tri Cities', 'Washington', 'It is for Pasco, one of the Tri-Cities: **P**a**SC**o.', ['pasco', 'tri cities', 'tri-cities']],
    ['PUW', 'Pullman', 'Washington', '**PU**llman, **W**ashington.'],
    ['ALW', 'Walla Walla', 'Washington', 'Skip the first W: w**AL**la **W**alla.'],
    ['EAT', 'Wenatchee', 'Washington', 'Letters from the name in order: w**E**n**AT**chee. Wenatchee grows apples, so think: go there to **EAT** one.'],
    ['YKM', 'Yakima', 'Washington'],
    ['EUG', 'Eugene', 'Oregon'],
    ['MFR', 'Medford', 'Oregon'],
    ['RDM', 'Redmond/Bend', 'Oregon', 'Letters from the name in order: **R**e**DM**ond. It is Redmond, Oregon, next to Bend, not the Redmond near Seattle.', ['redmond', 'bend']]
  ],
  3: [
    ['LAX', 'Los Angeles', 'California', '**L**os **A**ngeles plus a filler **X**, like PD**X**.'],
    ['SFO', 'San Francisco', 'California', '**S**an **F**rancisc**O**.'],
    ['SAN', 'San Diego', 'California', 'Many California cities start with San. San Diego is the one that got the word itself: **SAN**.'],
    ['SJC', 'San Jose', 'California', '**S**an **J**ose, **C**alifornia. The one that ends in O is Costa Rica.', ['san jose ca', 'california'], WHERE],
    ['SMF', 'Sacramento', 'California', '**S**acra**M**ento plus **F** for field.'],
    ['OAK', 'Oakland', 'California'],
    ['BUR', 'Burbank', 'California'],
    ['ONT', 'Ontario', 'California', 'The first three letters: **ONT**ario. This is the city in California. The Canadian province\'s big airport is Toronto, YYZ.'],
    ['SNA', 'Santa Ana', 'California', 'Letters from the name in order: **S**a**N**ta **A**na.'],
    ['PSP', 'Palm Springs', 'California', '**P**alm **SP**rings.'],
    ['SBA', 'Santa Barbara', 'California', '**S**anta **BA**rbara.'],
    ['SBP', 'San Luis Obispo', 'California', '**S**an Luis o**B**is**P**o.'],
    ['STS', 'Sonoma/Santa Rosa', 'California', 'It is for Santa Rosa: **S**an**T**a ro**S**a.', ['santa rosa', 'sonoma']],
    ['FAT', 'Fresno', 'California', '**F**resno **A**ir **T**erminal.'],
    ['MRY', 'Monterey', 'California'],
    ['RDD', 'Redding', 'California']
  ],
  4: [
    ['BOI', 'Boise', 'Idaho'],
    ['DEN', 'Denver', 'Colorado'],
    ['SLC', 'Salt Lake City', 'Utah', 'The first letter of each word: **S**alt **L**ake **C**ity.'],
    ['LAS', 'Las Vegas', 'Nevada'],
    ['RNO', 'Reno', 'Nevada'],
    ['IDA', 'Idaho Falls', 'Idaho'],
    ['SUN', 'Sun Valley', 'Idaho'],
    ['BIL', 'Billings', 'Montana'],
    ['BZN', 'Bozeman', 'Montana'],
    ['GTF', 'Great Falls', 'Montana'],
    ['HLN', 'Helena', 'Montana'],
    ['FCA', 'Kalispell', 'Montana', 'Named for the county, not the city: **F**lathead **C**ounty **A**irport.'],
    ['MSO', 'Missoula', 'Montana'],
    ['HDN', 'Steamboat Springs', 'Colorado', 'The airport is in the next town over, Hayden: **H**ay**D**e**N**.', ['steamboat', 'hayden']],
    ['JAC', 'Jackson Hole', 'Wyoming', 'The first three letters: **JAC**kson.', ['jackson']]
  ],
  5: [
    ['HNL', 'Honolulu, Oahu', 'Hawaii', 'Letters from the name in order: **H**o**N**o**L**ulu.', ['honolulu', 'oahu']],
    ['OGG', 'Kahului, Maui', 'Hawaii', 'Named for a person: Bertram H**OGG**, a pilot from Hawaii.', ['kahului', 'maui']],
    ['KOA', 'Kona, Hawaii', 'Hawaii', 'Drop the N: **KO**n**A**.', ['kona']],
    ['LIH', 'Lihue, Kauai', 'Hawaii', 'The first three letters: **LIH**ue.', ['lihue', 'kauai']],
    ['PHX', 'Phoenix', 'Arizona'],
    ['TUS', 'Tucson', 'Arizona'],
    ['ABQ', 'Albuquerque', 'New Mexico'],
    ['OKC', 'Oklahoma City', 'Oklahoma', '**OK**lahoma **C**ity.'],
    ['AUS', 'Austin', 'Texas'],
    ['DFW', 'Dallas Fort Worth', 'Texas', 'The first letter of each word: **D**allas **F**ort **W**orth.', ['fort worth', 'ft worth', 'ft. worth', 'dallas-fort worth', 'dallas/fort worth', 'dallas-ft worth', 'dallas/ft worth'], ASK],
    ['DAL', 'Dallas Love Field', 'Texas', 'The first three letters: **DAL**las. Love Field is the smaller airport, inside the city.', ['love field', 'love'], ASK],
    ['ELP', 'El Paso', 'Texas', '**EL** **P**aso.'],
    ['IAH', 'Houston', 'Texas', '**I**ntercontinental **A**irport, **H**ouston.'],
    ['SAT', 'San Antonio', 'Texas', '**SA**n an**T**onio.']
  ],
  6: [
    ['ORD', 'Chicago', 'Illinois', 'Before it was O\'Hare, it was **OR**char**D** Field.'],
    ['IND', 'Indianapolis', 'Indiana'],
    ['ICT', 'Wichita', 'Kansas', 'Skip the W: w**IC**hi**T**a.'],
    ['DTW', 'Detroit', 'Michigan', '**D**e**T**roit, **W**ayne County.'],
    ['MSP', 'Minneapolis', 'Minnesota', 'It serves two cities: **M**inneapolis and **S**aint **P**aul.', ['st paul', 'st. paul', 'saint paul']],
    ['MCI', 'Kansas City', 'Missouri', 'It was built as **M**id-**C**ontinent **I**nternational.'],
    ['STL', 'St. Louis', 'Missouri', '**ST**. **L**ouis.', ['st louis', 'saint louis']],
    ['OMA', 'Omaha', 'Nebraska'],
    ['CVG', 'Cincinnati', 'Ohio', 'The airport is across the river in Kentucky, near Covington: **C**o**V**in**G**ton.'],
    ['CLE', 'Cleveland', 'Ohio'],
    ['CMH', 'Columbus', 'Ohio', '**C**olu**M**bus, o**H**io.'],
    ['MKE', 'Milwaukee', 'Wisconsin']
  ],
  7: [
    ['ATL', 'Atlanta', 'Georgia'],
    ['BOS', 'Boston', 'Massachusetts'],
    ['JFK', 'John F Kennedy', 'New York', 'His initials: **J**ohn **F** **K**ennedy.', ['kennedy', 'new york']],
    ['EWR', 'Newark', 'New Jersey', 'Skip the N: n**EW**a**R**k.'],
    ['IAD', 'Washington Dulles', 'Dist. of Columbia', '**I**nternational **A**irport, **D**ulles.', ['dulles'], ASK],
    ['DCA', 'Washington Reagan', 'Dist. of Columbia', '**D**istrict of **C**olumbia **A**irport. Reagan is the one close to downtown DC.', ['reagan'], ASK],
    ['BWI', 'Baltimore', 'Maryland', '**B**altimore/**W**ashington **I**nternational.'],
    ['PHL', 'Philadelphia', 'Pennsylvania'],
    ['PIT', 'Pittsburgh', 'Pennsylvania'],
    ['RDU', 'Raleigh-Durham', 'North Carolina', '**R**aleigh-**DU**rham.', ['raleigh', 'durham']],
    ['CHS', 'Charleston', 'South Carolina'],
    ['BNA', 'Nashville', 'Tennessee', 'Named for its old airfield: **B**erry Field, **NA**shville.'],
    ['MSY', 'New Orleans', 'Louisiana', 'None of it is the city\'s name. The usual story is **M**oisant **S**tock **Y**ards, on the land where the airport was built.'],
    ['MCO', 'Orlando', 'Florida', 'It used to be **M**c**CO**y Air Force Base.'],
    ['MIA', 'Miami', 'Florida'],
    ['FLL', 'Ft. Lauderdale', 'Florida', '**F**ort **L**auderda**L**e.', ['fort lauderdale', 'ft lauderdale', 'lauderdale']],
    ['RSW', 'Fort Myers', 'Florida', 'Think **R**egional, **S**outh**W**est: Southwest Florida\'s regional airport.', ['ft myers', 'ft. myers']],
    ['TPA', 'Tampa', 'Florida', '**T**am**PA**.']
  ],
  8: [
    ['YVR', 'Vancouver', 'Canada', 'Big Canadian airports start with **Y**. Then **V**ancouve**R**.'],
    ['YYJ', 'Victoria', 'Canada', '**Y** for Canada, then **YJ**. Think **J** for the Strait of **J**uan de Fuca, the water beside Victoria.'],
    ['YLW', 'Kelowna', 'Canada', '**Y** for Canada, then ke**L**o**W**na.'],
    ['YYC', 'Calgary', 'Canada', '**Y** for Canada, and it ends in **C** for **C**algary.'],
    ['YEG', 'Edmonton', 'Canada', '**Y** for Canada, then **E** for **E**dmonton. Think **E**dmonton is **G**reat.'],
    ['YYZ', 'Toronto', 'Canada', '**Y** for Canada, then **YZ**, the end of the alphabet. The band Rush, from Toronto, named a song **YYZ** after it.'],
    ['CUN', 'Cancun', 'Mexico', 'Letters from the name in order: **C**anc**UN**.', ['cancún']],
    ['GDL', 'Guadalajara', 'Mexico'],
    ['LTO', 'Loreto', 'Mexico', '**L**ore**TO**.'],
    ['SJD', 'Los Cabos', 'Mexico', 'The airport is by the town of **S**an **J**osé **D**el Cabo.', ['cabo', 'cabo san lucas', 'san jose del cabo', 'san josé del cabo']],
    ['ZLO', 'Manzanillo', 'Mexico', 'Start at the Z: man**Z**ani**L**l**O**.'],
    ['MZT', 'Mazatlán', 'Mexico', '**M**a**Z**a**T**lán.', ['mazatlan']],
    ['PVR', 'Puerto Vallarta', 'Mexico', '**P**uerto **V**alla**R**ta.', ['vallarta']],
    ['ZIH', 'Zihuatanejo/Ixtapa', 'Mexico', 'The first three letters: **ZIH**uatanejo.', ['zihuatanejo', 'ixtapa']],
    ['LIR', 'Liberia', 'Costa Rica'],
    ['SJO', 'San Jose', 'Costa Rica', '**S**an **JO**se. This is the one in Costa Rica; California\'s ends in C.', ['costa rica'], WHERE],
    ['BZE', 'Belize City', 'Belize', '**B**eli**ZE**.', ['belize']],
    ['GUA', 'Guatemala City', 'Guatemala', 'The first three letters: **GUA**temala.', ['guatemala']]
  ]
};

// Codes that look alike or cities that sound alike. Each group is asked close together and shown side by side after a miss.
const ALIKE = [
  ['SJC', 'SJO', 'The last letter tells you: **C** is **C**alifornia, **O** is the end of j**O**se, in C**O**sta Rica.'],
  ['SJO', 'SJD', '**SJD** has **D** for **D**el Cabo, so it is Los Cabos in Mexico. **SJO** is San Jose, Costa Rica.'],
  ['SAN', 'SNA', '**SAN** is the plain word, San Diego. **SNA** is **S**a**N**ta **A**na.'],
  ['SBA', 'SBP', '**BA** is **BA**rbara. **BP** is o**B**is**P**o.'],
  ['SFO', 'SMF', '**SFO** ends like San Francisc**O**. **SMF** has the **M** in Sacra**M**ento.'],
  ['IAD', 'DCA', '**D** at the end is **D**ulles. **DC** at the front is the one close to downtown **DC**, Reagan.'],
  ['IAD', 'IAH', 'Both start with International or Intercontinental Airport. The last letter is the place: **D**ulles or **H**ouston.'],
  ['DFW', 'DAL', '**DFW** is the big one between **D**allas and **F**ort **W**orth. **DAL** is Love Field, in **DAL**las itself.'],
  ['MCO', 'MCI', '**MCO** is **O**rlando. **MCI** is Kansas City, Mid-**C**ontinent **I**nternational.'],
  ['PSP', 'PSC', '**PSP** is **P**alm **SP**rings. **PSC** is **P**a**SC**o.'],
  ['PSP', 'PSG', '**PSP** is **P**alm **SP**rings. **PSG** ends in **G** like Petersbur**G**.'],
  ['PDX', 'PHX', 'The middle letter is in the name: portlan**D** or p**H**oenix.'],
  ['BIL', 'BLI', '**BIL** is **BIL**lings. **BLI** is **B**el**LI**ngham.'],
  ['RDD', 'RDM', '**RDD** has the two Ds of re**DD**ing. **RDM** is re**DM**ond.'],
  ['RDM', 'RDU', '**M** is red**M**ond. **U** is d**U**rham.'],
  ['FAT', 'FAI', '**FAI** is **FAI**rbanks. **FAT** is **F**resno **A**ir **T**erminal.'],
  ['MSO', 'MSP', '**MSO** has the **O** in miss**O**ula. **MSP** is **M**inneapolis and **S**aint **P**aul.'],
  ['MSY', 'MSP', '**MSY** is New Orleans, the stock **Y**ards. **MSP** is **M**inneapolis and **S**aint **P**aul.'],
  ['MKE', 'MRY', '**MKE** is **M**ilwau**KE**e. **MRY** is monte**R**e**Y**.'],
  ['OAK', 'OKC', '**OAK** is **OAK**land. **OKC** is **OK**lahoma **C**ity.'],
  ['ADK', 'ADQ', '**ADK** ends in **K** like ada**K**. **ADQ** is Kodiak.'],
  ['ADQ', 'AKN', '**AKN** has the **N** in ki**N**g salmon. **ADQ** is Kodiak.'],
  ['LIH', 'LIR', '**LIH** is **LIH**ue. **LIR** has the **R** in libe**R**ia.'],
  ['GTF', 'GEG', '**GTF** is **G**rea**T** **F**alls. **GEG** is **GE**i**G**er Field, Spokane.'],
  ['LAX', 'LAS', '**LAS** is the word **LAS** in Las Vegas. **LAX** is Los Angeles with a filler X.'],
  ['YYC', 'YYJ', '**C** is **C**algary. **J** is **J**uan de Fuca, the water by Victoria.'],
  ['YYJ', 'YYZ', '**J** is **J**uan de Fuca, by Victoria. **Z** is Toronto, like the Rush song.'],
  ['ONT', 'YYZ', '**ONT** is Ontario, **California**. Toronto, in the province of Ontario, is **YYZ**.']
];

/* ---------- everything below is built from the two lists ---------- */
const ALL = [];
Object.keys(REGIONS).forEach(n => CITIES[n].forEach(r => ALL.push({ u: groupOf(r[1], r[0]), region: +n, code: r[0], city: r[1], state: r[2], trick: r[3] || trick(r[1], r[0]), also: r[4] || [], ask: r[5] || '' })));
ALL.forEach(x => { x.id = x.code.toLowerCase(); x.full = x.city === 'Belize City' || x.city === 'Guatemala City' || x.city === 'Kona, Hawaii' ? x.city : `${x.city}, ${x.state === 'Dist. of Columbia' ? 'DC' : x.state}`; });

function groupOf(city, code) {
  const name = city.toUpperCase().replace(/[^A-Z]/g, '');
  let i = 0;
  for (const ch of name) if (ch === code[i]) i++;
  return name.startsWith(code) ? 1 : i === 3 ? 2 : 3;
}
// 'Wenatchee', 'EAT' -> wEnATchee with the three letters in bold.
function trick(city, code) {
  if (city.slice(0, 3).toUpperCase() === code) return `The first three letters: **${code}**${city.slice(3)}.`;
  let i = 0, out = '';
  for (const ch of city.toLowerCase()) { if (ch.toUpperCase() === code[i]) { out += `**${code[i]}**`; i++; } else out += ch; }
  if (i < 3) throw new Error(`${code} needs a trick: its letters are not in ${city} in order`);
  return `Letters from the name in order: ${out.replace(/\*\*\*\*/g, '')}.`;
}
// How easily one code is taken for another: same letter in the same place, then same letter anywhere, then a listed look-alike.
function near(a, b) {
  let s = ALIKE.some(p => p.includes(a.code) && p.includes(b.code)) ? 10 : 0;
  for (let i = 0; i < 3; i++) s += a.code[i] === b.code[i] ? 2 : a.code.includes(b.code[i]) ? 1 : 0;
  return s + (a.city[0] === b.code[0] ? 1.5 : 0) + (a.region === b.region ? 0.5 : 0);
}
function lookalikes(x) { return ALL.filter(y => y !== x).map(y => [near(x, y), y]).sort((p, q) => q[0] - p[0]).slice(0, 3).map(p => p[1]); }

window.COURSE = {
  id: 'airports',
  title: 'Airport Codes',
  unitLabel: 'Group',
  units: GROUPS,
  hideUnits: true,             // the group is a hint, so mixed practice does not show it

  // One idea per airport. They are single facts, so more fit in a day than in other classes.
  // Taught easy ones first, then the ones that need a story (most work, so most time to stick), then the rest.
  concepts: [1, 3, 2].flatMap(g => ALL.filter(x => x.u === g)).map(x => [x.id, x.u, x.full]),
  pace: { perDay: 20, learn: 15, ask: 12 },
  hide: ['write'],
  mixups: ALIKE.map(p => [p[0].toLowerCase(), p[1].toLowerCase(), p[2]]),
  airports: ALL,
  regions: REGIONS,

  cards: ALL.map(x => [x.u, x.full, `<b class="mono">${x.code}</b><br>${x.trick.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')}`, x.id]),
  cloze: ALL.map(x => [x.u, `${x.full}: ___`, [x.code], x.id])
    .concat(ALL.map(x => [x.u, `A bag tag says ${x.code}. The bag is going to ___.${x.ask}`, [x.ask ? x.full : x.city].concat(x.also), x.id + '*'])),
  questions: ALL.map(x => {
    const wrong = lookalikes(x);
    return [x.u, `Which code is ${x.full}?`, [x.code].concat(wrong.map(y => y.code)), `**${x.code}**. ${x.trick}\nThe others: ${wrong.map(y => `**${y.code}** is ${y.full}`).join('; ')}.`, x.id];
  }),
  match: ALL.map(x => [x.u, x.code, x.full, x.id]),
  hooks: ALL.map(x => ({ u: x.u, t: x.full, h: x.code, w: x.trick, c: x.id }))
};

})();
