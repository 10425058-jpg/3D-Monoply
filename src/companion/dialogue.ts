export const expressions = {
  happy: 'Happy smile',
  welcome: 'Cheerful welcome',
  excited: 'Excited',
  celebration: 'Celebration',
  proud: 'Proud',
  surprised: 'Joyful surprise',
  dance: 'Victory dance',
  sad: 'Sad',
  disappointed: 'Disappointed',
  worried: 'Worried',
  shocked: 'Shocked',
  crying: 'Crying',
  thinking: 'Thinking',
  pointing: 'Pointing',
  determined: 'Determined',
  triumphant: 'Triumphant',
} as const;

export type Expression = keyof typeof expressions;

export const dialogue = {
  welcome: [
    'Welcome to the board, {player}! I’m Seraphina. I’ll look after the royal treasury with you.',
    'Your kingdom awaits, {player}! I’m Seraphina, your guide around the board.',
    'Lovely to see you, {player}. I’m Seraphina. Shall we begin?',
    'The board is ready, {player}. I’ll be right here when fortune turns.',
  ],
  turn: [
    'The dice are yours, {player}. Let’s see where they take us!',
    'Your turn, {player}. Ready for the next roll?',
    'Over to you, {player}. The board is waiting!',
    'Take the lead, {player}. Time to choose your next move.',
  ],
  roll: [
    'The dice show {roll}. Let’s see what awaits on the square.',
    'We rolled {roll}. A little farther around the kingdom!',
    'That’s {roll} on the dice, {player}.',
    'The roll came to {roll}. Every space has a story.',
  ],
  doubles: [
    'Doubles! Both dice show {die}. Even the dice are in harmony!',
    'A matching pair of {die}s. Look at them sparkle!',
    'Two {die}s! That’s {roll} on the dice.',
    'Stars above! We rolled {roll}, a perfect pair.',
  ],
  purchase: [
    'The deed to {property} is yours for {amount}. A lovely addition to your kingdom!',
    'Welcome to {property}! The deed cost {amount}.',
    'A new spot on the map! {property} joined your holdings for {amount}.',
    'Congratulations, {player}! {property} is yours, and the {amount} payment cleared.',
  ],
  upgrade: [
    '{property} just grew. That’s {amount} invested in your kingdom!',
    'Look at the improvements on {property}! Your builders put {amount} to work.',
    'Your {amount} upgrade at {property} is complete. What a fine sight!',
    '{property} is looking grander. That {amount} build is finished!',
  ],
  landmark: [
    'Your landmark reached {level}. The whole skyline looks brighter!',
    'The landmark’s {level} upgrade is complete. Take a moment to admire it!',
    'Look how tall your landmark stands at {level}!',
    'What a view, {player}! Your city landmark is now {level}.',
  ],
  rentIn: [
    '{other} paid you {amount} for visiting {property}. Your treasury is growing!',
    '{amount} in rent from {other}. {property} is earning its keep!',
    'A visitor to {property}! {other} sent {amount} to your treasury.',
    'The rent from {property} is in. Thank {other} for the {amount}!',
  ],
  rentOut: [
    'We paid {other} {amount} in rent at {property}. We can recover next turn.',
    '{property} cost us {amount} in rent. The payment to {other} is settled.',
    'That was a costly visit. {other} collected {amount} for {property}.',
    '{amount} went to {other} for rent on {property}. Let’s protect what remains.',
  ],
  gain: [
    'Wonderful! Your treasury gained {amount}.',
    'A little more gold for the kingdom. You received {amount}!',
    '{amount} has arrived in your treasury. That’s worth a smile!',
    'Look at those coins! You’re up {amount}.',
  ],
  reward: [
    '{amount} for the treasury! This calls for a little dance.',
    'What a reward! You received {amount}. Let’s celebrate!',
    'A royal windfall of {amount}! I can hardly keep my feet still.',
    'Fanfares, please! Your treasury just received {amount}.',
  ],
  loss: [
    'We spent {amount} on {reason}. Let’s regroup.',
    '{amount} left the treasury for {reason}. We’ll plan our next step together.',
    'The {amount} payment for {reason} cleared. Time to watch our reserves.',
    'That expense took {amount}. We can still make careful choices.',
  ],
  salary: [
    'We passed {property} and collected {amount}. The treasury is topped up!',
    'A fresh lap starts at {property}. You picked up {amount}!',
    '{property} added {amount} to your treasury. Onward, {player}!',
    'Back around to {property}! Your {amount} income is in.',
  ],
  tax: [
    'The {amount} tax at {property} has been paid. Let’s mind our cash.',
    'The Bank took {amount} for {property}. That bill is settled.',
    '{property} cost us {amount}. We’ll be careful on the next stretch.',
    'A {amount} tax bill at {property}. Deep breath, {player}.',
  ],
  cardGood: [
    '{card} turned in your favor. We gained {amount}!',
    'Fortune smiled on {deck}! {card} left us {amount} richer.',
    'What a surprise! {card} brought a net gain of {amount}.',
    '{deck} treated us well. {card} added {amount} to the treasury.',
  ],
  cardBad: [
    '{card} cost us {amount}. Unlucky, but we can recover.',
    'That {deck} draw was a setback. We’re down {amount} after {card}.',
    '{card} took {amount} from the treasury. I’m with you, {player}.',
    'A rough draw. {card} left us {amount} short of where we started.',
  ],
  cardMove: [
    '{card} moved us to {property}. Let’s see what we can do here.',
    'Our {deck} card sent us to {property}. There’s a new square to consider.',
    '{property} is where {card} ended. Take a look around!',
    '{card} changed our route. We’ve arrived at {property}.',
  ],
  cardNeutral: [
    '{deck} revealed {card}. The treasury stayed even.',
    'The {card} outcome is settled with no net cash change.',
    'An interesting {deck} draw. {card} left our cash where it was.',
    '{card} is resolved. We can turn our attention to the next move.',
  ],
  cardKeep: [
    'What luck! You can keep {card} for a future release.',
    '{deck} gave us {card}. Save it for when you need it.',
    'A little insurance from the stars! {card} is yours to keep.',
    'Tuck {card} away, {player}. It can help us leave the {property} later.',
  ],
  cardJail: [
    '{card} sent us to the {property}. We’ll work through this.',
    'Oh dear! {deck} sent us to the {property} with {card}.',
    '{card} took us straight to the {property}. Let’s regroup.',
    'We landed in the {property} after {card}. I’ll help you find a way back.',
  ],
  cardOtherGain: [
    '{other} drew {card}, and its result added {amount} to your treasury!',
    'A welcome surprise from {other}’s {deck} draw. You gained {amount}.',
    '{card} was {other}’s draw. You received {amount} from its outcome!',
    'The {card} result gave you {amount}. Thank {other} for the draw!',
  ],
  cardOtherLoss: [
    '{other} drew {card}. Its result cost you {amount}.',
    '{other}’s {deck} draw took {amount} from our treasury.',
    'Oh dear. We paid out {amount} after {other} drew {card}.',
    '{card} was drawn by {other}. Our treasury is down {amount}.',
  ],
  cardRivalGain: [
    '{other} gained {amount}. Keep that larger treasury in mind on your next turn.',
    'A lucky draw for {other}! Their treasury is up {amount}.',
  ],
  cardRivalLoss: [
    'That draw cost {other} {amount}. Their treasury has less room for the next landing.',
    '{other} had the unlucky draw this time. The card cost them {amount}.',
  ],
  cardRivalMove: [
    '{other} is now at {property}. Watch how that changes their options.',
    'The card changed {other}’s route. They arrived at {property}.',
  ],
  cardRivalNeutral: ['That draw left {other}’s treasury where it was.'],
  cardRivalJail: ['{other} was sent to the {property}. We can plan our next move.'],
  cardRivalKeep: ['{other} can save that pardon for a future release.'],
  cardPreviewReward: ['A little good fortune! Read the card for the terms of the reward.'],
  cardPreviewCost: ['This draw could cost some coins. Let’s read the payment terms.'],
  cardPreviewMove: ['This card changes the route. Check where it leads.'],
  cardPreviewJail: ['Oh dear! This card leads straight to the {property}.'],
  cardPreviewKeep: ['A pardon! It can help with a future release.'],
  rivalRent: ['That rent payment shifted cash between your rivals. Keep it in mind on your turn.'],
  rivalEvent: ['Watch how this changes {other}’s options around the board.'],
  rivalBankrupt: ['{other} is out of the match. I wish the dice had been kinder.'],
  jailEnter: [
    'Oh dear! We’ve been sent to the {property}. Check your release options on your turn.',
    'We ended up in the {property}. One setback won’t end our adventure.',
    'The guards caught us! We’ll look at our options in the {property}.',
    'We’re in the {property} for now, {player}. Let’s plan our way back.',
  ],
  jailStay: [
    'We’re still in the {property}. Take another look at your options on your next turn.',
    'That roll kept us in the {property}. We’ll try again when our turn comes.',
    'The {property} still has us for now. Keep your next move in mind.',
    'We stayed in the {property} this turn. Hang in there, {player}.',
  ],
  jailLeave: [
    'We’re out of the {property}! Good to be back on the board.',
    'The {property} opened its doors. Onward, {player}!',
    'You’ve left the {property}. Back to your kingdom!',
    'Free to move again! Your stay at the {property} is over.',
  ],
  bail: [
    'You paid {amount} in bail. We’re out of the {property}!',
    'The {amount} bail payment cleared. Welcome back to the board.',
    'Your release from the {property} cost {amount}. Onward!',
    'We can leave the {property} behind. The {amount} bail is settled.',
  ],
  auction: [
    'Going, going, yours! You won {property} at auction for {amount}.',
    'The gavel fell at {amount}. {property} is yours!',
    'You claimed {property} with a winning bid of {amount}.',
    'Congratulations! The auction awarded you {property} for {amount}.',
  ],
  trade: [
    'Your trade with {other} is complete. Check your portfolio for the new holdings.',
    'The exchange with {other} went through. Both sides are settled.',
    'You and {other} sealed the deal. The agreed terms are now in effect.',
    'A deal struck with {other}! Your portfolio reflects the exchange.',
  ],
  mortgage: [
    'Mortgaging {property} raised {amount}. It won’t earn rent until you release the mortgage.',
    'You’ve raised {amount} against {property}. Keep its mortgage in mind.',
    'The mortgage on {property} brought in {amount}. The deed is still yours.',
    '{amount} in cash from mortgaging {property}. That gives us some room.',
  ],
  release: [
    'You paid {amount} to release the mortgage on {property}. It can earn rent again.',
    '{property} is clear again after that {amount} payment.',
    'The mortgage on {property} is released. The {amount} payment cleared.',
    'Good work. {property} is free of its mortgage for {amount}.',
  ],
  sale: [
    'The sale at {property} brought in {amount}. That helps our reserves.',
    'We recovered {amount} by selling development at {property}.',
    'The sale is settled. {property} added {amount} to your available cash.',
    '{amount} returned to the treasury after the sale at {property}.',
  ],
  heist: [
    'The vault opened! Your Bank Heist yielded {amount}.',
    'What a haul! You brought back {amount} from the Bank Heist.',
    'Your chosen vault held {amount}. A sparkling success!',
    '{amount} from the Bank Heist! Your treasury has reason to dance.',
  ],
  shutdown: [
    'The Shutdown against {other} is settled. You received {amount}.',
    'You took on {other}’s landmark site and came away with {amount}.',
    'Your move at {other}’s landmark site earned {amount}.',
    'The result is in from {other}’s landmark site. Your treasury gained {amount}.',
  ],
  raidEmpty: [
    '{other}’s landmark site had no cash to take. Let’s move on.',
    'The raid at {other}’s site ended with no payout.',
    'No coins came from {other}’s landmark site this time.',
    'The raid is over. Your treasury stayed even.',
  ],
  shutdownHit: [
    '{other} shut down your landmark. It dropped to {level}. We can rebuild.',
    'Your landmark is now {level} after {other}’s Shutdown. We’ll recover.',
    '{other}’s Shutdown took your landmark down to {level}. One step at a time.',
    'We’ve lost a landmark level to {other}. Let’s make the most of {level}.',
  ],
  raidHit: [
    '{other} took {amount} from your landmark site. We can recover.',
    'The raid on your landmark site cost {amount}. Stay steady, {player}.',
    '{other}’s raid left your treasury down {amount}. Let’s regroup.',
    'That raid took {amount} from us. We’ll plan our next move carefully.',
  ],
  lowCash: [
    'Only {balance} in the treasury. Keep some coins in reserve for your next landing.',
    'Our treasury is down to {balance}. A little caution will serve us well.',
    'We have {balance} left, {player}. Let’s check prices before we commit.',
    '{balance} is our cushion. Keep it in mind when the next opportunity comes.',
  ],
  shortfall: [
    'We’re {amount} short for {reason}. Let’s keep an eye on the treasury.',
    '{reason} needs {cost}, and we have {balance}. We’re {amount} short.',
    'I’m counting a shortfall of {amount} for {reason}. Check your options before you commit.',
    'We need {amount} more for {reason}. Stay steady, {player}.',
  ],
  purchaseTip: [
    'Thinking about {property}? Compare its {cost} price with the {balance} you’d keep.',
    'Buying {property} for {cost} would leave {balance}. Keep your next landing in mind.',
    'Before you buy {property}, decide whether {balance} is enough to keep in reserve.',
    'A deed is tempting. {property} costs {cost}, with {balance} left if you buy.',
  ],
  auctionTip: [
    'Your turn at the auction for {property}. The minimum bid is {cost}.',
    '{property} is up for bidding. Set a limit before offering {cost} or more.',
    'The gavel is waiting on {property}. You can bid from {cost} or pass.',
    'Bidding on {property}? The next bid starts at {cost}. Spend only what you can spare.',
  ],
  bankrupt: [
    'Your bankruptcy is settled. I wish the dice had been kinder, {player}.',
    'Our treasury couldn’t cover that debt. We’ll remember what we learned.',
    'The kingdom fell, but our adventure mattered. Rest now, {player}.',
    'That was a hard ending. I’ll be here for your next game.',
  ],
  defeat: [
    '{other} won this one. You have my faith for the next match, {player}.',
    'The crown goes to {other} today. You played bravely, {player}.',
    '{other} took first place. We’ll carry our lessons into the next game.',
    'Our run is over, {player}. This time the victory goes to {other}.',
  ],
  victory: [
    'Glory to your kingdom, {player}! You won the match!',
    'The crown is yours, {player}! You finished in first place.',
    'Look how far we came! Your kingdom takes the victory.',
    'The whole sky is cheering! You’re our champion, {player}!',
  ],
  shared: [
    'You share first place, {player}! There’s room for more than one crown.',
    'A shared victory! You finished tied for first.',
    'You earned an equal share of the crown, {player}!',
    'First place is shared. What a grand finish for your kingdom!',
  ],
} as const;

export type Topic = keyof typeof dialogue;
export type DialogueFacts = Partial<Record<
  'player' | 'other' | 'property' | 'amount' | 'cost' | 'balance' | 'level' | 'reason' | 'deck' | 'card' | 'roll' | 'die',
  string
>>;

export function dialogueVariant(topic: Topic, id: string, previous?: number) {
  let hash = 0;
  for (const char of id) hash = (Math.imul(31, hash) + char.charCodeAt(0)) >>> 0;
  const count = dialogue[topic].length;
  const index = hash % count;
  return index === previous ? (index + 1) % count : index;
}

export function dialogueParts(template: string, facts: DialogueFacts) {
  return template.split(/(\{[a-z]+\}|\*[^*]+\*)/g).filter(Boolean).map(part => {
    if (part.startsWith('{')) {
      const fact = facts[part.slice(1, -1) as keyof DialogueFacts];
      return { text: fact ?? '', emphasis: true };
    }
    if (part.startsWith('*')) return { text: part.slice(1, -1), emphasis: true };
    return { text: part, emphasis: false };
  });
}
