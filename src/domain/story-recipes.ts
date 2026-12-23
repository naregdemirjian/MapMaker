// (D627) The ready-made charts of the story line (D377's seven): each only sets settings, from which the user goes on
// as with any story line (nothing is drawn that was not entered). A chart waits when it needs what a later step builds.
import { newId } from '../world-model/world.ts';
import { DEFAULT_STORY, sectionsFromEras, type StorySettings } from './story.ts';

export interface RecipeContext {
  eras: Array<{ name: string; startDay: number }>;
  /** (D691) The row of periods to take the ages from, where the user has made some ('' the first row). */
  periods?: string;
  /** (D649) Whether characters are placed on the project's maps (their journeys can be drawn). Missing: none. */
  travellers?: boolean;
}
export interface Recipe {
  id: string; name: string; like: string;
  /** The four answers, as the picture of the seven charts says them. */
  answers: { lines: string; ruler: string; sections: string; look: string };
  /** Set: it works now. Otherwise what it waits for. */
  waits?: string;
  /** What it says after it is made (what the user still does by hand). */
  after?: (ctx: RecipeContext) => string | null;
  make?: (ctx: RecipeContext) => StorySettings;
}

const base = (over: Partial<StorySettings>): StorySettings => ({ ...DEFAULT_STORY, style: {}, looks: {}, lineLooks: {}, items: [], sections: [], typeLooks: {}, ...over });

export const RECIPES: Recipe[] = [
  { id: 'cards', name: 'One line with cards', like: 'like the history of the world',
    answers: { lines: 'One story', ruler: 'Even, across', sections: 'None', look: 'Callouts: cards with text and icons' },
    make: () => base({ theme: 'paper', style: { cards: { show: 'all', width: 210, lines: 5 }, names: { maxWidth: 200 } } }) },
  { id: 'ages', name: 'One line with ages', like: 'like the parchment chart',
    answers: { lines: 'One story', ruler: 'By time, gaps squeezed, across', sections: 'Ages (the periods, or the calendar\'s eras)', look: 'Callouts: stems, quotes, pictures' },
    after: (c) => (c.eras.length || c.periods !== undefined ? null : 'No periods yet, and this map\'s calendar has no eras: add the ages under Sections.'),
    make: (c) => base({ theme: 'parchment', ruler: 'squeezed', style: { cards: { show: 'pictures', lines: 3 } }, sections: c.periods !== undefined ? [{ id: newId('sec'), name: '', row: c.periods }] : sectionsFromEras([], c.eras) }) },
  // (D691) The other kind of chart: a timeline to print, the user's own periods over it.
  { id: 'timeline', name: 'Timeline', like: 'a timeline to print',
    answers: { lines: 'A row for each chapter', ruler: 'By time, across', sections: 'The periods', look: 'Rows: lasting events as bars, the rest marks; every name' },
    make: (c) => base({ kind: 'timeline', theme: 'paper', lines: 'groups', ruler: 'time', sections: c.periods !== undefined ? [{ id: newId('sec'), name: '', row: c.periods }] : [] }) },
  { id: 'metro', name: 'Metro map', like: 'like the hobbit trail',
    answers: { lines: 'A line for each chapter; meet', ruler: 'Even, across, wrapped onto rows', sections: 'None', look: 'Metro: thick lines, round stations' },
    make: () => base({ theme: 'metro', lines: 'groups', meet: true, wrap: true }) },
  { id: 'branches', name: 'Branches', like: 'like the game-series chart',
    answers: { lines: 'What-ifs: a line starts from one, may rejoin', ruler: 'Even, across', sections: 'None', look: 'Plain: stops shown as pictures' },
    // (D650) A line for the main timeline and one for each branch, dashed, forking off at its date and not rejoining.
    after: () => 'Make branches (Events, "Branches") for the what-ifs; each is a dashed line forking off the main one at its date.',
    make: () => base({ theme: 'paper', lines: 'branches', meet: false }) },
  // (D642) Text beside each line, time down the page; the big headings are sections the user makes from events.
  { id: 'columns', name: 'Columns', like: 'like the Second Age chart',
    answers: { lines: 'Groups; stay apart, bridged', ruler: 'By time, down', sections: 'Chosen events (the big headings)', look: 'Columns: text beside each line' },
    after: () => 'Right-click an event, "Make it a section", for a heading across all the columns.',
    make: () => base({ theme: 'paper', lines: 'groups', meet: false, ruler: 'time', direction: 'down', style: { layout: { form: 'columns' }, cards: { show: 'all', width: 200, lines: 3 }, names: { stem: 12 } } }) },
  { id: 'journeys', name: 'Journeys', like: 'like the storyline chart',
    answers: { lines: 'Each person (from the map), or who takes part; meet', ruler: 'Even, down', sections: 'Chosen events (the three books)', look: 'Plain: thin lines, marks for battles' },
    // (D636) Time down the page now; the sections chosen by the user. (D649) Where characters are placed on the maps,
    // their real journeys: a line for each, meeting where they are at one place; else who takes part, as ticked.
    after: (c) => (c.travellers ? 'Each person placed on the map has a line; their lines meet where they are at one place at one time. "Make it a section" on an event for a book.'
      : 'Tick who takes part in each event (its Properties) for their lines; "Make it a section" on an event for a book.'),
    make: (c) => base({ theme: 'paper', lines: c.travellers ? 'characters' : 'takesPart', meet: true, direction: 'down' }) },
  // (D642) Lasting events (a life, a reign) as bars with their names inside, on the lines of who takes part (D648: and
  // for countries' own lines, the chart after it); a line per group or one story works as well.
  { id: 'lifespans', name: 'Lifespans', like: 'like the dwarves chart',
    answers: { lines: 'Who takes part; stay apart', ruler: 'By time, across', sections: 'Ages; a top line of reigns', look: 'Bars: a line as long as a life' },
    after: () => 'Tick who takes part in each event (its Properties) for their lines; an event that lasts, a life or a reign, is a bar with its name inside.',
    make: () => base({ theme: 'paper', lines: 'takesPart', meet: false, ruler: 'time', style: { layout: { form: 'bars' } } }) },
  // (D648) The same chart for countries: each country's line from the map's history, as long as it held land, off the
  // one it broke away from; lasting events (reigns, wars) bars on it.
  { id: 'countries', name: 'Lifespans of countries', like: 'like the dwarves chart, for the map\'s countries',
    answers: { lines: 'Each country (from the map); stay apart', ruler: 'By time, across', sections: 'Ages, if you add them', look: 'Bars: a line as long as a country held land' },
    after: () => 'Each country\'s line runs from its first land on the map to its last; an event is on the lines of the countries its changes name, and of those ticked as taking part.',
    make: () => base({ theme: 'paper', lines: 'countries', meet: false, ruler: 'time', style: { layout: { form: 'bars' } } }) },
];

/** The charts that work now, and those that wait. */
export const readyRecipes = () => RECIPES.filter((r) => r.make);
export const waitingRecipes = () => RECIPES.filter((r) => !r.make);
