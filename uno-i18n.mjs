// The six guide steps follow the illustrated panels in the rules sheet.
const copy={
  it:{
    color:'Scegli il colore',challenge:'Contesta il +4',accept:'Pesca 4',
    guilty:'Il +4 era irregolare. Chi l’ha giocato pesca 4 carte. Tocca a te.',
    fair:'Il +4 era valido. Peschi 6 carte e salti il turno.',
    warn:'Hai una carta del colore richiesto. Se ti contestano il +4, peschi 4 carte.',
    catch:'Non ha detto UNO!',call:'Premi UNO! prima di giocare la penultima carta.',ready:'UNO! prenotato',
    skip:'Turno saltato',reverse:'Cambio di direzione',swap:'Scambia le mani',mix:'Mescola le mani',
    again:'Turno extra',all:'Gli altri pescano 2 carte a testa',wild:'Cambio colore',
    classic:'Classico',single:'Mano singola',target:'Traguardo',deck:'Mazzo',extras:'Jolly personalizzabili',
    drawn:'Gioca la carta appena pescata o passa.',partner:'Compagno',choose:'Scegli una persona',rule:'Apertura',
    guide:[
      'Inizi con 7 carte. Giocane una dello stesso colore, numero o simbolo, oppure un jolly. Puoi anche pescarne una. Dopo la pesca puoi giocare solo quella o passare.',
      'Con il +2 chi segue pesca 2 carte e salta il turno. Non può rispondere con un altro +2. In due, con Salta o Inverti giochi di nuovo.',
      'Con un jolly scegli il colore. Puoi usare il +4 solo se non hai il colore richiesto. Se chi segue contesta e hai bluffato, peschi 4 carte. Se il +4 era valido, chi ha contestato ne pesca 6 e salta il turno.',
      'Premi UNO! prima di restare con una carta. Puoi rimediare finché chi ti segue non fa una mossa. Se qualcuno ti scopre prima, peschi 2 carte.',
      'Anche l’ultimo +2 o +4 si risolve prima del conteggio. Somma le carte rimaste agli avversari. I numeri valgono da 0 a 9, le azioni 20, i jolly classici 50 e quelli opzionali 40. In coppia escludi le carte del compagno.',
      'Puoi aggiungere Scambia le mani o Mescola le mani e fino a 3 jolly personalizzati. Per ciascuno scegli un turno extra o fai pescare 2 carte a tutti gli altri. Se chiudi con Scambia o Mescola, le mani restano come sono.'
    ]
  },
  en:{
    color:'Choose a color',challenge:'Challenge the +4',accept:'Draw 4',
    guilty:'The +4 was illegal. The player who used it draws 4. Your turn.',
    fair:'The +4 was legal. Draw 6 and miss your turn.',
    warn:'You have a card of the current color. If challenged, you’ll draw 4.',
    catch:'They didn’t say UNO!',call:'Tap UNO! before playing your second-to-last card.',ready:'UNO! queued',
    skip:'Turn skipped',reverse:'Reverse direction',swap:'Swap hands',mix:'Shuffle hands',
    again:'Extra turn',all:'Everyone else draws 2',wild:'Change color',
    classic:'Classic',single:'Single hand',target:'Target score',deck:'Deck',extras:'Custom wilds',
    drawn:'Play the card you just drew or pass.',partner:'Partner',choose:'Choose a player',rule:'Opening card',
    guide:[
      'Start with 7 cards. Play one card matching the color, number or symbol, or play a wild. You can draw one card instead. Then play only that card or pass.',
      'A +2 makes the next player draw 2 and miss a turn. They can’t play another +2 on top. With two players, Skip and Reverse both give you another turn.',
      'A wild lets you choose the color. Use +4 only if you have no card of the current color. If challenged and caught bluffing, you draw 4. If the +4 was legal, the challenger draws 6 and misses a turn.',
      'Tap UNO! before going down to one card. You can still call it until the next player acts. If someone catches you first, draw 2.',
      'Resolve a final +2 or +4 before scoring. Count cards left in opponents’ hands. Numbers score face value, actions 20, regular wilds 50 and optional wilds 40. In teams, leave out your partner’s cards.',
      'Add Swap Hands or Shuffle Hands and up to 3 custom wilds. For each, choose an extra turn or make everyone else draw 2. If Swap or Shuffle is your last card, the hand ends without moving any cards.'
    ]
  },
  de:{
    color:"Farbe wählen",challenge:"+4 anzweifeln",accept:"4 ziehen",
    guilty:"Die +4 war nicht erlaubt. Wer sie gespielt hat, zieht 4 Karten. Du bist dran.",
    fair:"Die +4 war erlaubt. Zieh 6 Karten und setze aus.",
    warn:"Du hast die passende Farbe. Wird deine +4 angezweifelt, ziehst du 4 Karten.",catch:"UNO vergessen!",
    call:"Tippe auf UNO!, bevor du deine vorletzte Karte spielst.",ready:"UNO! vorgemerkt",skip:"Aussetzen",
    reverse:"Richtungswechsel",swap:"Handkarten tauschen",mix:"Handkarten mischen",again:"Noch ein Zug",
    all:"Alle anderen ziehen 2",wild:"Farbwahl",classic:"Klassisch",single:"Eine Runde",target:"Punkteziel",
    deck:"Kartensatz",extras:"Eigene Joker",drawn:"Spiele nur die gerade gezogene Karte oder passe.",
    partner:"Teampartner",choose:"Person auswählen",rule:"Startkarte",
    guide:[
      "Du startest mit 7 Karten. Lege eine Karte mit passender Farbe, Zahl oder passendem Symbol oder einen Joker. Du kannst auch eine Karte ziehen und dann nur diese spielen oder passen.",
      "Bei +2 zieht die nächste Person 2 Karten und setzt aus. Eine weitere +2 ist nicht erlaubt. Zu zweit bist du nach Aussetzen oder Richtungswechsel erneut dran.",
      "Mit einem Joker wählst du die Farbe. +4 ist nur ohne passende Farbe erlaubt. Wird dein Bluff aufgedeckt, ziehst du 4 Karten. War die +4 erlaubt, zieht die Person, die sie angezweifelt hat, 6 und setzt aus.",
      "Drücke UNO!, bevor du nur noch eine Karte hast. Du kannst es bis zum nächsten Zug nachholen. Erwischt dich vorher jemand, ziehst du 2.",
      "Auch die letzte +2 oder +4 gilt. Zähle danach nur gegnerische Karten. Zahlen zählen ihren Wert, Aktionen 20, normale Joker 50 und optionale Joker 40. Das eigene Team zählt nicht.",
      "Wähle Tauschen oder Mischen und bis zu 3 eigene Joker. Jeder gibt dir einen weiteren Zug oder lässt alle anderen 2 ziehen. Als letzte Karte beenden Tauschen und Mischen die Runde sofort."
    ]
  },
  fr:{
    color:"Choisir la couleur",challenge:"Contester le +4",accept:"Piocher 4",
    guilty:"Le +4 était interdit. La personne qui l’a joué pioche 4 cartes. À toi de jouer.",
    fair:"Le +4 était valable. Pioche 6 cartes et passe ton tour.",
    warn:"Tu as la couleur demandée. Si on conteste ton +4, tu pioches 4 cartes.",catch:"UNO oublié !",
    call:"Touche UNO! avant de jouer ton avant-dernière carte.",ready:"UNO! activé",skip:"Tour sauté",
    reverse:"Inversion du sens",swap:"Échanger les mains",mix:"Mélanger les mains",again:"Tour supplémentaire",
    all:"Les autres piochent 2 cartes",wild:"Changer de couleur",classic:"Classique",single:"Une manche",
    target:"Objectif",deck:"Paquet",extras:"Jokers personnalisés",drawn:"Joue la carte que tu viens de piocher ou passe.",
    partner:"Partenaire",choose:"Choisir une personne",rule:"Première carte",
    guide:[
      "Tu commences avec 7 cartes. Joue une carte de même couleur, chiffre ou symbole, ou un joker. Tu peux aussi piocher une carte, puis jouer uniquement celle-ci ou passer.",
      "Avec un +2, la personne suivante pioche 2 cartes et passe son tour. Impossible de cumuler les +2. À deux, Passe ton tour ou Inversion te permet de rejouer.",
      "Un joker change la couleur. Le +4 exige de ne pas avoir la couleur en cours. Si on démasque ton bluff, tu pioches 4 cartes. Si le +4 était valable, la personne qui a contesté pioche 6 cartes et passe son tour.",
      "Touche UNO! avant de n’avoir plus qu’une carte. Tu peux te rattraper avant que la personne suivante ne joue. Si on te prend de vitesse, pioche 2 cartes.",
      "Applique le dernier +2 ou +4 avant de compter les cartes adverses. Les chiffres valent leur valeur, les actions 20, les jokers classiques 50 et les jokers optionnels 40. Ignore les cartes de ton partenaire.",
      "Ajoute Échange ou Mélange et jusqu’à 3 jokers personnalisés. Pour chacun, rejoue ou fais piocher 2 cartes aux autres. En dernière carte, Échange ou Mélange termine la manche sans déplacer les cartes."
    ]
  },
  es:{
    color:"Elige un color",challenge:"Desafiar el +4",accept:"Robar 4",
    guilty:"El +4 no era válido. Quien lo jugó roba 4 cartas. Es tu turno.",
    fair:"El +4 era válido. Roba 6 cartas y pierde el turno.",
    warn:"Tienes una carta del color actual. Si te desafían, robarás 4 cartas.",catch:"¡No dijo UNO!",
    call:"Pulsa UNO! antes de jugar tu penúltima carta.",ready:"UNO! preparado",skip:"Turno perdido",
    reverse:"Cambio de sentido",swap:"Intercambiar manos",mix:"Mezclar manos",again:"Turno extra",
    all:"Los demás roban 2 cartas",wild:"Cambio de color",classic:"Clásico",single:"Una mano",target:"Meta",deck:"Mazo",
    extras:"Comodines personalizados",drawn:"Juega solo la carta que acabas de robar o pasa.",partner:"Compañero",
    choose:"Elige a alguien",rule:"Carta inicial",
    guide:[
      "Empiezas con 7 cartas. Juega una del mismo color, número o símbolo, o un comodín. También puedes robar una carta. Después solo puedes jugar esa carta o pasar.",
      "Con un +2, la siguiente persona roba 2 cartas y pierde el turno. No se acumulan los +2. Si jugáis dos, con Salto o Cambio de sentido vuelves a jugar.",
      "El comodín te deja elegir color. Solo puedes usar un +4 si no tienes el color actual. Si te desafían y era un farol, robas 4. Si el +4 era válido, quien te desafió roba 6 y pierde el turno.",
      "Pulsa UNO! antes de quedarte con una carta. Puedes corregir el olvido hasta que actúe la siguiente persona. Si te descubren antes, robas 2 cartas.",
      "Resuelve el último +2 o +4 antes de puntuar. Cuenta las cartas rivales. Los números valen su cifra, las acciones 20, los comodines clásicos 50 y los opcionales 40. En parejas, excluye a tu compañero.",
      "Añade Intercambiar o Mezclar y hasta 3 comodines personalizados. Elige para cada uno un turno extra o que los demás roben 2. Como última carta, Intercambiar o Mezclar termina la mano sin mover las cartas."
    ]
  },
  pt:{
    color:"Escolhe a cor",challenge:"Contestar o +4",accept:"Comprar 4",
    guilty:"O +4 era inválido. Quem o jogou compra 4 cartas. É a tua vez.",
    fair:"O +4 era válido. Compras 6 cartas e perdes a vez.",
    warn:"Tens uma carta da cor atual. Se contestarem o teu +4, compras 4 cartas.",catch:"Não disse UNO!",
    call:"Toca em UNO! antes de jogar a penúltima carta.",ready:"UNO! preparado",skip:"Vez perdida",
    reverse:"Inverter sentido",swap:"Trocar mãos",mix:"Baralhar mãos",again:"Jogada extra",
    all:"Os outros compram 2 cartas",wild:"Mudar de cor",classic:"Clássico",single:"Mão única",target:"Objetivo",
    deck:"Baralho",extras:"Curingas personalizáveis",drawn:"Joga apenas a carta que acabaste de comprar ou passa.",
    partner:"Parceiro",choose:"Escolhe uma pessoa",rule:"Carta inicial",
    guide:[
      "Começas com 7 cartas. Joga uma da mesma cor, número ou símbolo, ou um curinga. Também podes comprar uma carta. Depois só podes jogar essa carta ou passar.",
      "Com o +2, a pessoa seguinte compra 2 cartas e perde a vez. Os +2 não se acumulam. A dois, Saltar ou Inverter deixa-te jogar de novo.",
      "O curinga permite escolher a cor. Só podes usar +4 se não tiveres a cor atual. Se contestarem o teu bluff, compras 4 cartas. Se o +4 era válido, quem contestou compra 6 e perde a vez.",
      "Toca em UNO! antes de ficares com uma carta. Ainda podes fazê-lo até à jogada seguinte. Se alguém reparar primeiro, compras 2 cartas.",
      "Resolve o último +2 ou +4 antes de contar as cartas adversárias. Os números valem o seu valor, as ações 20, os curingas clássicos 50 e os opcionais 40. Ignora as cartas do teu parceiro.",
      "Adiciona Trocar ou Baralhar e até 3 curingas personalizados. Para cada um escolhe uma jogada extra ou obriga os outros a comprar 2 cartas. Trocar ou Baralhar como última carta termina a mão sem mexer nas cartas."
    ]
  },
  sv:{
    color:"Välj färg",challenge:"Ifrågasätt +4",accept:"Dra 4",
    guilty:"+4 var otillåtet. Den som spelade kortet drar 4. Din tur.",
    fair:"+4 var tillåtet. Dra 6 kort och stå över din tur.",
    warn:"Du har rätt färg. Om någon ifrågasätter ditt +4 får du dra 4 kort.",catch:"Glömde UNO!",
    call:"Tryck på UNO! innan du spelar ditt näst sista kort.",ready:"UNO! förvalt",skip:"Överhoppad tur",
    reverse:"Byt riktning",swap:"Byt händer",mix:"Blanda händer",again:"Extra tur",all:"Alla andra drar 2",
    wild:"Byt färg",classic:"Klassiskt",single:"En omgång",target:"Poängmål",deck:"Kortlek",extras:"Egna jokrar",
    drawn:"Spela kortet du just drog eller passa.",partner:"Lagkamrat",choose:"Välj en spelare",rule:"Första kortet",
    guide:[
      "Börja med 7 kort. Spela ett kort med samma färg, siffra eller symbol, eller en joker. Du kan i stället dra ett kort. Därefter får du bara spela det kortet eller passa.",
      "Vid +2 drar nästa spelare 2 kort och står över. Man får inte lägga ännu ett +2. På två spelare får du en ny tur efter Hoppa över eller Byt riktning.",
      "En joker låter dig välja färg. Du får bara lägga +4 om du saknar aktuell färg. Avslöjas din bluff drar du 4. Om +4 var tillåtet drar den som ifrågasatte kortet 6 och står över.",
      "Tryck på UNO! innan du har ett kort kvar. Du kan rätta till det innan nästa spelare agerar. Om någon hinner före drar du 2 kort.",
      "Även ett sista +2 eller +4 gäller. Räkna sedan motståndarnas kort. Siffror ger sitt värde, specialkort 20, vanliga jokrar 50 och valfria jokrar 40. Räkna inte lagkamratens kort.",
      "Lägg till Byt händer eller Blanda händer och upp till 3 egna jokrar. Välj en extra tur eller låt alla andra dra 2 för varje joker. Som sista kort avslutar byte eller blandning omgången direkt."
    ]
  },
  fi:{
    color:"Valitse väri",challenge:"Haasta +4",accept:"Nosta 4",
    guilty:"+4 oli sääntöjen vastainen. Sen pelannut nostaa 4 korttia. Sinun vuorosi.",
    fair:"+4 oli sallittu. Nosta 6 korttia ja jätä vuoro väliin.",
    warn:"Sinulla on oikeaa väriä. Jos +4 haastetaan, nostat 4 korttia.",catch:"UNO unohtui!",
    call:"Paina UNO! ennen toiseksi viimeistä korttiasi.",ready:"UNO! valittu",skip:"Vuoro ohitettu",
    reverse:"Suunnanvaihto",swap:"Vaihda kädet",mix:"Sekoita kädet",again:"Lisävuoro",all:"Muut nostavat 2",
    wild:"Värinvaihto",classic:"Klassinen",single:"Yksi kierros",target:"Pistetavoite",deck:"Pakka",extras:"Omat jokerit",
    drawn:"Pelaa juuri nostamasi kortti tai ohita vuoro.",partner:"Pari",choose:"Valitse pelaaja",rule:"Aloituskortti",
    guide:[
      "Aloita 7 kortilla. Pelaa yksi kortti, jossa on sama väri, numero tai kuvio, tai jokeri. Voit myös nostaa yhden kortin. Sen jälkeen voit pelata vain sen kortin tai ohittaa vuoron.",
      "Kun pelaat +2, seuraava nostaa 2 korttia ja jättää vuoronsa väliin. Toista +2-korttia ei saa lisätä. Kaksinpelissä ohitus ja suunnanvaihto antavat uuden vuoron.",
      "Jokerilla valitset värin. Pelaa +4 vain, jos sinulla ei ole vaadittua väriä. Jos jäät kiinni bluffista, nostat 4. Jos +4 oli sallittu, haastaja nostaa 6 ja menettää vuoronsa.",
      "Paina UNO! ennen kuin sinulle jää yksi kortti. Voit korjata unohduksen ennen seuraavan pelaajan siirtoa. Jos joku ehtii ensin, nostat 2 korttia.",
      "Myös viimeinen +2 tai +4 nostetaan ennen pisteiden laskua. Laske vain vastustajien kortit. Numerot ovat arvonsa verran, toiminnot 20, tavalliset jokerit 50 ja valinnaiset 40. Älä laske parisi kortteja.",
      "Lisää käsien vaihto tai sekoitus ja enintään 3 omaa jokeria. Valitse kullekin lisävuoro tai 2 kortin nosto muille. Viimeisenä vaihto tai sekoitus päättää kierroksen heti ilman korttien siirtelyä."
    ]
  },
  cs:{
    color:"Vyber barvu",challenge:"Zpochybnit +4",accept:"Vzít 4",
    guilty:"Kartu +4 nebylo možné zahrát. Kdo ji vyložil, bere 4 karty. Jsi na tahu.",
    fair:"Karta +4 platí. Vezmi si 6 karet a vynech tah.",
    warn:"Máš kartu požadované barvy. Když někdo zpochybní tvou +4, bereš 4 karty.",catch:"Nezaznělo UNO!",
    call:"Stiskni UNO! před zahráním předposlední karty.",ready:"UNO! připraveno",skip:"Vynechání tahu",
    reverse:"Změna směru",swap:"Výměna karet",mix:"Promíchání karet",again:"Tah navíc",all:"Ostatní berou po 2",
    wild:"Změna barvy",classic:"Klasika",single:"Jedno kolo",target:"Cíl",deck:"Balíček",extras:"Vlastní žolíky",
    drawn:"Zahraj právě líznutou kartu nebo vynech tah.",partner:"Spoluhráč",choose:"Vyber hráče",rule:"První karta",
    guide:[
      "Začínáš se 7 kartami. Zahraj jednu kartu stejné barvy, čísla nebo symbolu, případně žolíka. Místo toho si můžeš líznout jednu kartu. Pak zahraj jen ji nebo vynech tah.",
      "Po +2 si další hráč vezme 2 karty a vynechá tah. Další +2 nelze přidat. Ve dvou hraješ po vynechání nebo změně směru znovu.",
      "Žolík umožní vybrat barvu. +4 můžeš zahrát jen bez požadované barvy. Pokud tě někdo přistihne při blufování, bereš 4 karty. Kdo zpochybní platnou +4, bere 6 a vynechá tah.",
      "Stiskni UNO! dřív, než ti zbude jedna karta. Napravit to můžeš až do tahu dalšího hráče. Pokud tě někdo předběhne, bereš 2 karty.",
      "I poslední +2 nebo +4 platí. Pak sečti karty soupeřů. Čísla mají svou hodnotu, akce 20, běžné žolíky 50 a volitelné 40. Karty spoluhráče nepočítej.",
      "Přidej výměnu nebo promíchání karet a až 3 vlastní žolíky. U každého zvol tah navíc nebo 2 karty pro každého soupeře i spoluhráče. Poslední výměna či promíchání ukončí kolo bez přesunu karet."
    ]
  },
  pl:{
    color:"Wybierz kolor",challenge:"Zakwestionuj +4",accept:"Dobierz 4",
    guilty:"Karta +4 była niedozwolona. Osoba, która ją zagrała, dobiera 4 karty. Twój ruch.",
    fair:"Karta +4 była dozwolona. Dobierz 6 kart i strać kolejkę.",
    warn:"Masz kartę w bieżącym kolorze. Jeśli ktoś zakwestionuje twoje +4, dobierzesz 4 karty.",catch:"Nie było UNO!",
    call:"Naciśnij UNO! przed zagraniem przedostatniej karty.",ready:"UNO! w gotowości",skip:"Utrata kolejki",
    reverse:"Zmiana kierunku",swap:"Zamiana kart",mix:"Tasowanie kart",again:"Dodatkowy ruch",
    all:"Pozostali dobierają po 2",wild:"Zmiana koloru",classic:"Klasyczny",single:"Jedno rozdanie",target:"Cel punktowy",
    deck:"Talia",extras:"Własne jokery",drawn:"Zagraj właśnie dobraną kartę albo spasuj.",partner:"Partner",
    choose:"Wybierz gracza",rule:"Pierwsza karta",
    guide:[
      "Zaczynasz z 7 kartami. Zagraj jedną kartę o tym samym kolorze, numerze lub symbolu albo jokera. Możesz też dobrać jedną kartę. Potem zagraj tylko ją albo spasuj.",
      "Po +2 kolejna osoba dobiera 2 karty i traci kolejkę. Nie można dołożyć kolejnej +2. W grze we dwoje po zmianie kierunku lub pominięciu grasz ponownie.",
      "Joker pozwala wybrać kolor. Zagraj +4 tylko wtedy, gdy nie masz danego koloru. Jeśli ktoś wykryje twój blef, dobierasz 4. Kto zakwestionuje dozwoloną +4, dobiera 6 i traci kolejkę.",
      "Naciśnij UNO!, zanim zostanie ci jedna karta. Możesz to jeszcze zrobić przed ruchem kolejnej osoby. Jeśli ktoś cię uprzedzi, dobierasz 2 karty.",
      "Ostatnie +2 lub +4 obowiązuje przed liczeniem punktów. Liczą się tylko karty rywali. Cyfry mają swoją wartość, akcje 20, zwykłe jokery 50, opcjonalne 40. Pomiń karty partnera.",
      "Dodaj zamianę lub tasowanie kart i do 3 własnych jokerów. Dla każdego wybierz dodatkowy ruch lub dobieranie po 2 karty przez pozostałych. Ostatnia zamiana lub tasowanie kończy rozdanie bez przenoszenia kart."
    ]
  },
  ro:{
    color:"Alege culoarea",challenge:"Contestă +4",accept:"Trage 4",
    guilty:"Cartea +4 nu era permisă. Cine a jucat-o trage 4 cărți. E rândul tău.",
    fair:"Cartea +4 era permisă. Tragi 6 cărți și pierzi rândul.",
    warn:"Ai o carte de culoarea cerută. Dacă cineva contestă +4, tragi 4 cărți.",catch:"Nu a spus UNO!",
    call:"Apasă UNO! înainte de a juca penultima carte.",ready:"UNO! pregătit",skip:"Rând sărit",reverse:"Schimbă sensul",
    swap:"Schimbă mâinile",mix:"Amestecă mâinile",again:"Rând în plus",all:"Ceilalți trag câte 2",wild:"Schimbă culoarea",
    classic:"Clasic",single:"O singură mână",target:"Țintă",deck:"Pachet",extras:"Jokeri personalizați",
    drawn:"Joacă doar cartea tocmai trasă sau spune pas.",partner:"Partener",choose:"Alege un jucător",rule:"Prima carte",
    guide:[
      "Începi cu 7 cărți. Joacă o carte cu aceeași culoare, cifră sau simbol ori un joker. Poți și să tragi o carte. Apoi poți juca doar acea carte sau poți spune pas.",
      "După +2, următorul jucător trage 2 cărți și pierde rândul. Nu se poate adăuga alt +2. În doi, după Salt sau Schimbă sensul, joci din nou.",
      "Un joker îți permite să alegi culoarea. Joacă +4 doar dacă nu ai culoarea cerută. Dacă ești prins la cacealma, tragi 4. Cine contestă un +4 valid trage 6 și pierde rândul.",
      "Apasă UNO! înainte să rămâi cu o carte. Mai poți apăsa până când următorul jucător acționează. Dacă altcineva observă primul, tragi 2 cărți.",
      "Aplică ultimul +2 sau +4 înainte de punctaj. Numără doar cărțile adversarilor. Numerele au valoarea înscrisă, acțiunile 20, jokerii clasici 50, cei opționali 40. Nu număra cărțile partenerului.",
      "Adaugă Schimbă sau Amestecă și până la 3 jokeri personalizați. Alege pentru fiecare un rând în plus sau câte 2 cărți pentru ceilalți. Dacă termini cu Schimbă sau Amestecă, cărțile rămân pe loc."
    ]
  },
  uk:{
    color:"Вибери колір",challenge:"Оскаржити +4",accept:"Взяти 4",
    guilty:"Карту +4 зіграно з порушенням. Хто її виклав, бере 4 карти. Твій хід.",
    fair:"Карту +4 зіграно за правилами. Візьми 6 карт і пропусти хід.",
    warn:"У тебе є карта потрібного кольору. Якщо хтось оскаржить +4, ти візьмеш 4 карти.",catch:"Не було UNO!",
    call:"Натисни UNO! перед тим, як зіграти передостанню карту.",ready:"UNO! напоготові",skip:"Пропуск ходу",
    reverse:"Зміна напрямку",swap:"Обмін картами",mix:"Перемішати карти",again:"Додатковий хід",all:"Решта бере по 2",
    wild:"Зміна кольору",classic:"Класика",single:"Одна роздача",target:"Мета",deck:"Колода",extras:"Власні джокери",
    drawn:"Зіграй щойно взяту карту або пропусти хід.",partner:"Напарник",choose:"Вибери гравця",rule:"Перша карта",
    guide:[
      "На початку в тебе 7 карт. Зіграй одну карту того ж кольору, числа чи символу або джокера. Натомість можна взяти одну карту. Тоді зіграй лише її або пропусти хід.",
      "Після +2 наступний гравець бере 2 карти й пропускає хід. Додавати ще одну +2 не можна. Удвох після пропуску ходу або зміни напрямку ти граєш знову.",
      "Джокер дозволяє вибрати колір. Грай +4 лише без потрібного кольору. Якщо твій блеф викрили, бери 4 карти. Хто оскаржив законну +4, бере 6 і пропускає хід.",
      "Натисни UNO!, перш ніж у тебе залишиться одна карта. Можна виправитися до наступного ходу. Якщо хтось помітить раніше, візьми 2 карти.",
      "Спочатку застосуй останню +2 або +4. Рахуй лише карти суперників. Числа дають свій номінал, дії 20, звичайні джокери 50, додаткові 40. Карти напарника не враховуй.",
      "Додай обмін або перемішування та до 3 власних джокерів. Для кожного вибери додатковий хід або по 2 карти решті. Остання карта обміну чи перемішування завершує роздачу без переміщення карт."
    ]
  },
  ru:{
    color:"Выбери цвет",challenge:"Оспорить +4",accept:"Взять 4",
    guilty:"Карта +4 сыграна с нарушением. Тот, кто её выложил, берёт 4 карты. Твой ход.",
    fair:"Карта +4 сыграна по правилам. Возьми 6 карт и пропусти ход.",
    warn:"У тебя есть карта нужного цвета. Если кто-то оспорит +4, ты возьмёшь 4 карты.",catch:"Не было UNO!",
    call:"Нажми UNO! перед тем, как сыграть предпоследнюю карту.",ready:"UNO! наготове",skip:"Пропуск хода",
    reverse:"Смена направления",swap:"Обмен картами",mix:"Перемешать карты",again:"Ещё один ход",
    all:"Остальные берут по 2",wild:"Смена цвета",classic:"Классика",single:"Одна раздача",target:"Цель",deck:"Колода",
    extras:"Свои джокеры",drawn:"Сыграй только что взятую карту или пропусти ход.",partner:"Напарник",
    choose:"Выбери игрока",rule:"Первая карта",
    guide:[
      "В начале у тебя 7 карт. Сыграй одну карту того же цвета, числа или символа либо джокера. Можно взять одну карту. Тогда сыграй только её или пропусти ход.",
      "После +2 следующий игрок берёт 2 карты и пропускает ход. Добавлять ещё одну +2 нельзя. Вдвоём после пропуска хода или смены направления ты ходишь снова.",
      "Джокер позволяет выбрать цвет. Играй +4, только если нужного цвета нет. Если твой блеф раскрыли, бери 4 карты. Тот, кто зря оспорил +4, берёт 6 и пропускает ход.",
      "Нажми UNO!, пока у тебя не осталась одна карта. Можно исправиться до следующего хода. Если кто-то заметит раньше, возьми 2 карты.",
      "Сначала примени последнюю +2 или +4. Считай только карты соперников. Цифры дают свой номинал, действия 20, обычные джокеры 50, дополнительные 40. Карты напарника не учитывай.",
      "Добавь обмен или перемешивание и до 3 своих джокеров. Для каждого выбери дополнительный ход или по 2 карты всем остальным. Последняя карта обмена или перемешивания завершает раздачу без перемещения карт."
    ]
  },
  zh:{
    color:"选择颜色",challenge:"质疑 +4",accept:"摸 4 张",guilty:"+4 违规。出牌者摸 4 张，轮到你了。",fair:"+4 合规。你摸 6 张并跳过本轮。",
    warn:"你有当前颜色的牌。打出 +4 被质疑时，你要摸 4 张。",catch:"没喊 UNO！",call:"出倒数第二张牌前点按 UNO!。",ready:"已准备喊 UNO!",skip:"跳过回合",
    reverse:"反转方向",swap:"交换手牌",mix:"混洗手牌",again:"再出一次",all:"其他人各摸 2 张",wild:"换色",classic:"经典",single:"单局",target:"目标分数",
    deck:"牌组",extras:"自定义万能牌",drawn:"只能打出刚摸的牌，或过牌。",partner:"队友",choose:"选择一名玩家",rule:"起始牌",
    guide:[
      "每人起手 7 张。打出一张颜色、数字或符号相同的牌，或一张万能牌。也可以摸一张，然后只能出刚摸到的牌或过牌。",
      "打出 +2 后，下家摸 2 张并跳过回合，不能叠加 +2。两人对局时，打出跳过或反转后你再出一次。",
      "万能牌可指定颜色。手中没有当前颜色时才能打 +4。如果被质疑且违规，你摸 4 张。若合规，质疑者摸 6 张并跳过回合。",
      "在只剩一张牌之前点按 UNO!。下家行动前仍可补喊。如果别人先发现，你要摸 2 张。",
      "先结算最后的 +2 或 +4，再统计对手手牌。数字牌按牌面计分，功能牌 20 分，普通万能牌 50 分，可选万能牌 40 分。组队时不计队友手牌。",
      "可加入交换手牌或混洗手牌，以及最多 3 张自定义万能牌。每张可选再出一次或让其他人各摸 2 张。最后一张若是交换或混洗，直接结束本局，手牌保持不变。"
    ]
  },
  ja:{
    color:"色を選ぶ",challenge:"+4 にチャレンジ",accept:"4 枚引く",guilty:"+4 は反則でした。出した人が 4 枚引きます。あなたの番です。",
    fair:"+4 は正当でした。6 枚引いて、1 回休みです。",warn:"今の色のカードがあります。+4 にチャレンジされると 4 枚引きます。",catch:"UNO の言い忘れ！",
    call:"残り 2 枚のとき、カードを出す前に UNO! をタップ。",ready:"UNO! 予約済み",skip:"スキップ",reverse:"リバース",swap:"手札を交換",mix:"手札をシャッフル",
    again:"もう一度プレイ",all:"ほかの全員が 2 枚引く",wild:"色を変更",classic:"クラシック",single:"1 ラウンド",target:"目標点",deck:"デッキ",
    extras:"カスタムワイルド",drawn:"今引いたカードだけを出すか、パスしてください。",partner:"パートナー",choose:"プレイヤーを選ぶ",rule:"最初のカード",
    guide:[
      "手札は 7 枚から。色、数字、記号のどれかが同じカードか、ワイルドを 1 枚出します。代わりに 1 枚引いてもかまいません。その後は引いたカードだけを出すか、パスします。",
      "+2 を出すと次の人は 2 枚引いて 1 回休み。+2 は重ねられません。2 人ならスキップもリバースも、もう一度自分の番です。",
      "ワイルドは色を選べます。+4 は今の色が手札にないときだけ使えます。チャレンジされて反則なら自分が 4 枚引き、正当なら相手が 6 枚引いて 1 回休みです。",
      "残り 1 枚になる前に UNO! をタップ。忘れても次の人が動く前なら間に合います。先に指摘されると 2 枚引きます。",
      "最後の +2 や +4 で引いてから相手の手札を集計します。数字はそのまま、記号は 20 点、通常のワイルドは 50 点、追加のワイルドは 40 点。味方の手札は除きます。",
      "手札交換かシャッフルと、カスタムワイルドを 3 枚まで追加できます。各カードで連続プレイか、ほかの全員が 2 枚引く効果を選びます。最後の交換やシャッフルは手札を動かさずに終了します。"
    ]
  },
  ko:{
    color:"색상 선택",challenge:"+4에 도전",accept:"4장 뽑기",guilty:"잘못 낸 +4입니다. 낸 사람이 4장을 뽑습니다. 이제 내 차례입니다.",
    fair:"정당한 +4입니다. 6장을 뽑고 이번 차례를 쉽니다.",warn:"현재 색상과 같은 카드가 있습니다. 상대가 +4에 도전하면 내가 4장을 뽑습니다.",catch:"UNO를 안 외쳤어요!",
    call:"끝에서 두 번째 카드를 내기 전에 UNO!를 누르세요.",ready:"UNO! 예약됨",skip:"차례 건너뛰기",reverse:"방향 전환",swap:"손패 교환",mix:"손패 섞기",
    again:"한 번 더",all:"다른 사람은 모두 2장씩 뽑기",wild:"색상 변경",classic:"클래식",single:"한 판",target:"목표 점수",deck:"카드 덱",
    extras:"맞춤 와일드",drawn:"방금 뽑은 카드만 내거나 차례를 넘기세요.",partner:"팀원",choose:"플레이어 선택",rule:"시작 카드",
    guide:[
      "7장으로 시작합니다. 색상, 숫자, 기호 중 하나가 같은 카드나 와일드를 1장 내세요. 대신 1장을 뽑아도 됩니다. 그 뒤에는 방금 뽑은 카드만 내거나 차례를 넘기세요.",
      "+2가 나오면 다음 사람은 2장을 뽑고 쉽니다. +2를 겹쳐 낼 수 없습니다. 둘이 할 때는 건너뛰기나 방향 전환을 내면 한 번 더 합니다.",
      "와일드로 색상을 고릅니다. 현재 색상의 카드가 없을 때만 +4를 낼 수 있습니다. 도전으로 거짓이 드러나면 낸 사람이 4장을 뽑습니다. 정당했다면 도전자가 6장을 뽑고 쉽니다.",
      "1장이 남기 전에 UNO!를 누르세요. 잊어도 다음 사람이 행동하기 전까지는 기회가 있습니다. 다른 사람이 먼저 알아채면 2장을 뽑습니다.",
      "마지막 +2나 +4까지 처리하고 상대의 손패를 계산합니다. 숫자는 액면 그대로, 행동 카드는 20점, 기본 와일드는 50점, 추가 와일드는 40점입니다. 팀원의 카드는 빼세요.",
      "손패 교환 또는 섞기와 맞춤 와일드 최대 3장을 추가합니다. 각각 한 번 더 하거나 다른 모두가 2장씩 뽑도록 설정하세요. 마지막에 교환이나 섞기를 내면 손패 이동 없이 끝납니다."
    ]
  },
  ar:{
    color:"اختر اللون",challenge:"اعترض على ‎+4‎",accept:"اسحب 4",
    guilty:"لعب ‎+4‎ مخالف للقواعد. من لعبها يسحب 4 أوراق. حان دورك.",fair:"لعب ‎+4‎ صحيح. اسحب 6 أوراق وتخطَّ دورك.",
    warn:"لديك ورقة من اللون المطلوب. إذا اعترض أحد على ‎+4‎ فستسحب 4 أوراق.",catch:"لم يقل UNO!",
    call:"اضغط على UNO! قبل لعب ورقتك قبل الأخيرة.",ready:"تم تفعيل UNO!",skip:"تخطّي الدور",reverse:"عكس الاتجاه",
    swap:"تبادل الأيدي",mix:"خلط الأيدي",again:"دور إضافي",all:"يسحب كل لاعب آخر ورقتين",wild:"تغيير اللون",
    classic:"كلاسيكي",single:"جولة واحدة",target:"الهدف",deck:"الرزمة",extras:"أوراق جوكر مخصصة",
    drawn:"العب الورقة التي سحبتها للتو أو مرّر الدور.",partner:"الشريك",choose:"اختر لاعبًا",rule:"ورقة البداية",
    guide:[
      "تبدأ بسبع أوراق. العب ورقة تطابق اللون أو الرقم أو الرمز، أو العب جوكر. يمكنك بدلًا من ذلك سحب ورقة واحدة، ثم لعبها وحدها أو تمرير الدور.",
      "بعد ‎+2‎ يسحب اللاعب التالي ورقتين ويفقد دوره. لا يمكنه إضافة ‎+2‎ أخرى. في اللعب الثنائي يعود إليك الدور بعد التخطي أو عكس الاتجاه.",
      "اختر اللون بالجوكر. لا تلعب ‎+4‎ إلا إذا لم يكن لديك اللون المطلوب. إذا كشف الاعتراض خدعتك تسحب 4 أوراق. وإذا كانت الورقة صحيحة يسحب المعترض 6 أوراق ويفقد دوره.",
      "اضغط على UNO! قبل أن تبقى معك ورقة واحدة. يمكنك تدارك الأمر حتى يبدأ اللاعب التالي باللعب. إذا سبقك أحد إلى التنبيه تسحب ورقتين.",
      "نفّذ أثر آخر ‎+2‎ أو ‎+4‎ قبل حساب أوراق الخصوم. الأرقام بقيمتها، وأوراق الحركة 20 نقطة، والجوكر العادي 50 والاختياري 40. لا تحسب أوراق شريكك.",
      "أضف تبادل الأيدي أو خلطها وما يصل إلى 3 أوراق جوكر مخصصة. اختر لكل منها دورًا إضافيًا أو سحب كل لاعب آخر ورقتين. تنتهي الجولة دون نقل الأوراق إذا كانت آخر ورقة تبادلًا أو خلطًا."
    ]
  },
  hi:{
    color:"रंग चुनें",challenge:"+4 को चुनौती दें",accept:"4 पत्ते उठाएँ",
    guilty:"+4 गलत खेला गया था। जिसने इसे खेला वह 4 पत्ते उठाएगा। अब आपकी बारी है।",
    fair:"+4 सही खेला गया था। 6 पत्ते उठाएँ और अपनी बारी छोड़ें।",
    warn:"आपके पास मौजूदा रंग का पत्ता है। +4 को चुनौती मिली तो आपको 4 पत्ते उठाने होंगे।",catch:"UNO नहीं कहा!",
    call:"आखिरी से पहले वाला पत्ता खेलने से पहले UNO! दबाएँ।",ready:"UNO! तैयार है",skip:"बारी छूटी",reverse:"दिशा बदलें",
    swap:"हाथ के पत्ते बदलें",mix:"सबके पत्ते मिलाएँ",again:"एक और बारी",all:"बाकी सभी 2 पत्ते उठाएँ",wild:"रंग बदलें",
    classic:"क्लासिक",single:"एक बाज़ी",target:"लक्ष्य",deck:"गड्डी",extras:"अपने मन के जोकर",
    drawn:"अभी उठाया गया पत्ता खेलें या बारी छोड़ें।",partner:"साथी",choose:"एक खिलाड़ी चुनें",rule:"पहला पत्ता",
    guide:[
      "शुरुआत में 7 पत्ते मिलते हैं। रंग, अंक या निशान मिलाकर एक पत्ता खेलें या जोकर चलें। चाहें तो एक पत्ता उठाएँ। इसके बाद सिर्फ़ वही पत्ता खेलें या बारी छोड़ें।",
      "+2 के बाद अगला खिलाड़ी 2 पत्ते उठाता है और उसकी बारी छूटती है। उस पर एक और +2 नहीं रख सकते। दो खिलाड़ियों में बारी छोड़ने या दिशा बदलने का पत्ता खेलने पर फिर आपकी बारी आती है।",
      "जोकर से रंग चुनें। +4 तभी खेलें जब आपके पास मौजूदा रंग न हो। चुनौती पर आपकी चाल गलत निकली तो 4 पत्ते उठाएँ। चाल सही थी तो चुनौती देने वाला 6 पत्ते उठाएगा और उसकी बारी छूटेगी।",
      "एक पत्ता बचने से पहले UNO! दबाएँ। भूल गए हों तो अगले खिलाड़ी की चाल से पहले कह सकते हैं। किसी ने पहले पकड़ लिया तो 2 पत्ते उठाएँ।",
      "आखिरी +2 या +4 का असर पूरा होने के बाद सिर्फ़ विरोधियों के पत्ते गिनें। अंक वाले पत्तों का अपना मान है, चाल वाले पत्तों के 20, सामान्य जोकर के 50 और वैकल्पिक जोकर के 40 अंक हैं। साथी के पत्ते न गिनें।",
      "पत्ते बदलने या मिलाने वाला जोकर और 3 तक अपने जोकर जोड़ें। हर एक के लिए एक और बारी या बाकी सभी के 2 पत्ते उठाने का नियम चुनें। आखिरी पत्ता बदलने या मिलाने वाला हो तो पत्ते वहीं रहते हैं और बाज़ी खत्म होती है।"
    ]
  },
};

export function unoText(lang,key){
  const messages=copy[String(lang).split('-')[0]];
  return messages?.[key]??copy.en[key]??key;
}
