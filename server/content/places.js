// Blown Cover: somewhere to be, and seven people you might be there.
const P = (name, roles) => ({ name, roles: roles.split('|') });
export const places = [
  P('A submarine', 'The captain|The cook|On sonar|A stowaway|The engineer|First day on the job|Badly seasick'),
  P('A wedding', 'The bride|The groom|An ex|The DJ|The vicar|A bored child|The best man'),
  P('A zoo', 'The vet|The penguin keeper|Lost|Selling ice cream|On a school trip|Allergic to fur|The gorilla'),
  P('The circus', 'The clown|The acrobat|Fired from the cannon|Selling popcorn|The ringmaster|Front row|Afraid of clowns'),
  P('A hospital', 'The surgeon|A nurse|The patient|A nervous visitor|The porter|A trainee|Here by mistake'),
  P('A primary school', 'The head teacher|A pupil|The caretaker|The dinner lady|An inspector|A substitute teacher|An angry parent'),
  P('The beach', 'The lifeguard|Badly sunburnt|Building a sandcastle|Selling ice cream|A surfer|Metal detecting|Buried up to the neck'),
  P('An airport', 'The pilot|Late for a flight|A security guard|Lost luggage|A nervous flyer|On a stag do|The sniffer dog'),
  P('A supermarket', 'On the tills|The manager|Hiding from an ex|A shoplifter|Giving out free cheese|Doing the big shop|A lost toddler'),
  P('A haunted house', 'The ghost|A sceptic|The estate agent|A cat|Here on a dare|The butler|Spending the night'),
  P('A film set', 'The director|The star|The stunt double|Doing the make-up|An extra|Holding the clapperboard|The star’s dog'),
  P('A space station', 'The commander|A scientist|A space tourist|Homesick|An alien in disguise|Fixing the toilet|On a video call'),
  P('A pirate ship', 'The captain|The parrot|The cook|In the crow’s nest|A prisoner|The new recruit|Scrubbing the deck'),
  P('A restaurant kitchen', 'The head chef|Washing up|A food critic|The waiter|The health inspector|On fire|Making the puddings'),
  P('A gym', 'A personal trainer|First visit since January|Taking selfies|The cleaner|A bodybuilder|Selling memberships|Stuck under a weight'),
  P('A library', 'The librarian|Asleep|Revising for an exam|Whispering too loudly|An author|Returning a very late book|Reading to children'),
  P('A ski slope', 'The instructor|A complete beginner|A snowboarder|On the rescue team|Stuck on the chairlift|Only here for the hot chocolate|An Olympic hopeful'),
  P('A farm', 'The farmer|The vet|A sheepdog|A city cousin|Driving the tractor|Picking strawberries|The prize pig'),
  P('A casino', 'The dealer|On a winning streak|Down to the last chip|Running security|A card counter|The singer|Serving drinks'),
  P('A steam train', 'The driver|The ticket inspector|A train spotter|Without a ticket|A detective|The tea trolley|Shovelling coal'),
  P('A castle', 'The king|A knight|The jester|The tour guide|Stuck in the dungeon|The cook|Guarding the gate'),
  P('A swimming pool', 'The lifeguard|A synchronised swimmer|Wearing armbands|Dive-bombing|The cleaner|Teaching a class|Lost a plaster'),
  P('A theatre', 'The lead actor|Understudy|In the front row|Selling programmes|Working the lights|A critic|Coughing loudly'),
  P('A police station', 'A detective|A suspect|The lawyer|A witness|On the front desk|The police horse|Reporting a stolen bike'),
  P('A garden centre', 'The manager|Here for the café|Buying one cactus|Watering everything|Selling gnomes|Allergic to pollen|A retired couple’s dog'),
  P('A launderette', 'The owner|Missing a sock|In a dressing gown|A student|Washing a duvet|Waiting out the rain|A repair person'),
  P('An ice rink', 'A figure skater|Hanging on to the edge|A hockey player|Driving the ice machine|Renting out boots|A coach|Nursing a bruise'),
  P('A campsite', 'Putting up a tent|Cooking sausages|The site owner|Kept awake by snoring|A very loud family|Afraid of moths|Playing the guitar'),
  P('A bowling alley', 'The league champion|Using the bumpers|Handing out shoes|At a birthday party|The mechanic|On an awkward first date|Only here for nachos'),
  P('The dentist', 'The dentist|The patient|The receptionist|Waiting nervously|The dental nurse|A child with a sticker|Here to fix the drill'),
  P('A museum at night', 'The night guard|A burglar|An archaeologist|Locked in by accident|A mummy|The cleaner|A caveman exhibit'),
  P('A funfair', 'Running the big wheel|Feeling sick|Winning a goldfish|The fortune teller|Selling candy floss|Too short to ride|On the ghost train'),
];

/** Openers for whoever can't think of a question. They fit anywhere, so they give nothing away. */
export const openers = `
How did you get here?|What can you smell?|What are you wearing on your feet?|Would you bring a child here?|How long are you staying?|What’s the worst thing about it?
Did you need a ticket?|What’s the noise like?|Have you been before?|What’s in your pockets?|Who’s in charge?|What’s the food like?|What happens if it rains?
What would get you thrown out?|What’s the floor made of?|What are you sitting on?|Is it good for a first date?|What’s the busiest day?|What does it cost?
What would you pinch?|Could you live here?|Do people ever cry here?|Are you allowed to run?|What’s the light like?|How many people are here?|What’s the first thing you noticed?
What time does it open?|Would your gran like it?|What’s the temperature?|Can you take photos?|What did you do before you came?|What’s the best bit?|Is anybody famous here?|What’s the dress code?
`.trim().split(/[|\n]/);
