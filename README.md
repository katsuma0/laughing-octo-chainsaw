![Rumpus: a game on the TV, controls on everyone's phones](docs/rumpus.png)

# Rumpus

Twenty-six party games for one big screen and a sofa full of phones. Put your laptop on the TV, everyone scans the code, and you're playing. No app, no accounts, nothing to install on the phones.

2 to 8 players.

## Start a party

Install [Node.js](https://nodejs.org) 18 or newer on the laptop. Then press the green **Code** button at the top of this page, choose **Download ZIP** and unzip it.

- **Mac:** double-click `start-mac.command`. If macOS blocks it the first time, go to System Settings, then Privacy & Security, and choose **Open Anyway**. On older versions, right-click the file and choose Open.
- **Windows:** double-click `start-windows.bat`. If Windows warns you about it, choose **More info**, then **Run anyway**. If the firewall asks, allow private networks.
- **From a terminal, on anything:**

```bash
npm install
```

```bash
npm start
```

A page opens on the laptop. Then:

1. Put the laptop on the TV and press **Open the room**.
2. Everyone scans the QR code with their phone camera, or opens the address on screen and types the four letters.
3. The first person in picks the games from their phone. The laptop's arrow keys work too.

An HDMI cable is best. Wireless casting works, but the picture arrives a moment late, which you'll feel in the reaction games. The speed of the phones isn't affected.

## The games

![Posters for all 26 games](docs/posters.png)

### Have a laugh

| | | Players | Minutes |
|---|---|---|---|
| **Back Talk** | Two answers go head to head. The funniest one wins. | 3–8 | 10 |
| **Lip Service** | You star in a film with one line missing. Write it. | 3–8 | 7 |
| **Bald-Faced** | Invent a lie. Spot the truth. | 2–8 | 8 |
| **Pants on Fire** | Two truths, one lie. Whose trousers are smoking? | 2–8 | 8 |
| **Finger Pointing** | Who's most likely to? Point the finger in secret. | 3–8 | 6 |
| **Art Fraud** | Terrible drawings, fake titles, one real answer. | 3–8 | 12 |
| **Crossed Wires** | Write it, draw it, describe it. Watch it go wrong. | 3–8 | 10 |

### Read the room

| | | Players | Minutes |
|---|---|---|---|
| **Same Brain** | Match minds. Type what everyone else will type. | 2–8 | 5 |
| **Blown Cover** | Everyone knows where you are. Except the spy. | 3–8 | 10 |
| **Tough Call** | Would you rather? Guess how your friends would choose. | 2–8 | 6 |
| **Odd Duck** | Everyone knows the secret word. Except one of you. | 3–8 | 8 |
| **Sliding Scale** | Give a clue for a secret spot between two opposites. | 2–8 | 7 |
| **Pecking Order** | Put four things in order the way your friend would. | 2–8 | 6 |
| **Copycat** | Give a one-word clue. If somebody copies you, the cat eats it. | 3–8 | 7 |

### Big brains

| | | Players | Minutes |
|---|---|---|---|
| **Know-It-All** | Fast trivia, a sorting dash, and one big gamble. | 2–8 | 6 |
| **Far Flung** | Drop a pin on the map. Hope for the best. | 2–8 | 5 |
| **Ballpark** | Nobody knows the number. Get closest. | 2–8 | 5 |
| **Dig Deep** | Obvious answers barely scratch the surface. Think weirder. | 2–8 | 5 |
| **Square Eyes** | Name the picture before it comes into focus. | 2–8 | 5 |
| **Goldfish** | Memory games for people with terrible memories. | 2–8 | 5 |
| **Letter Rip** | One letter, five categories, not much time. | 2–8 | 9 |

### Quick hands

| | | Players | Minutes |
|---|---|---|---|
| **Pop Quiz** | Name something, anything, before the balloon bursts on you. | 2–8 | 6 |
| **Elbow Room** | Your phone is a joystick. Shove everybody off. | 2–8 | 5 |
| **Short Fuse** | Type a word with these letters in it. Quickly, please. | 2–8 | 5 |
| **Wet Paint** | Draw live on the TV while everyone shouts guesses. | 2–8 | 8 |
| **Butterfingers** | Quick-fire thumb games. Pure reflexes. | 2–8 | 4 |

![Six of the games on the TV](docs/games.png)

## Running the show

The first player in is the host. Tapping their own face at the top of their phone brings up pause, skip and end game. If they leave, the next person takes over.

On the laptop:

| Key | |
|---|---|
| Arrows, Enter | Choose and start a game |
| R | Surprise me |
| Space | Pause and carry on |
| → | Skip ahead during a game |
| Esc | Back to the lobby from the menu |
| F | Fullscreen |
| M | Sound on or off |

## If a phone can't connect

- **Same Wi-Fi?** Phones and laptop need to be on the same network. A phone that has slipped onto mobile data won't get through.
- **Guest or office Wi-Fi?** Those often stop devices talking to each other. Use a home network, or share a hotspot from one phone and put everybody on it.
- **Firewall?** Let Node.js accept connections on private networks.
- **VPN on the laptop?** Turn it off. It can hide the real address.
- **Still nothing?** The lobby offers another address if the laptop has more than one.

Phones that lock themselves, drop off the Wi-Fi or refresh the page go straight back to their seat with their score. Rounds wait a few seconds for them. If the laptop's page is refreshed, press **Carry on** and the game picks up where it was.

## Try it on your own

Open a room, then fill it with pretend players. Swap in your own code:

```bash
npm run bots -- ABCD 4
```

## Make it yours

Every question, prompt and picture list is in [`server/content`](server/content), in plain lists you can add to. Restart to see the changes. In-jokes are strongly encouraged.

To add a game, copy one of the short files in [`server/games`](server/games) and add it to `index.js` there. The comments at the top of [`server/game.js`](server/game.js) explain the handful of building blocks. The tests will play it from start to finish by themselves:

```bash
npm test
```

## Playing further afield

Any host that runs Node and allows WebSockets will do. Set `PORT`, and `PUBLIC_URL` to the address people will visit. Open `/tv` on the big screen and phones join from anywhere, though everyone still needs to see the TV.

## How it works

The laptop runs a small web server that holds the whole game. The TV page and the phones each keep one WebSocket open to it, so a tap travels phone to laptop to screen without leaving the room. Phones time their own reaction games, so nobody's Wi-Fi costs them a point. There's no build step, and just three dependencies.

## Credits

Map shapes come from [Natural Earth](https://www.naturalearthdata.com), which is public domain. Type is Bagel Fat One and Familjen Grotesk, both under the SIL Open Font License (see [`public/fonts`](public/fonts)). Short Fuse checks words with [word-list](https://github.com/sindresorhus/word-list). Everything else, from the questions to the characters, was made for Rumpus.
