import type {GameId} from './data';
/** Card presentation facts for each world. `rating` is a 1–5 intensity shown as difficulty bars. */
export const gameStyle: Record<GameId, {difficulty: string; rating: number; skill: string; session: string; format: string}> = {
  gravity: {difficulty: 'Moderate', rating: 3, skill: 'Reflex', session: '2–4 min', format: 'Endless run · 3 lives'},
  detective: {difficulty: 'Demanding', rating: 4, skill: 'Deduction', session: '8–12 min', format: '7 case files'},
  time: {difficulty: 'Demanding', rating: 4, skill: 'Planning', session: '6–10 min', format: '5 chambers'},
  color: {difficulty: 'Relaxed', rating: 2, skill: 'Logic', session: '3–6 min', format: '4 modes'},
  shadow: {difficulty: 'Relaxed', rating: 2, skill: 'Perception', session: '4–6 min', format: '2 modes'},
  survivor: {difficulty: 'Intense', rating: 5, skill: 'Combat', session: '5–10 min', format: '3 modes'},
};
