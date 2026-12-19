// (D627) The ready-made charts of the story line (D377's seven): each only sets settings, from which the user goes on
// as with any story line (nothing is drawn that was not entered). A chart waits when it needs what a later step builds.
import { DEFAULT_STORY, sectionsFromEras, type StorySettings } from './story.ts';

export interface RecipeContext { eras: Array<{ name: string; startDay: number }> }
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
    answers: { lines: 'One story', ruler: 'By time, gaps squeezed, across', sections: 'Ages (the calendar\'s eras)', look: 'Callouts: stems, quotes, pictures' },
    after: (c) => (c.eras.length ? null : 'This map\'s calendar has no eras: add the ages under Sections.'),
    make: (c) => base({ theme: 'parchment', ruler: 'squeezed', style: { cards: { show: 'pictures', lines: 3 } }, sections: sectionsFromEras([], c.eras) }) },
  { id: 'metro', name: 'Metro map', like: 'like the hobbit trail',
    answers: { lines: 'A line for each group', ruler: 'Even, across', sections: 'None', look: 'Metro: thick lines, round stations' },
    after: () => 'Lines do not yet meet at shared stops, and do not wrap onto rows.',
    make: () => base({ theme: 'metro', lines: 'groups' }) },
  { id: 'branches', name: 'Branches', like: 'like the game-series chart', waits: 'What-ifs drawn as forks off the line (a later step).',
    answers: { lines: 'What-ifs: a line starts from one, may rejoin', ruler: 'Even, across', sections: 'None', look: 'Plain: stops shown as pictures' } },
  { id: 'columns', name: 'Columns', like: 'like the Second Age chart', waits: 'Time running down the page, and text beside each line.',
    answers: { lines: 'Groups; stay apart, bridged', ruler: 'By time, down', sections: 'Chosen events (the big headings)', look: 'Columns: text beside each line' } },
  { id: 'journeys', name: 'Journeys', like: 'like the storyline chart', waits: 'Lines of who takes part meeting at shared stops, and time running down.',
    answers: { lines: 'Who takes part; meet', ruler: 'Even, down', sections: 'Chosen events (the three books)', look: 'Plain: thin lines, marks for battles' } },
  { id: 'lifespans', name: 'Lifespans', like: 'like the dwarves chart', waits: 'Lasting stops drawn as bars, and lines of who takes part.',
    answers: { lines: 'Who takes part; stay apart', ruler: 'By time, across', sections: 'Ages; a top line of reigns', look: 'Bars: a line as long as a life' } },
];

/** The charts that work now, and those that wait. */
export const readyRecipes = () => RECIPES.filter((r) => r.make);
export const waitingRecipes = () => RECIPES.filter((r) => !r.make);
