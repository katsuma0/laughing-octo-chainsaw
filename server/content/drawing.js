// Quick things to draw and guess, live.
export const drawWords = `
umbrella, volcano, snail, birthday cake, lighthouse, cactus, octopus, bicycle, igloo, toaster, dragon, pineapple,
helicopter, scarecrow, submarine, mermaid, trampoline, giraffe, campfire, sandcastle, vampire, skateboard, snowman,
hot air balloon, windmill, treasure map, jellyfish, robot, fishing rod, waterfall, moustache, spider web, ice cream,
roller coaster, penguin, washing machine, crown, pirate ship, bow tie, telescope, mushroom, parachute, hedgehog, guitar,
rainbow, tornado, sunglasses, haircut, sandwich, traffic light, ladder, alien, swimming pool, lawnmower, popcorn,
ghost, bathtub, kite, camel, wheelbarrow, unicorn, wedding, barbecue, chess, escalator, flamingo, magnet, sleepwalking,
dentist, yoga, astronaut, hiccups, chimney, time machine, seesaw, saxophone, crocodile, picnic, vacuum cleaner,
fire engine, beehive, tightrope, shadow, shipwreck, headphones, toothbrush, rocking chair, porcupine, drum kit,
sneeze, sunburn, juggling, tug of war, knight, lightning, garden gnome, spaghetti, candle, turtle, anchor, wig,
bungee jump, treehouse, elevator, dominoes, lobster, pyramid, zebra crossing, hammock, compass, donut, tooth fairy
`.split(',').map((s) => s.trim()).filter(Boolean);

// Odd titles for the forgery game.
export const artTitles = [
  'A nervous potato', 'Grandma wins the race', 'Too many ducks', 'The horse knows', 'Monday morning, but underwater',
  'A very small emergency', 'Two snails breaking up', 'Bread with a secret', 'The moon needs a nap', 'Angry cloud, polite rain',
  'A ghost at the dentist', 'My uncle the lamp', 'The worst picnic', 'A shark on holiday', 'Cheese for president',
  'Haircut gone wrong', 'The last biscuit', 'A penguin with regrets', 'Fancy worm', 'Robot learns to cry',
  'Nobody invited the octopus', 'Sausage in a hurry', 'The world’s laziest wizard', 'An owl who hates books', 'Sunburnt snowman',
  'A fork in love', 'The cat owes me money', 'Vampire breakfast', 'Slow motion sneeze', 'A cactus wants a hug',
  'Dinosaur stuck in a lift', 'The haunted sandwich', 'A bee with a day job', 'Giant baby, tiny car', 'The committee of frogs',
  'Pigeon in charge', 'Someone ate the map', 'A crab doing taxes', 'Bad news for the balloon', 'Jealous mermaid',
  'The spoon has escaped', 'An egg with big plans', 'Dad found the disco', 'The goose is not sorry', 'A mountain with stage fright',
  'Late for the pirate ship', 'Too strong for the gym', 'Lost in the sofa', 'The volcano is shy', 'Three legs, no problem',
  'A bear reviews the hotel', 'Soup accident', 'The tooth fairy retires', 'Sheep pretending to be a cloud', 'A door with feelings',
  'Alien at the bus stop', 'The clown’s day off', 'Knitting gone too far', 'One brave carrot', 'A spider’s birthday party',
];
