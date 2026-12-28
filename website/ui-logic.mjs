export function scoreBand(value){return Math.max(0,Math.min(4,Math.floor(value*5)));}
export function distribution(rows){const counts=[0,0,0,0,0];for(const row of rows)counts[scoreBand(row._score)]++;return counts;}
export function resultType(guess,actual){if(guess===actual)return actual?'Correct cancellation':'Correct keep';return guess?'False alarm':'Missed cancellation';}
export function gameBadge(human,machine){return human>machine?'Outread the forest':human===machine?'A match for the model':human>=7?'Sharp instincts':'Pattern explorer';}
