import {italianAction,scopaCaptures,scopaScores} from './italian-cards.mjs';

// Explanations for Lunaria’s club rules. Keep the extra snooker steps in
// every app language. Colour names and game controls use the live UI labels.
const steps = {
  "it": [
    "Vince chi fa più punti. All’inizio piazza la bianca nella D e colpisci prima una delle 15 rosse. Ogni rossa imbucata vale 1 punto e resta in buca.",
    "Dopo una rossa, tocca il colore che vuoi giocare prima di tirare. Se lo imbuchi, torna sul tavolo e riparti da una rossa. Se non imbuchi nulla, il turno passa.",
    "Dopo l’ultima rossa puoi ancora scegliere una bilia colorata. Poi imbuca i colori nell’ordine indicato, dalla gialla alla nera. Da ora, se li imbuchi regolarmente, restano in buca.",
    "Se manchi il bersaglio, tocchi prima la bilia sbagliata, imbuchi la bianca o una bilia non valida, regali da 4 a 7 punti. Per esempio, se devi colpire una rossa e tocchi prima la nera, l’altro giocatore ne prende 7.",
    "In caso di parità si rimette in gioco la nera. Un sorteggio decide chi parte dalla D. Vince chi imbuca la nera o chi subisce il primo fallo. Non sono previste free ball né ripetizioni del tiro ordinate dall’arbitro."
  ],
  "en": [
    "The higher score wins. Start with the cue ball in the D and hit one of the 15 reds first. Each red you pot scores 1 and stays down.",
    "After potting a red, tap a color before taking your next shot. If you pot that ball, it goes back on its spot. Play another red. If you don’t pot a ball, your turn ends.",
    "After the final red, you can still play a color of your choice. Then pot the colors in order, from yellow to black. They now stay down after legal shots.",
    "Your opponent gets 4 to 7 points if you miss the target, hit the wrong ball first, or pot the cue ball or a wrong ball. If you hit the black first when you should play a red, your opponent gets 7.",
    "If the score is tied, the black goes back on its spot. A random draw decides who starts from the D. The first pot or foul decides the game. There are no free balls or referee-ordered replays."
  ],
  "de": [
    "Wer mehr Punkte hat, gewinnt. Spiele die Weiße aus dem D zuerst auf eine der 15 Roten. Jede versenkte Rote zählt 1 und bleibt in der Tasche.",
    "Tippe nach einer versenkten Roten vor dem nächsten Stoß auf eine Farbe. Versenkst du die Farbige, wird sie wieder aufgesetzt. Dann spielst du erneut auf Rot. Versenkst du keine Kugel, endet dein Zug.",
    "Nach der letzten Roten darfst du noch eine Farbe spielen. Versenke dann die Farben in dieser Reihenfolge von Gelb bis Schwarz. Sie bleiben jetzt in den Taschen.",
    "Verfehlst du das Ziel, triffst zuerst die falsche Kugel oder versenkst die Weiße oder eine falsche Kugel, erhält dein Gegenüber 4 bis 7 Punkte. Schwarz zuerst statt Rot kostet 7.",
    "Bei Gleichstand wird Schwarz wieder aufgesetzt. Das Los bestimmt, wer aus dem D beginnt. Wer Schwarz versenkt, gewinnt. Wer ein Foul begeht, verliert. Es gibt keine Free Balls oder vom Schiedsrichter angeordneten Wiederholungen."
  ],
  "fr": [
    "Le meilleur score gagne. Place la blanche dans le D et touche d’abord une des 15 rouges. Chaque rouge empochée vaut 1 point et reste dans la poche.",
    "Après une rouge, touche une couleur à l’écran pour l’annoncer. Si tu l’empoches, elle revient sur la table. Rejoue alors une rouge. Sans empocher, tu passes la main.",
    "Après la dernière rouge, joue encore une couleur. Puis empoche les couleurs dans cet ordre, de la jaune à la noire. Elles restent alors dans les poches.",
    "Rater la cible, toucher d’abord la mauvaise bille ou empocher la blanche ou une mauvaise bille donne 4 à 7 points à l’adversaire. La noire en premier au lieu de la rouge lui donne 7 points.",
    "En cas d’égalité, on remet la noire en jeu. Un tirage au sort désigne qui commence dans le D. La première personne à empocher la noire gagne, la première à faire faute perd. Pas de bille libre ni de coup rejoué sur décision arbitrale."
  ],
  "es": [
    "Gana quien sume más puntos. Coloca la blanca en la D y toca primero una de las 15 rojas. Cada roja que metas vale 1 punto y se queda en la tronera.",
    "Tras meter una roja, toca un color para anunciarlo antes de tirar. Si lo metes, vuelve a su sitio. Juega otra roja. Si no metes nada, acaba tu turno.",
    "Después de la última roja aún juegas un color. Luego mete los colores en este orden, del amarillo al negro. Ya no vuelven si el tiro es legal.",
    "Si fallas el contacto, tocas primero otra bola o metes la blanca o una bola incorrecta, tu rival recibe de 4 a 7 puntos. Tocar primero la negra en vez de una roja le da 7.",
    "En caso de empate, la negra vuelve a la mesa. Se sortea quién empieza desde la D. Quien meta la negra gana y quien cometa una falta pierde. No hay bola libre ni repeticiones por decisión arbitral."
  ],
  "pt": [
    "Ganha quem fizer mais pontos. Coloca a branca no D e acerta primeiro numa das 15 vermelhas. Cada vermelha encaçapada vale 1 ponto e fica fora da mesa.",
    "Após uma vermelha, toca numa cor antes de jogar. Se a encaçapares, ela volta à mesa. Joga outra vermelha. Se nenhuma bola entrar, perdes a vez.",
    "Depois de meteres a última vermelha, ainda podes escolher uma bola de cor. A seguir, mete as bolas pela ordem indicada, da amarela à preta. Se a jogada for válida, ficam fora da mesa.",
    "Se falhares o alvo, tocares primeiro na bola errada ou meteres a branca ou uma bola errada, o adversário ganha de 4 a 7 pontos. Acertar primeiro na preta em vez da vermelha dá 7.",
    "No empate, repõe-se a preta. Um sorteio decide quem começa no D. A primeira bola encaçapada ou falta decide o jogo. Sem bola livre nem repetições por decisão do árbitro."
  ],
  "sv": [
    "Flest poäng vinner. Placera den vita i D och träffa först en av de 15 röda. Varje sänkt röd ger 1 poäng och ligger kvar i fickan.",
    "När du har sänkt en röd boll trycker du på en färg innan du stöter. Sänker du den färgade bollen läggs den tillbaka på sin plats. Spela sedan på en röd boll igen. Om du inte sänker någon boll går turen vidare.",
    "Efter sista röda får du spela en färg till. Sänk sedan färgerna i den här ordningen från gul till svart. Nu stannar de i fickorna vid godkända stötar.",
    "Om du missar, träffar fel boll först eller sänker den vita eller fel boll får motståndaren 4 till 7 poäng. Svart först i stället för röd ger 7.",
    "Vid lika poäng läggs den svarta bollen tillbaka. Lotten avgör vem som börjar från D. Den som sänker den svarta bollen vinner. Den som gör en foul förlorar. Ingen fri boll och inget omspel på domarens begäran."
  ],
  "fi": [
    "Eniten pisteitä saanut voittaa. Aseta valkoinen D-alueelle ja osu ensin yhteen 15 punaisesta. Jokainen pussitettu punainen antaa 1 pisteen ja jää pussiin.",
    "Valitse punaisen jälkeen väri napauttamalla ennen lyöntiä. Pussitettu väri palautetaan. Pelaa taas punaista. Jos et pussita mitään, vuoro vaihtuu.",
    "Viimeisen punaisen jälkeen saat pelata vielä yhden värin. Pussita sitten värit tässä järjestyksessä keltaisesta mustaan. Nyt ne jäävät pussiin hyväksytyllä lyönnillä.",
    "Jos et osu kohdepalloon, osut ensin väärään palloon tai pussitat valkoisen tai väärän pallon, vastustaja saa 4–7 pistettä. Jos osut ensin mustaan punaisen sijaan, vastustaja saa 7 pistettä.",
    "Tasatilanteessa musta pallo palautetaan. Arpa ratkaisee, kumpi aloittaa D-alueelta. Ensimmäinen pussitus tai virhe ratkaisee pelin. Vapaata palloa tai tuomarin määräämiä uusintoja ei ole."
  ],
  "cs": [
    "Vyhrává ten, kdo získá víc bodů. Polož bílou kouli do pole D a nejdřív tref jednu z 15 červených. Za každou potopenou červenou získáš 1 bod. Červené se na stůl nevracejí.",
    "Po potopení červené před dalším úderem klepni na vybranou barvu. Když barevnou kouli potopíš, vrátí se na svou značku. Pak hraj znovu na červenou. Pokud nic nepotopíš, je na tahu soupeř.",
    "Po poslední červené hraješ ještě jednu barvu. Pak potápěj barvy v tomto pořadí od žluté po černou. Při správném úderu už zůstanou v kapsách.",
    "Když netrefíš žádnou kouli, trefíš nejprve nesprávnou kouli nebo potopíš bílou či nesprávnou kouli, soupeř získá 4 až 7 bodů. Pokud místo červené zasáhneš nejdřív černou, dostane 7 bodů.",
    "Při remíze se černá vrátí na stůl. Los určí, kdo začne z pole D. Rozhodne první potopení černé nebo první faul. Tady se nehraje s volnou koulí ani s opakováním úderů na pokyn rozhodčího."
  ],
  "pl": [
    "Wygrywa wyższy wynik. Ustaw białą w polu D i najpierw traf jedną z 15 czerwonych. Każda wbita czerwona daje 1 punkt i zostaje w łuzie.",
    "Po wbiciu czerwonej dotknij wybranego koloru przed kolejnym uderzeniem. Po wbiciu kolorowa bila wraca na swoje miejsce. Teraz znów graj na czerwoną. Jeśli nic nie wbijesz, ruch przechodzi na rywala.",
    "Po ostatniej czerwonej grasz jeszcze jeden kolor. Następnie wbijaj kolory w tej kolejności od żółtej do czarnej. Teraz po prawidłowym wbiciu zostają w łuzach.",
    "Jeśli nie trafisz żadnej bili, najpierw trafisz niewłaściwą lub wbijesz białą albo niewłaściwą bilę, rywal otrzyma od 4 do 7 punktów. Gdy najpierw trafisz czarną zamiast czerwonej, otrzyma 7 punktów.",
    "Przy remisie czarna wraca na stół. Losowanie decyduje, kto zacznie z pola D. Pierwsze wbicie lub faul rozstrzyga. Bez wolnej bili i powtórek na wniosek sędziego."
  ],
  "ro": [
    "Câștigă scorul mai mare. Pune bila albă în D și lovește întâi una dintre cele 15 roșii. Fiecare roșie introdusă valorează 1 punct și rămâne în buzunar.",
    "După ce introduci o bilă roșie, atinge culoarea dorită înainte de următoarea lovitură. Bila colorată introdusă revine pe poziția ei. Apoi joacă din nou o roșie. Dacă nu introduci nicio bilă, urmează adversarul.",
    "După ultima roșie mai joci o bilă colorată. Apoi introdu bilele colorate în ordinea indicată, de la galbenă la neagră. De acum înainte, bilele introduse regulamentar rămân în buzunare.",
    "Dacă nu atingi nicio bilă, lovești întâi o bilă greșită sau introduci bila albă ori una greșită, adversarul primește între 4 și 7 puncte. Dacă lovești întâi neagra în locul unei roșii, primește 7 puncte.",
    "La egalitate neagra revine. Se trage la sorți cine joacă din D. Prima bilă introdusă sau primul fault decide. Fără bilă liberă sau repetări cerute de arbitru."
  ],
  "uk": [
    "Виграє той, хто набере більше очок. Постав білу в сектор D і спочатку влуч в одну з 15 червоних. Кожна забита червона дає 1 очко й залишається в лузі.",
    "Забивши червону кулю, перед наступним ударом торкнися потрібного кольору. Забиту кольорову кулю повертають на її позначку. Далі знову грай червону. Якщо нічого не заб’єш, хід переходить до суперника.",
    "Після останньої червоної зіграй ще одну кольорову кулю. Далі забивай кольорові кулі в зазначеному порядку від жовтої до чорної. Кулі, забиті за правилами, уже не повертаються на стіл.",
    "Якщо не влучиш у жодну кулю, спершу влучиш не в ту кулю або заб’єш білу чи іншу недозволену кулю, суперник отримає від 4 до 7 очок. Якщо спершу влучиш у чорну замість червоної, він отримає 7 очок.",
    "За рівного рахунку чорну повертають. Жереб визначає, хто почне із сектора D. Вирішує перша забита куля або фол. Без вільної кулі й повторів за вказівкою судді."
  ],
  "ru": [
    "Побеждает тот, кто наберёт больше очков. Поставь белый шар в сектор D и сначала попади по одному из 15 красных. Каждый забитый красный шар приносит 1 очко и остаётся в лузе.",
    "Забив красный шар, перед следующим ударом коснись нужного цвета. Забитый цветной шар возвращают на его отметку. Затем снова играй по красному. Если ничего не забьёшь, ход перейдёт к сопернику.",
    "После последнего красного шара сыграй ещё один цветной. Затем забивай цветные шары в указанном порядке от жёлтого до чёрного. Теперь шары, забитые по правилам, остаются в лузах.",
    "Если не задеть ни одного шара, сначала попасть не по тому шару или забить белый либо другой запрещённый шар, соперник получит от 4 до 7 очков. Если сначала задеть чёрный вместо красного, соперник получит 7 очков.",
    "При равном счёте чёрный шар возвращают на стол. Жребий определяет, кто начнёт из сектора D. Исход игры решит первый забитый шар или фол. Здесь нет свободного шара и повторных ударов по решению судьи."
  ],
  "zh": [
    "得分高者获胜。将母球放在 D 区，先击中 15 颗红球中的一颗。每进一颗红球得 1 分，红球不放回。",
    "打进红球后，先点选一颗彩球再出杆。彩球进袋后放回原位，接着再打红球。没有进球就换人。",
    "最后一颗红球进袋后仍可选一颗彩球。接着按下方顺序从黄球打到黑球，此时合法进袋的彩球不再放回。",
    "未击中目标球、先碰错球、母球进袋或打进错误的球，对手得 4 到 7 分。比如该打红球却先碰到黑球，对手得 7 分。",
    "平分时黑球重摆，抽签决定谁从 D 区开球。首次进球或犯规即分胜负。本模式没有自由球或裁判判定的重打。"
  ],
  "ja": [
    "得点の高い方が勝ちです。手球をDゾーン内に置き、まず15個の赤球のどれかに当てます。赤球を1個落とすごとに1点が入り、落とした赤球は台に戻しません。",
    "赤球を落としたら、次に狙う色をタップしてから撞きます。落としたカラーボールは元の位置に戻し、次はまた赤球を狙います。何も落とせなければ交代です。",
    "最後の赤球を落とした後も、カラーボールを1回狙えます。その後は黄から黒まで下の順番に落とします。ここからは正しく落とした球を台に戻しません。",
    "的球に当たらない、別の球に先に当たる、手球や別の球を落とすといったファウルで相手に4～7点が入ります。赤球を狙う番で黒に先に当たると、相手に7点が入ります。",
    "同点なら黒を台に戻し、抽選で先手を決めてDゾーンから再開します。最初のポットかファウルで決着します。フリーボールや審判の指示による撞き直しはありません。"
  ],
  "ko": [
    "점수가 높은 쪽이 이깁니다. 수구를 D 구역 안에 놓고 빨간 공 15개 중 하나를 먼저 맞히세요. 빨간 공은 하나당 1점이고 한 번 넣으면 다시 놓지 않습니다.",
    "빨간 공을 넣은 뒤에는 다음에 노릴 색을 탭하고 치세요. 색 공이 들어가면 원래 자리에 다시 놓고 빨간 공을 칩니다. 아무것도 넣지 못하면 차례가 넘어갑니다.",
    "마지막 빨간 공을 넣은 뒤에도 색 공을 한 번 고릅니다. 그다음 노란색부터 검은색까지 아래 순서대로 넣으세요. 이제 정상적으로 넣은 공은 돌아오지 않습니다.",
    "목표 공을 맞히지 못하거나 다른 공을 먼저 맞히거나 수구나 잘못된 공을 넣으면 상대가 4~7점을 얻습니다. 빨간 공을 쳐야 할 때 검은 공부터 맞히면 상대가 7점을 얻습니다.",
    "동점이면 검은 공을 다시 놓고 추첨으로 선공을 정해 D 구역에서 시작합니다. 첫 득점이나 파울로 승부가 납니다. 프리볼이나 심판의 지시에 따라 같은 배치에서 다시 치는 규칙은 적용하지 않습니다."
  ],
  "ar": [
    "يفوز صاحب النقاط الأكثر. ضع البيضاء داخل منطقة D واضرب أولًا إحدى الكرات الحمراء الـ15. كل حمراء تدخل الجيب تساوي نقطة ولا تعود.",
    "بعد إدخال كرة حمراء، المس اللون الذي تريد قبل التسديد. إذا أدخلت الكرة الملوّنة فإنها تعود إلى موضعها، ثم تلعب على كرة حمراء أخرى. إن لم تدخل أي كرة ينتقل الدور إلى خصمك.",
    "بعد آخر حمراء يمكنك اختيار لون مرة أخرى. بعدها أدخل الألوان بالترتيب التالي من الصفراء إلى السوداء. الآن لا تعود الكرات بعد الضربات الصحيحة.",
    "إذا أخطأت الهدف أو لمست كرة خاطئة أولًا أو أدخلت البيضاء أو كرة خاطئة يحصل خصمك على 4 إلى 7 نقاط. لمس السوداء أولًا بدل الحمراء يمنحه 7 نقاط.",
    "عند التعادل تُعاد الكرة السوداء وتحدد القرعة من يبدأ من منطقة D. أول كرة تدخل أو أول خطأ يحسم النتيجة. لا توجد كرة حرة ولا إعادة للضربة بقرار من الحكم."
  ],
  "hi": [
    "ज़्यादा अंक वाला जीतता है। सफ़ेद गेंद D में रखकर पहले 15 लाल गेंदों में से किसी एक को मारें। हर लाल गेंद को पॉकेट में डालने पर 1 अंक मिलता है और वह वापस नहीं आती।",
    "लाल गेंद डालने के बाद अगला शॉट लगाने से पहले एक रंग पर टैप करें। रंगीन गेंद पॉकेट में जाए तो उसे वापस उसकी जगह पर रखा जाता है। अब फिर से लाल गेंद खेलें। कोई भी गेंद अंदर न जाए तो बारी बदल जाती है।",
    "आखिरी लाल के बाद भी एक रंग चुनें। फिर पीली से काली तक नीचे दिए क्रम में गेंदें डालें। अब सही शॉट पर गेंदें वापस नहीं आतीं।",
    "निशाना चूकने, पहले ग़लत गेंद को छूने या सफ़ेद या ग़लत गेंद पॉकेट में डालने पर दूसरे खिलाड़ी को 4 से 7 अंक मिलते हैं। लाल की जगह पहले काली को मारने पर उसे 7 अंक मिलते हैं।",
    "बराबरी पर काली गेंद वापस रखी जाती है। ड्रॉ से तय होता है कि D से कौन खेलेगा। पहली बार गेंद पॉकेट में जाते ही या फ़ाउल होते ही फ़ैसला हो जाता है। यहाँ फ़्री बॉल का नियम नहीं है और रेफ़री शॉट दोबारा नहीं करवाता।"
  ]
};

export const snookerSteps = language => steps[language] || steps.en;

// Tiny isolated hands for the guide. Never send actions to a live table
// or shuffle the real deck. Use the same legality and point logic as play.
export function sevenHand(){
  return {kind:'sette',dealer:1,turn:0,stock:[],hands:[[35],[25]],result:null};
}
export function sevenChoices(hand){
  if(hand.result)return [];
  return hand.hands[0].length===1?[null,17,1]:[null,20,1];
}
export function playSeven(hand,card){
  if(!sevenChoices(hand).includes(card))return;
  if(card!==null)hand.stock.push(card);
  italianAction(hand,{type:card===null?'stand':'hit'});
  // The banker in this example always stands on six.
  if(hand.turn===hand.dealer&&!hand.result)italianAction(hand,{type:'stand'});
}
export function captureLesson(withSeven){
  const table=withSeven?[16,2,23]:[2,23],card=36;
  const [taken]=scopaCaptures(table,card);
  return {table,card,taken,sweep:taken.length===table.length};
}
export function primeLesson(){
  const cards=[6,16,26,35];
  const prime=group=>scopaScores([group,[]],[0,0]).stats[0].prime;
  return {cards,values:cards.map(c=>prime([c])),total:prime(cards)};
}
