let HELP_RET = "s3";

function helpHtml(lang: Lang): string {
  if (lang === "en") {
    return (
      '<section class="help-sec">' +
        '<h3>🎯 Goal of the game</h3>' +
        '<p>On every board, a <b>mystery phrase</b> linked to the topic shown at the top is hidden behind tiles. Your goal is to collect as many points as possible and be the <b>first to guess the phrase</b>. Points won in each round add up in your match bank.</p>' +
      '</section>' +
      '<section class="help-sec">' +
        '<h3>🔄 How a turn works (Rounds 1–5)</h3>' +
        '<ol>' +
          '<li><b>Spin the wheel:</b> tap or swipe the wheel (or press <span class="help-kbd">Space</span>). Holding longer or swiping harder gives a stronger spin. Every colored wedge sets how much <b>each occurrence</b> of your consonant is worth.</li>' +
          '<li><b>Pick a consonant:</b> if the letter is in the phrase, you earn <i>wedge value × occurrences</i> and <b>keep your turn</b>. If it is missing, the turn moves to the next player.</li>' +
          '<li><b>Buy a vowel (−250):</b> once you have at least <b>250</b> in the current board, you can buy a vowel (A, E, I, O, U) at a fixed cost of 250. If it appears, you keep playing.</li>' +
          '<li><b>Solve (<span class="help-kbd">SOLVE</span>):</b> you can try to solve at any moment on your turn (even before spinning). Correct answers win all round points plus a <b>+1,000 bonus</b>! Careful: you only get <b>1 solution attempt per board</b>.</li>' +
        '</ol>' +
        '<p><i>Tip:</i> accents, apostrophes, punctuation and letter case are ignored in solutions, and you can also dictate with the microphone button.</p>' +
      '</section>' +
      '<section class="help-sec">' +
        '<h3>🎡 Special wedges &amp; last consonants</h3>' +
        '<ul>' +
          '<li><b>⚪ Pass:</b> ends your turn, but you keep the money you already banked.</li>' +
          '<li><b>⚫ Bankrupt:</b> ends your turn and <b>wipes your entire match prize pot to 0</b> (current board and previous rounds). Use strategy when your bank grows!</li>' +
          '<li><b>🃏 Joker:</b> there is <b>1 Joker per match</b> (gold wedge in Rounds 1–5 &amp; Express). Land on it to claim it, then use it when you hit a missing letter, Pass, or Bankrupt to save your points and keep your turn.</li>' +
          '<li><b>No consonants left:</b> the wheel disables automatically; players may only buy remaining vowels or try to solve.</li>' +
        '</ul>' +
      '</section>' +
      '<section class="help-sec">' +
        '<h3>🏆 All stages of a full match</h3>' +
        '<ul>' +
          '<li><b>Rounds 1–4:</b> classic boards from the topics you picked in the menu.</li>' +
          '<li><b>Round 5 · Animal Kingdom:</b> dedicated classic board about wildlife and nature.</li>' +
          '<li><b>⚡ Express Round:</b> land on a gold <b>EXPRESS</b> wedge to play the board solo, calling letters one after another (<b>+500</b> per consonant, <b>free vowels</b> worth 0). Watch out: <b>one miss wipes your entire match prize pot</b>—solve as soon as you know it!</li>' +
          '<li><b>⏱ Speed Round (3 phrases):</b> no wheel! Letters reveal every <b>2 seconds</b>. Tap <b>your name</b> (or keys <span class="help-kbd">1–9</span>) to buzz in and solve: faster guesses score more (<b>100</b> per hidden letter + <b>1,000</b> bonus). Sweep all 3 phrases for an extra <b>+2,000</b>!</li>' +
          '<li><b>🔥 Final Spin:</b> the host spins once (<b>5,000</b> or wedge + <b>1,000</b> per consonant). Each player calls one letter and gets <b>5 seconds</b> to hit <span class="help-kbd">SOLVE</span> (free vowels here).</li>' +
          '<li><b>🤝 Tiebreaker:</b> if top players are tied after Final Spin, a quick speed board (+1,000) decides who enters the Final round.</li>' +
          '<li><b>🌟 Final · Wheel of Wonders:</b> the leader plays <b>3 boards in 2 minutes total</b> (1 attempt per board): Board 1 reveals R, S, T, E plus your choice of 3 consonants &amp; 1 vowel before the clock starts; Board 2 reveals first &amp; last letter of each word; Board 3 lets you call letters freely (1 vowel max, −3s penalty on misses). Each solved board unlocks a <b>Prize Envelope</b>—pick one at the end and choose whether to keep or swap it!</li>' +
        '</ul>' +
      '</section>' +
      '<section class="help-sec">' +
        '<h3>📱 Friends Room · Play with phones (QR)</h3>' +
        '<ol>' +
          '<li><b>Open a room:</b> on the main screen (TV, tablet or PC), tap <b>“📱 Friends Room (QR)”</b>. A 4-character code and a QR code appear.</li>' +
          '<li><b>Friends join:</b> friends scan the QR code with their phone camera (or open the copied invite link / enter the 4-character code at <b>/join</b>), type their name and tap <b>“JOIN ROOM”</b>. No app download or login needed.</li>' +
          '<li><b>Start playing:</b> add optional CPU players if you like, then tap <b>“START ROOM GAME”</b>. Each friend uses their phone as a private controller to spin, pick letters, buzz in during Speed Round, type solutions privately and pick prize envelopes.</li>' +
        '</ol>' +
        '<p><i>Note:</i> Friends Room requires an internet connection (Wi-Fi or mobile data). You can dictate solutions with the phone mic, reconnect anytime (<b>“Reconnect now”</b> or host <b>“Rejoin”</b>), or tap <b>“Leave”</b> to quit (forfeiting points).</p>' +
      '</section>' +
      '<section class="help-sec help-tip">' +
        '<h3>💡 Pro tips to play your best</h3>' +
        '<ul>' +
          '<li><b>Start with common letters:</b> try consonants like <b>R, S, T, L, N, C, M, P</b> first to uncover word patterns quickly.</li>' +
          '<li><b>Buy vowels wisely:</b> picking <b>E, A, O, I</b> early clarifies short connector words and endings.</li>' +
          '<li><b>Protect a big lead:</b> if you already built a high score and fear Bankrupt, solve right away instead of risking another spin.</li>' +
          '<li><b>Customize anytime:</b> pick single topics or <b>ALL</b> in the menu, and toggle voices, music, fullscreen or language in the top bar.</li>' +
        '</ul>' +
      '</section>'
    );
  }
  return (
    '<section class="help-sec">' +
      '<h3>🎯 Obiettivo del gioco</h3>' +
      '<p>Su ogni tabellone si nasconde una <b>frase misteriosa</b> legata al tema indicato in alto. Vinci il round se riesci a <b>indovinare per primo la frase</b> (o a completare tutte le lettere). I punti vinti in ogni manche si sommano nel tuo salvadanaio fino alla Finale.</p>' +
    '</section>' +
    '<section class="help-sec">' +
      '<h3>🔄 Come funziona il tuo turno (Manche 1–5)</h3>' +
      '<ol>' +
        '<li><b>Gira la ruota:</b> tocca o trascina la ruota (oppure premi <span class="help-kbd">Spazio</span>). Tenendo premuto o trascinando con più slancio puoi dare più forza al lancio. Lo spicchio scelto indica quanti punti vale <b>ogni volta</b> che la consonante compare.</li>' +
        '<li><b>Scegli una consonante:</b> se è presente nella frase guadagni <i>valore dello spicchio × numero di caselle scoperte</i> e <b>continui a giocare</b>. Se manca, passa il turno.</li>' +
        '<li><b>Compra una vocale (−250):</b> con almeno <b>250 punti</b> nel round puoi comprare una vocale (A, E, I, O, U) a costo fisso. Se c’è nella frase mantieni il turno.</li>' +
        '<li><b>Risolvi (<span class="help-kbd">RISOLVI</span>):</b> puoi dare la soluzione in qualsiasi momento del tuo turno, anche subito prima di girare la ruota! Se indovini vinci i punti del round più un <b>bonus di +1.000</b>. Attenzione: hai <b>1 solo tentativo di soluzione per tabellone</b>.</li>' +
      '</ol>' +
      '<p><i>Consiglio:</i> accenti, apostrofi, punteggiatura e maiuscole non contano nella soluzione, ma tutte le lettere devono essere esatte. Puoi usare anche il tasto <span class="help-kbd">🎤 Detta</span>.</p>' +
    '</section>' +
    '<section class="help-sec">' +
      '<h3>🎡 Spicchi speciali e fine consonanti</h3>' +
      '<ul>' +
        '<li><b>⚪ PASSA:</b> perdi il turno, ma conservi intatto il tuo montepremi.</li>' +
        '<li><b>⚫ BANCAROTTA:</b> perdi il turno e <b>azzera tutto il montepremi accumulato nella partita</b> (non solo il round attuale!).</li>' +
        '<li><b>🃏 JOLLY:</b> ce n’è <b>1 per tutta la partita</b> (spicchio oro nelle Manche 1–5 e Express). Se ti fermi sullo spicchio ottieni il Jolly: quando sbagli una lettera o esce Passa/Bancarotta puoi premere <b>«USA IL JOLLY»</b> per salvare punti e turno.</li>' +
        '<li><b>Consonanti finite:</b> quando non restano consonanti da scoprire, la ruota si disattiva: puoi solo comprare vocali o provare a risolvere.</li>' +
      '</ul>' +
    '</section>' +
    '<section class="help-sec">' +
      '<h3>🏆 Tutte le fasi di una partita completa</h3>' +
      '<ul>' +
        '<li><b>Manche 1–4:</b> tabelloni classici sugli argomenti che hai scelto nel menu.</li>' +
        '<li><b>Manche 5 · Regno animale:</b> tabellone classico dedicato al mondo animale.</li>' +
        '<li><b>⚡ Round Express:</b> se capiti su uno dei due spicchi oro <b>EXPRESS</b>, giochi da solo chiamando lettere a raffica (<b>+500</b> a consonante, <b>vocali gratis</b> a 0 punti). Ma attento: <b>al primo errore perdi tutto il montepremi della partita!</b> Risolvi appena sei sicuro.</li>' +
        '<li><b>⏱ Round veloce (3 frasi):</b> niente ruota! Le lettere compaiono una ogni <b>2 secondi</b>. Tocca subito <b>il tuo nome</b> (o i tasti <span class="help-kbd">1–9</span>) quando sai la frase: prima rispondi, più punti prendi (<b>100</b> per lettera coperta + <b>1.000</b> bonus). Con <b>3 frasi su 3</b> ottieni altri <b>+2.000 punti</b>!</li>' +
        '<li><b>🔥 Ultimo round:</b> gira la conduttrice (<b>5.000</b> oppure cifra + <b>1.000</b> a consonante). A turno ogni giocatore chiama una lettera e ha <b>5 secondi</b> per premere <span class="help-kbd">DO LA SOLUZIONE</span> (qui le vocali sono gratis ma danno 0 punti).</li>' +
        '<li><b>🤝 Spareggio:</b> in caso di parità in classifica dopo l’Ultimo round, un tabellone rapido (+1.000) decide chi va in Finale.</li>' +
        '<li><b>🌟 Finale · Ruota delle Meraviglie:</b> il primo in classifica affronta <b>3 tabelloni in 2 minuti totali</b> (1 tentativo ciascuno): nel 1° vengono scoperte R, S, T, E e scegli 3 consonanti + 1 vocale a timer fermo; nel 2° compaiono prima e ultima lettera di ogni parola; nel 3° chiami le lettere una alla volta (max 1 vocale, −3s a errore). Ogni tabellone vinto sblocca una <b>Busta Premio</b>: scegli la tua e decidi se tenerla o cambiarla!</li>' +
      '</ul>' +
    '</section>' +
    '<section class="help-sec">' +
      '<h3>📱 Sala amici · Giocare con i telefoni (QR)</h3>' +
      '<ol>' +
        '<li><b>Crea la sala:</b> dallo schermo principale (TV, tablet o PC) premi <b>«📱 Sala amici (QR)»</b>. Appaiono un codice di 4 caratteri e un QR code.</li>' +
        '<li><b>Gli amici si collegano:</b> ogni amico inquadra il QR con la fotocamera del telefono (oppure apre il link copiato / inserisce il codice su <b>/join</b>), scrive il proprio nome e tocca <b>«ENTRA IN SALA»</b>. Non serve scaricare l’app né registrarsi.</li>' +
        '<li><b>Avvia la partita:</b> se vuoi aggiungi anche giocatori CPU, poi premi <b>«AVVIA PARTITA IN SALOTTO»</b>. Ogni telefono diventa una pulsantiera personale per girare la ruota, scegliere lettere, prenotarsi nel Round veloce, scrivere la soluzione in privato e aprire le buste finali.</li>' +
      '</ol>' +
      '<p><i>Nota:</i> la Sala amici richiede internet. Puoi dettare la soluzione con il microfono, rientrare se cade la linea (<b>«Riconnetti ora»</b> o <b>«Fai rientrare»</b>), oppure premere <b>«Esci»</b> per abbandonare perdendo i punti.</p>' +
    '</section>' +
    '<section class="help-sec help-tip">' +
      '<h3>💡 Consigli utili per giocare al meglio</h3>' +
      '<ul>' +
        '<li><b>Inizia dalle consonanti più comuni:</b> in italiano <b>R, S, T, L, N, C, M, P</b> compaiono molto spesso e sbloccano subito parole intere.</li>' +
        '<li><b>Usa le vocali con criterio:</b> chiamare <b>E, A, O, I</b> dopo i primi giri chiarisce articoli, preposizioni e finali delle parole.</li>' +
        '<li><b>Proteggi il tuo bottino:</b> se hai un buon vantaggio e temi la Bancarotta, premi <span class="help-kbd">RISOLVI</span> invece di rischiare un giro in più.</li>' +
        '<li><b>Personalizza la partita:</b> nel Menu principale scegli gli argomenti preferiti (o <b>TUTTI</b>) e regola voci, musica, lingua e schermo intero dalla barra in alto.</li>' +
      '</ul>' +
    '</section>'
  );
}

function renderHelp(): void {
  const b = $("helpBody");
  if (b) b.innerHTML = helpHtml(LANG);
}

function openHelp(from = "s3"): void {
  HELP_RET = from === "s1" ? "s1" : "s3";
  renderHelp();
  step("sHelp");
  try {
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (e) {
    try {
      window.scrollTo(0, 0);
    } catch (x) {}
  }
}

function closeHelp(): void {
  step(HELP_RET || "s3");
}
