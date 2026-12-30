# Lunaria Arcade

**English** · [Italiano](README.it.md) · Version 1.22.0 · Android and web

I built Lunaria Arcade with AI assistance from **ChatGPT and OpenAI Codex**. I wanted to be able to play a quick puzzle by myself, pass my phone across the table for a game of Backgammon or get a group together for cards. All **28 games** share one home screen, with illustrated guides and an interface in **18 languages**.

[**Play online**](https://patch-inc.github.io/lunaria-arcade/) · [Download HTML](https://github.com/Patch-inc/lunaria-arcade/releases/download/v1.22.0/Lunaria-Arcade-1.22.0-offline.html) · [Android test APK](https://github.com/Patch-inc/lunaria-arcade/releases/download/v1.22.0/Lunaria-Arcade-1.22.0-prova.apk) · [Release notes and checksums](https://github.com/Patch-inc/lunaria-arcade/releases/tag/v1.22.0)

<p align="center">
  <img src="screenshots/games.png" width="31%" alt="Game library">
  <img src="screenshots/backgammon.png" width="31%" alt="Two-player Backgammon">
  <img src="screenshots/sudoku.png" width="31%" alt="Sudoku">
</p>

## What changed in 1.22.0

**Nearby on Android.** I fixed a Wi-Fi permission issue that could stop **Create lobby** on Android 16 even after players had granted the requested permissions. Update both phones before trying again. Lunaria now retries a temporary startup failure once and tells you what to check if it still cannot connect.

**18 languages offline.** I revised game titles, scores, instructions and results, including the illustrated guides. Each player can choose a language independently. Lunaria’s connection dialogs follow the app language. Android permission prompts follow the system language.

[Download the illustrated 1.22.0 walkthrough in English](https://github.com/Patch-inc/lunaria-arcade/releases/download/v1.22.0/Lunaria-Arcade-1.22.0-preview.html) and open it in your browser. To try Nearby itself, use the Android APK.

<details>
<summary>Seven moves to win Four in a Row in the Android 16 Nearby test</summary>

<img src="screenshots/nearby.png" width="300" alt="Seven moves to win Four in a Row in the Android 16 Nearby test">

The result on the first of two Android emulators. Google Play services used Wi-Fi Direct with mobile data turned off and no shared Wi-Fi network.

</details>

## Play your first game

Drag the honeycomb to bring a game into the center. Pinch to zoom, or use the arrow keys, **+**, **−** and **Home**. To match the screenshots, tap the flag in the top bar and select **English**. Wordle dictionaries and Taboo decks are available in Italian and English.

**Try Backgammon with a friend.** Choose Player 1’s color and tap **Two players on one phone**. The higher opening roll goes first and uses both dice. The board stays still. A gold frame and arrow show whose turn it is. If a checker gets hit, tap the center bar and choose a highlighted point to re-enter.

Tap the Lunaria logo for a break. Open Backgammon again to resume, or use **How to play** to try moves in the illustrated guide. This mode works offline.

The [Backgammon walkthrough from version 1.21.1](https://github.com/Patch-inc/lunaria-arcade/releases/download/v1.21.1/Lunaria-Arcade-1.21.1-preview.html) shows the opening roll, legal moves and how to score a gammon. Some button labels have changed since that release.

## Choose an edition

| Where you want to play | What to use |
| --- | --- |
| A phone or computer, including offline | Save the standalone HTML and open it in a recent browser with JavaScript enabled. The games, artwork and dictionaries are in the file. |
| An Android phone or tablet | Use the test APK on Android 9 or later with an up-to-date System WebView. Android can also host a Wi-Fi table or connect through Nearby. |
| Several devices on the same local network | Host from the Android app or use the Python server below. Guests can follow the invite in a browser, including on iPhone. |

The supplied APK is a **debug build** (`it.lunaria.arcade.debug`, version `1.22.0-debug`, version code 35). If you installed the 1.21.1 test APK, open the new APK and choose **Update** to keep your saves. If Android offers a separate installation, check the installed edition and signing key first. Local builds can have a different signature. For web saves, keep using the same browser and address.

## All 28 games

The home screen has 19 bubbles. Some open a family of games, such as **Neapolitan Cards**. These groups may help you pick a table.

| Category | Games |
| --- | --- |
| Puzzles and solo play | Wordle, Sudoku, Prisma, Classic Solitaire, Spider |
| Boards and grids | Chess, Backgammon, Battleship, Four in a Row, Tic-tac-toe, Ultimate Tic-tac-toe |
| Billiards | Billiards, with 8-ball, 9-ball, snooker and free practice |
| Neapolitan cards | Briscola, Scopa, Scopone, Tressette, Seven and a Half (Sette e mezzo) |
| Melds and combinations | Burraco, Canasta, Rummy, Scala 40, Machiavelli |
| Chips and hands | Blackjack, Texas Hold’em, Italian Poker |
| Group games | Taboo, UNO, Cards Against Humanity **(18+)** |

Chips and points are virtual. Cards Against Humanity contains explicit material. Everyone joining that table must confirm they are an adult.

## Play together

**One device.** Choose the shared-device option in a supported game. For example, in Battleship you can drag each ship out of the dock or tap a ship and a square. The game hides the board between turns.

**Friends lobby.** Tap the two-person icon on the home screen and enter a name. The lobby supports **23 games** and up to **eight people**. The games offered depend on the group size. Billiards uses two devices. In Taboo the second screen belongs to the referee.

### Nearby on two Android phones

1. Install the **1.22.0 APK** on both phones and check that Google Play Services is available. Turn on Bluetooth and Wi-Fi and allow access to nearby devices. You can play without a router, hotspot or mobile data.
2. Open **Friends lobby → Nearby** on both phones. One player taps **Create lobby**. The other taps **Find nearby games** and selects the six-character lobby ID displayed on the host’s phone.
3. A separate numeric confirmation code appears. Compare it on both screens and accept only if the codes match. Once the lobby shows **2 / 8**, the host taps **Choose a game**.

If creation or discovery fails, read the message at the top. It distinguishes missing permissions, disabled radios, location settings and Google Play Services issues. The Wi-Fi permission fixed in this release is declared in the APK and has no separate switch.

### Wi-Fi on a shared network

Choose **Wi-Fi** on a trusted local network. The host selects **Create lobby** in the Android app or on the local server and shares the invitation. Guests open the link in a browser or paste it into the app. A standalone HTML file opened from disk cannot host this lobby on its own.

### Switch games together

With either connection, the host can return to the home screen, open the lobby and tap **Switch games**. Confirming ends the current game for everyone while keeping the group together.

Keep the host app or tab open. Closing the host process ends the room. A guest network that isolates devices can block Wi-Fi invitations. Switching between Wi-Fi and Nearby requires creating a new lobby. The [multiplayer guide](MULTIPLAYER.md) covers individual invitations, permissions and reconnection in Italian.

## Build from this repository

The [web source](app/src/main/assets/www/) contains the interface and game rules. The [Android app](app/src/main/java/it/lunaria/arcade/) loads it into a WebView and adds native features such as nearby connections. The [Python tools](tools/) package the same source for browsers. Run the following commands from the directory containing `settings.gradle`.

### Web and offline editions

Use Python 3.10 or later. On Windows, replace `python3` with `py -3`.

```sh
python3 Esporta-web.py
```

Open `edizioni/Lunaria-Arcade.html` for offline play. The export also creates the static site in `edizioni/sito/` and the Android Wi-Fi guest page in `app/src/main/assets/cards-guest.html`. Run the export again after changing web assets.

To preview the site on this computer, run the following command and open [localhost:8000](http://127.0.0.1:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory edizioni/sito
```

To host a multiplayer room on a trusted local network, start the dedicated server instead. Open the address it prints, create a lobby and share the invitation. Leave the server and host page running throughout the game. Press **Ctrl+C** to stop the server.

```sh
python3 tools/carte-sala.py --html edizioni/Lunaria-Arcade.html
```

### Android

1. Run the web export above first to create the guest page.
2. Open the repository root in Android Studio with JDK 17 and Android SDK 36. Allow Gradle to download its dependencies on the first build. The project includes Gradle Wrapper 8.13 and uses Android Gradle Plugin 8.11.1.
3. Click **Run**, or use `./gradlew :app:assembleDebug` on macOS/Linux or `.\gradlew.bat :app:assembleDebug` in Windows PowerShell. The APK is written to `app/build/outputs/apk/debug/app-debug.apk`.

See the [Android project guide](Android.md) for the module layout and update instructions in Italian.

### Tests and limitations

With Node.js 22 or later, run the [test suite](tests/) from the project root.

```sh
node --test tests/*.test.mjs
```

The [1.22.0 test notes](VERIFICHE.md) report **412 passing Node.js tests** and a successful Android build with 0 lint errors and 13 warnings. Two Android 16 emulators completed a seven-move game of Four in a Row over Wi-Fi Direct, with mobile data off and no shared Wi-Fi network. Both then opened Backgammon in the same lobby without reconnecting.

Separate simulations covered groups of two, four and eight. Range, latency and long sessions still need [testing on physical phones](COLLAUDO-NEARBY.md). Layout checks in all 18 languages covered menus, guides and connection alerts. These checks assess how the text fits on screen and leave linguistic accuracy to native speakers.

## How I used AI

I chose the games, the ways to play together and the details I wanted to change between versions. ChatGPT and OpenAI Codex helped me write code, refine the controls, test the rules and prepare the documentation. I used OpenAI ImageGen for the illustrations listed in the [artwork notes](Illustrazioni.txt).

## Credits and reuse

Lunaria is an independent project. The [credits](CREDITS.md) identify third-party artwork, sounds, dictionaries, fonts and game material. Their terms vary. In particular, the Cards Against Humanity adaptation, translation and module carry a noncommercial, share-alike license. See the [complete in-app notices](app/src/main/assets/www/legal/credits.txt) and [version history](LEGGIMI.md) for details.
