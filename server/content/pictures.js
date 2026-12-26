// Every picture in public/js/pictures.js: [id, what to call it, other answers that count]
export const pictures = [
  ['cat', 'A cat', 'kitten', 'kitty'], ['dog', 'A dog', 'puppy'], ['penguin', 'A penguin'], ['snail', 'A snail'], ['octopus', 'An octopus', 'squid'],
  ['bee', 'A bee', 'wasp', 'bumblebee', 'honey bee'], ['owl', 'An owl'], ['whale', 'A whale'], ['elephant', 'An elephant'], ['crab', 'A crab', 'lobster'],
  ['frog', 'A frog', 'toad'], ['flamingo', 'A flamingo'], ['butterfly', 'A butterfly', 'moth'], ['snake', 'A snake'], ['shark', 'A shark'],
  ['pig', 'A pig', 'piglet', 'hog'], ['tortoise', 'A tortoise', 'turtle'], ['spider', 'A spider'], ['giraffe', 'A giraffe'], ['hedgehog', 'A hedgehog', 'porcupine'],
  ['pizza', 'A slice of pizza', 'pizza', 'pizza slice'], ['icecream', 'An ice cream', 'ice cream cone', 'cone', 'gelato'], ['banana', 'A banana'], ['burger', 'A burger', 'hamburger', 'cheeseburger'],
  ['doughnut', 'A doughnut', 'donut', 'ring doughnut'], ['egg', 'A fried egg', 'egg', 'frying pan', 'egg in a pan', 'breakfast'], ['pineapple', 'A pineapple'], ['watermelon', 'A slice of watermelon', 'watermelon', 'melon'],
  ['cupcake', 'A cupcake', 'muffin', 'fairy cake', 'cake'], ['mushroom', 'A mushroom', 'toadstool'], ['cheese', 'A piece of cheese', 'cheese', 'wedge of cheese'],
  ['umbrella', 'An umbrella', 'brolly', 'parasol'], ['guitar', 'A guitar', 'acoustic guitar'], ['camera', 'A camera'], ['lightbulb', 'A light bulb', 'bulb', 'light', 'lamp'], ['key', 'A key'],
  ['rocket', 'A rocket', 'spaceship', 'rocket ship', 'spacecraft'], ['hotairballoon', 'A hot air balloon', 'balloon', 'air balloon'], ['boat', 'A sailing boat', 'boat', 'sailboat', 'ship', 'yacht'],
  ['trafficlight', 'A traffic light', 'stop light', 'traffic signal'], ['teapot', 'A teapot', 'kettle', 'tea'], ['bicycle', 'A bicycle', 'bike', 'push bike'], ['candle', 'A candle'], ['anchor', 'An anchor'],
  ['scissors', 'A pair of scissors', 'scissors'], ['lighthouse', 'A lighthouse'], ['snowman', 'A snowman'], ['robot', 'A robot'], ['crown', 'A crown', 'tiara'], ['cactus', 'A cactus', 'cacti'],
  ['volcano', 'A volcano'], ['windmill', 'A windmill'], ['train', 'A train', 'steam train', 'steam engine', 'locomotive'], ['submarine', 'A submarine', 'sub'], ['alarmclock', 'An alarm clock', 'clock'],
  ['dice', 'A pair of dice', 'dice', 'die'], ['trophy', 'A trophy', 'cup', 'award'], ['teddy', 'A teddy bear', 'teddy', 'bear'], ['telephone', 'A telephone', 'phone'], ['toaster', 'A toaster', 'toast'],
  ['toiletroll', 'A toilet roll', 'toilet paper', 'loo roll', 'bog roll'], ['sock', 'A sock', 'stocking'], ['plunger', 'A plunger', 'toilet plunger', 'sink plunger'], ['cloud', 'A rain cloud', 'cloud', 'rain', 'storm cloud'],
].map(([id, name, ...also]) => ({ id, name, also: [name, ...also] }));

export const pictureName = (id) => pictures.find((p) => p.id === id)?.name || id;
