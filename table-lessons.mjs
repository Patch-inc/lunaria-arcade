import {italianAction,scopaCaptures,scopaScores} from './italian-cards.mjs';

// Explanations for Lunaria’s club rules. Keep the extra snooker steps in
// every app language. Colour names and game controls use the live UI labels.
const steps = {
  it:[
    'Vince chi fa più punti. All’inizio piazza la bianca nella D e colpisci prima una delle 15 rosse. Ogni rossa imbucata vale 1 punto e resta in buca.',
    'Dopo una rossa, tocca il colore che vuoi giocare prima di tirare. Se lo imbuchi, torna sul tavolo e riparti da una rossa. Se non imbuchi nulla, il turno passa.',
    'Dopo l’ultima rossa hai ancora un tiro a colore. Poi imbuca dal giallo al nero in quest’ordine. Ora i colori imbucati regolarmente restano in buca.',
    'Se manchi il bersaglio, tocchi prima la bilia sbagliata, imbuchi la bianca o una bilia non valida, regali da 4 a 7 punti. Per esempio, se devi colpire una rossa e tocchi prima la nera, l’altro giocatore ne prende 7.',
    'In parità si rimette in gioco la nera. Si sorteggia chi parte dalla D. Decide la prima imbucata o il primo fallo. Qui non ci sono free ball né ripetizioni arbitrali.'
  ],
  en:[
    'The higher score wins. Start with the cue ball in the D and hit one of the 15 reds first. Each red you pot scores 1 and stays down.',
    'After potting a red, tap a colour before shooting. Pot it and it goes back on its spot. Play another red. If you pot nothing, your turn ends.',
    'You still get a colour after the last red. Then pot the colours in this order, yellow to black. They now stay down on legal shots.',
    'Missing the target, hitting the wrong ball first or potting the cue ball or a wrong ball gives your opponent 4 to 7 points. Hit black first when a red is on and they get 7.',
    'A tie brings the black back. A draw decides who starts from the D. The first pot or foul decides it. No free balls or referee-ordered replays here.'
  ],
  de:[
    'Wer mehr Punkte hat, gewinnt. Spiele die Weiße aus dem D zuerst auf eine der 15 Roten. Jede versenkte Rote zählt 1 und bleibt in der Tasche.',
    'Tippe nach einer Roten vor dem Stoß auf eine Farbe. Versenkst du sie, wird sie wieder aufgesetzt. Dann ist wieder Rot dran. Ohne Lochgewinn endet dein Zug.',
    'Nach der letzten Roten darfst du noch eine Farbe spielen. Versenke dann die Farben in dieser Reihenfolge von Gelb bis Schwarz. Sie bleiben jetzt in den Taschen.',
    'Verfehlst du das Ziel, triffst zuerst die falsche Kugel oder versenkst die Weiße oder eine falsche Kugel, erhält dein Gegenüber 4 bis 7 Punkte. Schwarz zuerst statt Rot kostet 7.',
    'Bei Gleichstand wird Schwarz neu aufgesetzt. Das Los bestimmt, wer aus dem D beginnt. Das erste Loch oder Foul entscheidet. Kein Free Ball und keine Wiederholungen durch Schiedsrichter.'
  ],
  fr:[
    'Le meilleur score gagne. Place la blanche dans le D et touche d’abord une des 15 rouges. Chaque rouge empochée vaut 1 point et reste dans la poche.',
    'Après une rouge, touche une couleur à l’écran pour l’annoncer. Si tu l’empoches, elle revient sur la table. Rejoue alors une rouge. Sans empocher, tu passes la main.',
    'Après la dernière rouge, joue encore une couleur. Puis empoche les couleurs dans cet ordre, de la jaune à la noire. Elles restent alors dans les poches.',
    'Rater la cible, toucher d’abord la mauvaise bille ou empocher la blanche ou une mauvaise bille donne 4 à 7 points à l’adversaire. La noire en premier au lieu de la rouge lui donne 7 points.',
    'À égalité, la noire revient. Un tirage au sort décide qui joue depuis le D. La première bille empochée ou faute tranche. Pas de bille libre ni de coup rejoué sur décision arbitrale.'
  ],
  es:[
    'Gana quien sume más puntos. Coloca la blanca en la D y toca primero una de las 15 rojas. Cada roja que metas vale 1 punto y se queda en la tronera.',
    'Tras meter una roja, toca un color para anunciarlo antes de tirar. Si lo metes, vuelve a su sitio. Juega otra roja. Si no metes nada, acaba tu turno.',
    'Después de la última roja aún juegas un color. Luego mete los colores en este orden, del amarillo al negro. Ya no vuelven si el tiro es legal.',
    'Si fallas el contacto, tocas primero otra bola o metes la blanca o una bola incorrecta, tu rival recibe de 4 a 7 puntos. Tocar primero la negra en vez de una roja le da 7.',
    'En caso de empate vuelve la negra. Se sortea quién empieza desde la D. La primera bola embocada o falta decide. Sin bola libre ni repeticiones arbitrales.'
  ],
  pt:[
    'Ganha quem fizer mais pontos. Coloca a branca no D e acerta primeiro numa das 15 vermelhas. Cada vermelha encaçapada vale 1 ponto e fica fora da mesa.',
    'Após uma vermelha, toca numa cor antes de jogar. Se a encaçapares, ela volta à mesa. Joga outra vermelha. Se nenhuma bola entrar, perdes a vez.',
    'Depois da última vermelha ainda podes jogar uma cor. Depois segue esta ordem, da amarela à preta. Agora as cores deixam de voltar à mesa nas jogadas válidas.',
    'Se falhares o alvo, tocares primeiro na bola errada ou meteres a branca ou uma bola errada, o adversário ganha de 4 a 7 pontos. Acertar primeiro na preta em vez da vermelha dá 7.',
    'No empate, repõe-se a preta. Um sorteio decide quem começa no D. A primeira bola encaçapada ou falta decide o jogo. Sem bola livre nem repetições por decisão do árbitro.'
  ],
  sv:[
    'Flest poäng vinner. Placera den vita i D och träffa först en av de 15 röda. Varje sänkt röd ger 1 poäng och ligger kvar i fickan.',
    'Tryck på en färg efter en röd, innan du stöter. Sänker du den läggs den tillbaka. Spela på röd igen. Sänker du ingen går turen vidare.',
    'Efter sista röda får du spela en färg till. Sänk sedan färgerna i den här ordningen från gul till svart. Nu stannar de i fickorna vid godkända stötar.',
    'Om du missar, träffar fel boll först eller sänker den vita eller fel boll får motståndaren 4 till 7 poäng. Svart först i stället för röd ger 7.',
    'Vid lika poäng läggs svart tillbaka. Lotten avgör vem som börjar från D. Första sänkning eller fel avgör. Ingen fri boll eller omspel på domarens begäran.'
  ],
  fi:[
    'Eniten pisteitä saanut voittaa. Aseta valkoinen D-alueelle ja osu ensin yhteen 15 punaisesta. Jokainen pussitettu punainen antaa 1 pisteen ja jää pussiin.',
    'Valitse punaisen jälkeen väri napauttamalla ennen lyöntiä. Pussitettu väri palautetaan. Pelaa taas punaista. Jos et pussita mitään, vuoro vaihtuu.',
    'Viimeisen punaisen jälkeen saat pelata vielä yhden värin. Pussita sitten värit tässä järjestyksessä keltaisesta mustaan. Nyt ne jäävät pussiin hyväksytyllä lyönnillä.',
    'Jos lyöt ohi, osut ensin väärään palloon tai pussitat valkoisen tai väärän pallon, vastustaja saa 4–7 pistettä. Musta ensin punaisen sijaan antaa 7.',
    'Tasatilanteessa musta palautetaan. Arpa ratkaisee aloittajan D-alueelta. Ensimmäinen pussitus tai virhe ratkaisee. Ei vapaata palloa eikä tuomarin määräämiä uusintoja.'
  ],
  cs:[
    'Vyhrává vyšší skóre. Polož bílou do D a zasáhni nejprve jednu z 15 červených. Každá potopená červená je za 1 bod a zůstává v kapse.',
    'Po červené před úderem klepni na barvu. Když ji potopíš, vrátí se na stůl. Hraj zase na červenou. Když nic nepotopíš, tah končí.',
    'Po poslední červené hraješ ještě jednu barvu. Pak potápěj barvy v tomto pořadí od žluté po černou. Při správném úderu už zůstanou v kapsách.',
    'Když mineš, nejdřív trefíš jinou kouli nebo potopíš bílou či nesprávnou kouli, soupeř dostane 4 až 7 bodů. Černá místo červené jako první dává 7.',
    'Při remíze se vrátí černá. Los určí, kdo začne z D. Rozhodne první potopení nebo faul. Bez volné koule a opakování na pokyn rozhodčího.'
  ],
  pl:[
    'Wygrywa wyższy wynik. Ustaw białą w polu D i najpierw traf jedną z 15 czerwonych. Każda wbita czerwona daje 1 punkt i zostaje w łuzie.',
    'Po czerwonej dotknij wybranego koloru przed uderzeniem. Po wbiciu kolor wraca na stół. Znowu graj czerwoną. Jeśli nic nie wbijesz, tracisz kolejkę.',
    'Po ostatniej czerwonej grasz jeszcze jeden kolor. Następnie wbijaj kolory w tej kolejności od żółtej do czarnej. Teraz po prawidłowym wbiciu zostają w łuzach.',
    'Chybienie, trafienie najpierw niewłaściwej bili lub wbicie białej albo złej bili daje rywalowi od 4 do 7 punktów. Czarna zamiast czerwonej jako pierwsza daje 7.',
    'Przy remisie czarna wraca na stół. Losowanie decyduje, kto zacznie z pola D. Pierwsze wbicie lub faul rozstrzyga. Bez wolnej bili i powtórek na wniosek sędziego.'
  ],
  ro:[
    'Câștigă scorul mai mare. Pune bila albă în D și lovește întâi una dintre cele 15 roșii. Fiecare roșie introdusă valorează 1 punct și rămâne în buzunar.',
    'După o roșie, atinge o culoare înainte de lovitură. Dacă o introduci, revine pe masă. Joacă iar o roșie. Dacă nu introduci nimic, pierzi rândul.',
    'După ultima roșie mai joci o culoare. Apoi introdu culorile în această ordine, de la galben la negru. După o lovitură corectă ele rămân acum în buzunare.',
    'Dacă ratezi, lovești întâi o bilă greșită ori introduci alba sau o bilă greșită, adversarul primește între 4 și 7 puncte. Neagra înaintea roșiei îi dă 7.',
    'La egalitate neagra revine. Se trage la sorți cine joacă din D. Prima bilă introdusă sau primul fault decide. Fără bilă liberă sau repetări cerute de arbitru.'
  ],
  uk:[
    'Виграє той, хто набере більше очок. Постав білу в сектор D і спочатку влуч в одну з 15 червоних. Кожна забита червона дає 1 очко й залишається в лузі.',
    'Після червоної торкнися обраного кольору перед ударом. Забита кольорова повертається на стіл. Знову грай червону. Якщо нічого не забито, хід переходить супернику.',
    'Після останньої червоної зіграй ще одну кольорову. Далі забивай за цим порядком від жовтої до чорної. Після вдалого удару кулі вже не повертаються.',
    'Промах, перший дотик не тієї кулі або забита біла чи хибна куля дають супернику від 4 до 7 очок. Чорна першою замість червоної дає 7.',
    'За рівного рахунку чорну повертають. Жереб визначає, хто почне із сектора D. Вирішує перша забита куля або фол. Без вільної кулі й повторів за вказівкою судді.'
  ],
  ru:[
    'Побеждает набравший больше очков. Поставь белый шар в сектор D и сначала попади по одному из 15 красных. Каждый забитый красный даёт 1 очко и остаётся в лузе.',
    'После красного коснись нужного цвета перед ударом. Забитый цветной шар возвращается на стол. Снова играй красный. Если ничего не забито, ход переходит сопернику.',
    'После последнего красного сыграй ещё один цветной. Затем забивай в этом порядке от жёлтого до чёрного. Теперь после правильного удара шары остаются в лузах.',
    'Промах, первое касание не того шара или забитый белый либо неверный шар дают сопернику от 4 до 7 очков. Если первым задеть чёрный вместо красного, соперник получит 7.',
    'При равенстве очков чёрный возвращают. Жребий решает, кто начнёт из сектора D. Решает первый забитый шар или фол. Нет свободного шара и повторов по решению судьи.'
  ],
  zh:[
    '得分高者获胜。将白球放在 D 区，先击中 15 颗红球中的一颗。每进一颗红球得 1 分，红球不放回。',
    '打进红球后，先点选一颗彩球再出杆。彩球进袋后放回原位，接着再打红球。没有进球就换人。',
    '最后一颗红球进袋后仍可选一颗彩球。接着按下方顺序从黄球打到黑球，此时合法进袋的彩球不再放回。',
    '未击中目标球、先碰错球、白球进袋或打进错误的球，对手得 4 到 7 分。比如该打红球却先碰到黑球，对手得 7 分。',
    '平分时黑球重摆，抽签决定谁从 D 区开球。首次进球或犯规即分胜负。本模式没有自由球或裁判判定的重打。'
  ],
  ja:[
    '得点の多い方が勝ち。手球を D の中に置き、まず15個の赤のどれかに当てます。赤は1個入るごとに1点で、台には戻りません。',
    '赤の次は狙う色をタップしてから打ちます。入った色球は元の位置に戻り、次はまた赤です。何も入らなければ交代します。',
    '最後の赤の後も好きな色を1回狙えます。その後は黄から黒まで下の順で入れます。ここからは正しく入れた球は戻りません。',
    '空振り、最初に別の球に当てる、手球や違う球を入れると相手に4〜7点。赤を狙う番で黒に先に当たると相手に7点です。',
    '同点なら黒を戻し、抽選で先攻を決めて D から再開。最初のポットかファウルで決着します。フリーボールや審判による打ち直しはありません。'
  ],
  ko:[
    '점수가 높은 쪽이 이깁니다. 흰 공을 D 안에 놓고 빨간 공 15개 중 하나를 먼저 맞히세요. 빨간 공은 하나당 1점이고 다시 놓지 않습니다.',
    '빨간 공을 넣은 뒤에는 칠 색을 터치하고 치세요. 색 공이 들어가면 원래 자리에 놓고 다시 빨간 공을 칩니다. 아무것도 넣지 못하면 차례가 넘어갑니다.',
    '마지막 빨간 공을 넣은 뒤에도 색 공을 한 번 고릅니다. 그다음 노란색부터 검은색까지 아래 순서대로 넣으세요. 이제 정상적으로 넣은 공은 돌아오지 않습니다.',
    '빗맞히거나 다른 공을 먼저 맞히거나 흰 공 또는 틀린 공을 넣으면 상대가 4~7점을 얻습니다. 빨간 공을 칠 때 검은 공부터 맞히면 상대가 7점을 얻습니다.',
    '동점이면 검은 공을 다시 놓고 추첨으로 선공을 정해 D에서 시작합니다. 첫 득점이나 파울로 승부가 납니다. 프리 볼이나 심판에 의한 재경기는 없습니다.'
  ],
  ar:[
    'يفوز صاحب النقاط الأكثر. ضع البيضاء داخل منطقة D واضرب أولًا إحدى الكرات الحمراء الـ15. كل حمراء تدخل الجيب تساوي نقطة ولا تعود.',
    'بعد إدخال حمراء المس اللون المطلوب قبل الضربة. إذا أدخلت الكرة الملونة تعود إلى مكانها والآن العب حمراء أخرى. إذا لم تدخل أي كرة ينتقل الدور.',
    'بعد آخر حمراء يمكنك اختيار لون مرة أخرى. بعدها أدخل الألوان بالترتيب التالي من الصفراء إلى السوداء. الآن لا تعود الكرات بعد الضربات الصحيحة.',
    'إذا أخطأت الهدف أو لمست كرة خاطئة أولًا أو أدخلت البيضاء أو كرة خاطئة يحصل خصمك على 4 إلى 7 نقاط. لمس السوداء أولًا بدل الحمراء يمنحه 7 نقاط.',
    'عند التعادل تعود السوداء وتحدد القرعة من يبدأ من منطقة D. أول إدخال أو خطأ يحسم النتيجة. لا توجد كرة حرة ولا إعادة بقرار حكم.'
  ],
  hi:[
    'ज़्यादा अंक वाला जीतता है। सफ़ेद गेंद D में रखकर पहले 15 लाल गेंदों में से किसी एक को मारें। हर लाल गेंद को पॉकेट में डालने पर 1 अंक मिलता है और वह वापस नहीं आती।',
    'लाल के बाद शॉट से पहले किसी रंग पर टैप करें। रंगीन गेंद पॉकेट में जाए तो वापस रखी जाती है। अब फिर लाल खेलें। कोई गेंद न जाए तो बारी बदलती है।',
    'आखिरी लाल के बाद भी एक रंग चुनें। फिर पीली से काली तक नीचे दिए क्रम में गेंदें डालें। अब सही शॉट पर गेंदें वापस नहीं आतीं।',
    'निशाना चूकने, पहले ग़लत गेंद को छूने या सफ़ेद या ग़लत गेंद पॉकेट में डालने पर दूसरे खिलाड़ी को 4 से 7 अंक मिलते हैं। लाल की जगह पहले काली को मारने पर उसे 7 अंक मिलते हैं।',
    'बराबरी पर काली वापस रखी जाती है। पर्ची तय करती है कि D से कौन खेलेगा। पहला पॉट या फ़ाउल फ़ैसला करता है। यहाँ फ़्री बॉल या रेफ़री के कहने पर शॉट दोहराना नहीं है।'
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
