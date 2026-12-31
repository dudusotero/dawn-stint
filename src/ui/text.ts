import type { CarId } from '../assets/cars';
import type { AchievementId } from '../core/achievements';

/** Every player-facing string, in each language the game speaks (constitution, Technical Constraints). */
export const LANGUAGES = ['en', 'pt'] as const;
export type Language = (typeof LANGUAGES)[number];

export interface Text {
  readonly gameName: string;
  /** Shown instead of the scene when the browser offers no WebGL2 (spec US3, FR-008). */
  readonly noWebGL: string;
  /** The first screen's one button. */
  readonly start: string;
  readonly play: string;
  readonly options: string;
  readonly back: string;
  /** The volume's label; `{value}` is replaced by the volume in percent. */
  readonly volume: string;
  /** The names of the − and + volume buttons (drawn as − and +). */
  readonly volumeDown: string;
  readonly volumeUp: string;
  /** The mute button's two labels: the sound is on, the sound is off. */
  readonly soundOn: string;
  readonly soundOff: string;
  /** The language's own name; the language button shows the other language's. */
  readonly languageName: string;
  /** The scoreboard's label over the count of overtakes. */
  readonly overtakes: string;
  /** The touch brake button's label (spec 006). */
  readonly brake: string;
  /** The touch nitro button's label and the scoreboard's nitro row (spec 033). */
  readonly nitro: string;
  /** The sides button's two labels: the brake on the left, the brake on the right. */
  readonly brakeLeft: string;
  readonly brakeRight: string;
  /** The effects button's two labels: full effects, Reduce effects on (spec 008). */
  readonly effectsFull: string;
  readonly effectsReduced: string;
  /** The full-screen switch's two labels (spec 040 FR-001 a). */
  readonly fullScreenOn: string;
  readonly fullScreenOff: string;
  /** The full-screen button where the page cannot go full screen, and its line (FR-001 b). */
  readonly fullScreen: string;
  readonly addToHome: string;
  /** The scoreboard's day; `{n}` is the day's number (spec 007). */
  readonly day: string;
  /** The scoreboard's label over the overtakes left. */
  readonly overtakesLeft: string;
  /** Shown instead of the overtakes left once the day's target is met (the label of the own race's met day, spec 041). */
  readonly targetMet: string;
  /** Beside the surplus on a met day, its first line (spec 041 FR-003). */
  readonly forTomorrow1: string;
  /** Its second line. */
  readonly forTomorrow2: string;
  /** Beside the number during the sunrise count-down; `{n}` is the discount (spec 041 FR-004). */
  readonly discount: string;
  /** The speedometer; `{value}` is the speed. */
  readonly kmh: string;
  /** A distance; `{value}` is the km with the language's decimal mark. */
  readonly km: string;
  /** The rolling start's last mark, after "3", "2", "1" (spec 049 FR-002). */
  readonly countGo: string;
  /** The day's goal during the count; `{d}` is the day, `{n}` its target (spec 049 FR-002). */
  readonly goal: string;
  /** The tips of a first race (spec 049 FR-004): the keys' form and the touch form. */
  readonly tipSteer: string;
  readonly tipSteerTouch: string;
  readonly tipBrake: string;
  readonly tipBrakeTouch: string;
  readonly tipNitro: string;
  readonly tipQuick: string;
  readonly tipQuickTouch: string;
  /** The Space bar's keycap in the nitro tip. */
  readonly keySpace: string;
  /** The result screen's heading. */
  readonly raceOver: string;
  readonly daysCompleted: string;
  readonly distance: string;
  readonly best: string;
  readonly newBest: string;
  readonly raceAgain: string;
  readonly menu: string;
  /** The title screen's best result; `{days}` and `{km}` are `oneDay`/`manyDays` and `km`. */
  readonly bestLine: string;
  readonly oneDay: string;
  /** `{n}` is the number of days. */
  readonly manyDays: string;
  /** Play together (spec 013): the title's button and the online screen's texts. */
  readonly together: string;
  /** The race of the day (spec 043): the title's button, and Share on its result. */
  readonly daily: string;
  readonly share: string;
  /** The race of the day's result, ghost and Share (spec 043 FR-004, FR-006, FR-007). */
  readonly bestOfDay: string;
  readonly newBestOfDay: string;
  readonly dailyGhost: string;
  readonly copied: string;
  /** Share's label when neither the share sheet nor the clipboard worked. */
  readonly notShared: string;
  /** `{date}`, `{n}` the race day, `{km}` and `{overtakes}`. */
  readonly shareDaily: string;
  readonly oneOvertake: string;
  readonly manyOvertakes: string;
  readonly nickname: string;
  readonly nicknameHint: string;
  readonly createRoom: string;
  readonly roomCode: string;
  readonly join: string;
  readonly codeHint: string;
  /** The lobby's heading; `{code}` is the room's code. */
  readonly roomHeading: string;
  readonly shareLink: string;
  readonly linkCopied: string;
  /** The invite on the results and the standings (spec 051 FR-001), on one line and on two. */
  readonly invite: string;
  readonly inviteLines: string;
  /** The message an invite sends; `{code}` and `{link}` (spec 051 FR-002). */
  readonly inviteMessage: string;
  /** The join view's draw button's accessible name (spec 051 FR-004). */
  readonly drawNickname: string;
  /** The lobby's line for a player alone in a room their page made again (spec 051 FR-003). */
  readonly aloneAgain: string;
  readonly startRace: string;
  readonly leave: string;
  readonly hostMark: string;
  readonly youMark: string;
  readonly racingMark: string;
  readonly awayMark: string;
  readonly offlineMark: string;
  readonly waitPlayers: string;
  readonly waitHost: string;
  readonly waitRacing: string;
  readonly nextRace: string;
  readonly noRoom: string;
  readonly roomFull: string;
  readonly replaced: string;
  readonly connecting: string;
  readonly unreachable: string;
  /** Open rooms (spec 015): the list's button, the host's switch and the state everyone reads. */
  readonly openRooms: string;
  readonly openSwitch: string;
  readonly roomOpen: string;
  readonly roomPrivate: string;
  /** The list with no room, and without a connection. */
  readonly noOpenRooms: string;
  readonly listFailed: string;
  /** A room of the list: `{code}`, and `{n}` its players. */
  readonly roomEntry: string;
  readonly roomEntryFull: string;
  /** The lobby button that opens the quick messages, and the race button's name. */
  readonly messages: string;
  /** Another player's offensive nickname; `{n}` is their number. */
  readonly driver: string;
  /** The standings of an online race (spec 014): the heading, the winner's mark and the button. */
  readonly wins: string;
  readonly winner: string;
  readonly rematch: string;
  /** In Rematch's place: to the other players, and to a host with nobody else connected. */
  readonly waitRematch: string;
  readonly waitAlone: string;
  /** Spec 051 FR-005: the rematch count, "{name}" who asked first, "{s}" the whole seconds left. */
  readonly rematchCount: string;
  /** Spec 051 FR-001: one player who did not race the race joined the room ("{name}"). */
  readonly joinedOne: string;
  /** The same for two or more ("{n}"). */
  readonly joinedMany: string;
  /** The notice of the player's own elimination (spec 014 FR-002). */
  readonly outNotice: string;
  /** An eliminated player's row on the scoreboard of every player (FR-004). */
  readonly outRow: string;
  /** The police (spec 026): the result's heading of a busted race, its online notice, row and standings mark. */
  readonly busted: string;
  readonly bustedNotice: string;
  readonly bustedRow: string;
  readonly bustedMark: string;
  /**
   * Whoever went furthest wins (spec 047): the warning after 20 s with no command, the line of what
   * the last one racing is missing, on their page and on the watching pages, the rows' overtakes
   * left and ends, the out notice of a player who stopped driving, and the standings' reasons.
   */
  readonly stillThere: string;
  readonly moreToWin: string;
  readonly needsToWin: string;
  readonly stoppedDriving: string;
  readonly leftCount: string;
  readonly stoppedRow: string;
  readonly leftRow: string;
  readonly stoppedNotice: string;
  readonly targetMissed: string;
  readonly stoppedReason: string;
  readonly leftReason: string;
  readonly winnerWith: string;
  /**
   * The speed trap (spec 031): the fine's notice with the speed read and the overtakes added, the
   * notice of a pass within the limit, the scoreboard's warning, and the sign's limit and plate
   * (the same in both languages).
   */
  /** The photo of the fine (spec 037 FR-005): its caption and what a screen reader reads. */
  readonly photoSpeed: string;
  readonly photoAdded: string;
  readonly photoRead: string;
  /** The written notice where the photo has no room (spec 038 FR-005): the same in both languages. */
  readonly fineRead: string;
  readonly radarOk: string;
  readonly radarWarning: string;
  /** The large warning's word beside its round sign (spec 037 FR-003), the same in both languages. */
  readonly radarSignWord: string;
  /** The nitro tanks' label while both are full (spec 035 FR-002). */
  readonly nitroFull: string;
  /**
   * The nitro tanks' accessible text (spec 035 FR-005): the count kept out of 2, full, and the
   * seconds left of one in use.
   */
  readonly nitroAria: string;
  readonly nitroAriaLeft: string;
  readonly nitroAriaFull: string;
  readonly nitroAriaFullLeft: string;
  /** Added to the tanks' accessible text while fewer than 2 are kept (spec 039 FR-003). */
  readonly closeAria: string;
  /** The word at the car on a close pass (spec 039 FR-004). */
  readonly closeWord: string;
  /** The word for a chain of 2 or more close passes in a row (spec 052 FR-004). */
  readonly closeChain: string;
  /** The total shown once when a chain of 3 or more ends by time (spec 052 FR-005). */
  readonly closeTotal: string;
  readonly limit: string;
  readonly radarPlate: string;
  /** The notice of a clean end of a pursuit, in the fine notice's place (spec 028 FR-004). */
  readonly gotAway: string;
  /** During the player's own pursuit, {s} the whole seconds left (spec 050 FR-001). */
  readonly pursuitNotice: string;
  /** The result's reason line (spec 050 FR-003). */
  readonly reasonPursuit: string;
  readonly reasonOfficer: string;
  /** {n} overtakes left on day {d}; the singular for 1. */
  readonly reasonTarget: string;
  readonly reasonTargetOne: string;
  /** The result's tip, the first that applies (spec 050 FR-003). */
  readonly endTipPursuit: string;
  readonly endTipTrap: string;
  readonly endTipCrashes: string;
  readonly endTipNitro: string;
  readonly endTipClose: string;
  /** The watching view's label, and the names of its two arrow buttons (FR-003). */
  readonly watching: string;
  readonly previousPlayer: string;
  readonly nextPlayer: string;
  /** The pause button's name, the pause screen and the question before giving up (spec 017). */
  readonly pause: string;
  readonly paused: string;
  readonly resume: string;
  readonly giveUp: string;
  readonly askGiveUp: string;
  /** The title's button and the list's heading, and its count: `{n}` is how many are earned (spec 021). */
  readonly achievements: string;
  readonly achievementsCount: string;
  /** The title's button, and the names of the car screen's two arrow buttons (spec 022). */
  readonly car: string;
  readonly previousCar: string;
  readonly nextCar: string;
  /** The car screen's line under the name (spec 053 FR-007). */
  readonly carNote: string;
  /** The menu during an online race (spec 023): its line, Continue, Leave race and the question. */
  readonly raceGoesOn: string;
  readonly continueRace: string;
  readonly leaveRace: string;
  readonly askLeaveRace: string;
}

export const TEXT: Readonly<Record<Language, Text>> = {
  en: {
    gameName: 'Dawn Stint',
    noWebGL:
      'Dawn Stint needs 3D graphics (WebGL), and this browser does not offer them. Try another browser or turn on hardware acceleration.',
    start: 'Start',
    play: 'Play',
    options: 'Options',
    back: 'Back',
    volume: 'Volume {value}%',
    volumeDown: 'Volume down',
    volumeUp: 'Volume up',
    soundOn: 'Sound on',
    soundOff: 'Sound off',
    languageName: 'English',
    overtakes: 'Overtakes',
    brake: 'Brake',
    nitro: 'Nitro',
    brakeLeft: 'Brake: left',
    brakeRight: 'Brake: right',
    effectsFull: 'Effects: full',
    effectsReduced: 'Effects: reduced',
    fullScreenOn: 'Full screen: on',
    fullScreenOff: 'Full screen: off',
    fullScreen: 'Full screen',
    addToHome: 'Share, then Add to Home Screen',
    day: 'Day {n}',
    overtakesLeft: 'Overtakes left',
    targetMet: 'Target met',
    forTomorrow1: 'for',
    forTomorrow2: 'tomorrow',
    discount: '\u2212 {n}',
    kmh: '{value} km/h',
    km: '{value} km',
    countGo: 'Go!',
    goal: 'Day {d}: overtake {n}',
    tipSteer: 'Steer',
    tipSteerTouch: 'Drag to steer',
    tipBrake: 'Brake',
    tipBrakeTouch: 'Hold to brake',
    tipNitro: 'Nitro on a clear road',
    tipQuick: 'Keys 1 to 8: quick messages',
    tipQuickTouch: 'Quick messages',
    keySpace: 'Space',
    raceOver: 'Race over',
    daysCompleted: 'Days completed',
    distance: 'Distance',
    best: 'Best',
    newBest: 'New best!',
    raceAgain: 'Race again',
    menu: 'Menu',
    bestLine: 'Best: {days} · {km}',
    oneDay: '1 day',
    manyDays: '{n} days',
    together: 'Play together',
    daily: 'Race of the day',
    share: 'Share',
    bestOfDay: 'Best of the day',
    newBestOfDay: 'New best of the day!',
    dailyGhost: 'Best',
    copied: 'Copied',
    notShared: 'Not shared',
    shareDaily:
      'Dawn Stint, race of the day ({date}): day {n}, {km}, {overtakes}. Can you do better?',
    oneOvertake: '1 overtake',
    manyOvertakes: '{n} overtakes',
    nickname: 'Nickname',
    nicknameHint: '1 to 12 letters, digits and single spaces',
    createRoom: 'Create room',
    roomCode: 'Room code',
    join: 'Join',
    codeHint: 'A code has 4 letters',
    roomHeading: 'Room {code}',
    shareLink: 'Share the link',
    linkCopied: 'Link copied',
    invite: 'Invite a friend',
    inviteLines: 'Invite a\nfriend',
    inviteMessage: 'Race me in Dawn Stint 🏁 Room {code}: {link}',
    drawNickname: 'Draw another nickname',
    aloneAgain: 'Nobody else is here yet: keep this page open or share the link',
    startRace: 'Start the race',
    leave: 'Leave',
    hostMark: 'host',
    youMark: 'you',
    racingMark: 'racing',
    awayMark: 'away',
    offlineMark: 'offline',
    waitPlayers: 'Share the link: a room races with 2 to 8 players',
    waitHost: 'Waiting for the host to start',
    waitRacing: 'Waiting for the race under way to end',
    nextRace: 'A race is under way: you join the room’s next race',
    noRoom: 'No room has that code',
    roomFull: 'This room is full',
    replaced: 'This room is open in another tab',
    connecting: 'Connecting…',
    unreachable: 'Cannot reach the room, trying again…',
    openRooms: 'Open rooms',
    openSwitch: 'Open to everyone',
    roomOpen: 'Open room',
    roomPrivate: 'Private room',
    noOpenRooms: 'No open rooms right now',
    listFailed: 'Cannot load the list, trying again…',
    roomEntry: '{code} · {n}/8',
    roomEntryFull: '{code} · Full',
    messages: 'Messages',
    driver: 'Driver {n}',
    wins: '{nickname} wins!',
    winner: 'Winner',
    rematch: 'Rematch',
    waitRematch: 'Waiting for the host',
    rematchCount: '{name} wants a rematch: {s}',
    joinedOne: '{name} joined the room',
    joinedMany: '{n} players joined the room',
    waitAlone: 'Waiting for players · room {code}',
    outNotice: 'Out on day {n}',
    outRow: 'Out · day {n}',
    busted: 'Busted!',
    bustedNotice: 'Busted on day {n}',
    bustedRow: 'Busted · day {n}',
    bustedMark: 'Busted',
    stillThere: 'Still there? {n}',
    moreToWin: '{km} more to win',
    needsToWin: '{nickname} needs {km} more to win',
    stoppedDriving: '{nickname} stopped driving: {s}',
    leftCount: '{n} left',
    stoppedRow: 'Stopped · day {n}',
    leftRow: 'Left · day {n}',
    stoppedNotice: 'Stopped driving on day {n}',
    targetMissed: 'Target missed',
    stoppedReason: 'Stopped driving',
    leftReason: 'Left',
    winnerWith: 'Winner · {reason}',
    photoSpeed: '{speed} km/h',
    photoAdded: '+{added}',
    photoRead: 'Fined: {speed} km/h, +{added}',
    fineRead: '{speed} km/h: +{added}',
    radarOk: 'Radar: OK',
    radarWarning: 'Radar 120 · {n} m',
    radarSignWord: 'RADAR',
    nitroFull: 'FULL',
    nitroAria: 'Nitro {n} of 2',
    nitroAriaLeft: 'Nitro {n} of 2, {s} s left',
    nitroAriaFull: 'Nitro 2 of 2, full',
    nitroAriaFullLeft: 'Nitro 2 of 2, full, {s} s left',
    closeAria: ', {m} of 5 close passes',
    closeWord: 'Close!',
    closeChain: 'Close! ×{n}',
    closeTotal: '{n} in a row',
    limit: '120',
    radarPlate: 'Radar',
    gotAway: 'You got away!',
    pursuitNotice: "Police! Don't crash: {s}",
    reasonPursuit: 'You crashed with the police behind you',
    reasonOfficer: 'You ran into the officer at the speed trap',
    reasonTarget: '{n} overtakes were missing on day {d}',
    reasonTargetOne: '1 overtake was missing on day {d}',
    endTipPursuit:
      'Hitting a police car starts a pursuit. Slow down and go 15 s without a crash, and it gives up.',
    endTipTrap: 'Officers stand on the right shoulder: pass them on the road.',
    endTipCrashes: 'Each crash slows you down for 3 s. Brake a little before changing lanes.',
    endTipNitro: 'You finished with a full nitro. Use it on a clear road.',
    endTipClose: 'Passing close fills the nitro.',
    watching: 'Watching {nickname}',
    previousPlayer: 'Previous player',
    nextPlayer: 'Next player',
    pause: 'Pause',
    paused: 'Paused',
    resume: 'Resume',
    giveUp: 'Give up',
    askGiveUp: 'Give up this race?',
    achievements: 'Achievements',
    achievementsCount: '{n} of {total}',
    car: 'Car',
    previousCar: 'Previous car',
    nextCar: 'Next car',
    carNote: 'Only the look and the engine sound change',
    raceGoesOn: 'The race goes on',
    continueRace: 'Continue',
    leaveRace: 'Leave race',
    askLeaveRace: 'Leave the race?',
  },
  pt: {
    gameName: 'Dawn Stint',
    noWebGL:
      'Dawn Stint precisa de gráficos 3D (WebGL), e este navegador não os oferece. Tente outro navegador ou ative a aceleração de hardware.',
    start: 'Começar',
    play: 'Jogar',
    options: 'Opções',
    back: 'Voltar',
    volume: 'Volume {value}%',
    volumeDown: 'Diminuir o volume',
    volumeUp: 'Aumentar o volume',
    soundOn: 'Som ligado',
    soundOff: 'Som desligado',
    languageName: 'Português',
    overtakes: 'Ultrapassagens',
    brake: 'Freio',
    nitro: 'Nitro',
    brakeLeft: 'Freio: esquerda',
    brakeRight: 'Freio: direita',
    effectsFull: 'Efeitos: completos',
    effectsReduced: 'Efeitos: reduzidos',
    fullScreenOn: 'Tela cheia: ligada',
    fullScreenOff: 'Tela cheia: desligada',
    fullScreen: 'Tela cheia',
    addToHome: 'Compartilhar e depois Adicionar à Tela de Início',
    day: 'Dia {n}',
    overtakesLeft: 'Faltam',
    targetMet: 'Meta cumprida',
    forTomorrow1: 'para',
    forTomorrow2: 'amanhã',
    discount: '\u2212 {n}',
    kmh: '{value} km/h',
    km: '{value} km',
    countGo: 'Já!',
    goal: 'Dia {d}: ultrapasse {n}',
    tipSteer: 'Virar',
    tipSteerTouch: 'Arraste para virar',
    tipBrake: 'Frear',
    tipBrakeTouch: 'Segure para frear',
    tipNitro: 'Nitro com a pista livre',
    tipQuick: 'Teclas 1 a 8: mensagens rápidas',
    tipQuickTouch: 'Mensagens rápidas',
    keySpace: 'Espaço',
    raceOver: 'Fim da corrida',
    daysCompleted: 'Dias completos',
    distance: 'Distância',
    best: 'Recorde',
    newBest: 'Novo recorde!',
    raceAgain: 'Correr de novo',
    menu: 'Menu',
    bestLine: 'Recorde: {days} · {km}',
    oneDay: '1 dia',
    manyDays: '{n} dias',
    together: 'Jogar juntos',
    daily: 'Corrida do dia',
    share: 'Compartilhar',
    bestOfDay: 'Recorde do dia',
    newBestOfDay: 'Novo recorde do dia!',
    dailyGhost: 'Melhor',
    copied: 'Copiado',
    notShared: 'Não enviado',
    shareDaily: 'Dawn Stint, corrida do dia ({date}): dia {n}, {km}, {overtakes}. Faz melhor?',
    oneOvertake: '1 ultrapassagem',
    manyOvertakes: '{n} ultrapassagens',
    nickname: 'Apelido',
    nicknameHint: '1 a 12 letras, números e espaços simples',
    createRoom: 'Criar sala',
    roomCode: 'Código da sala',
    join: 'Entrar',
    codeHint: 'Um código tem 4 letras',
    roomHeading: 'Sala {code}',
    shareLink: 'Compartilhar o link',
    linkCopied: 'Link copiado',
    invite: 'Chamar um amigo',
    inviteLines: 'Chamar um\namigo',
    inviteMessage: 'Corre comigo no Dawn Stint 🏁 Sala {code}: {link}',
    drawNickname: 'Sortear outro apelido',
    aloneAgain: 'Ainda não tem mais ninguém aqui: deixe esta página aberta ou mande o link',
    startRace: 'Largar',
    leave: 'Sair',
    hostMark: 'anfitrião',
    youMark: 'você',
    racingMark: 'correndo',
    awayMark: 'ausente',
    offlineMark: 'sem conexão',
    waitPlayers: 'Compartilhe o link: uma sala corre com 2 a 8 jogadores',
    waitHost: 'Esperando o anfitrião largar',
    waitRacing: 'Esperando a corrida em andamento terminar',
    nextRace: 'Há uma corrida em andamento: você entra na próxima corrida da sala',
    noRoom: 'Nenhuma sala tem esse código',
    roomFull: 'Esta sala está cheia',
    replaced: 'Esta sala está aberta em outra aba',
    connecting: 'Conectando…',
    unreachable: 'Sem conexão com a sala, tentando de novo…',
    openRooms: 'Salas abertas',
    openSwitch: 'Aberta a todos',
    roomOpen: 'Sala aberta',
    roomPrivate: 'Sala privada',
    noOpenRooms: 'Nenhuma sala aberta agora',
    listFailed: 'Não foi possível carregar a lista, tentando de novo…',
    roomEntry: '{code} · {n}/8',
    roomEntryFull: '{code} · Cheia',
    messages: 'Mensagens',
    driver: 'Piloto {n}',
    wins: '{nickname} venceu!',
    winner: 'Vencedor',
    rematch: 'Revanche',
    waitRematch: 'Aguardando o anfitrião',
    rematchCount: '{name} quer revanche: {s}',
    joinedOne: '{name} entrou na sala',
    joinedMany: '{n} jogadores entraram na sala',
    waitAlone: 'Aguardando jogadores · sala {code}',
    outNotice: 'Eliminado no dia {n}',
    outRow: 'Fora · dia {n}',
    busted: 'Preso!',
    bustedNotice: 'Preso no dia {n}',
    bustedRow: 'Preso · dia {n}',
    bustedMark: 'Preso',
    stillThere: 'Ainda está aí? {n}',
    moreToWin: 'Mais {km} para vencer',
    needsToWin: '{nickname} precisa de mais {km} para vencer',
    stoppedDriving: '{nickname} parou de dirigir: {s}',
    leftCount: 'faltam {n}',
    stoppedRow: 'Parou · dia {n}',
    leftRow: 'Saiu · dia {n}',
    stoppedNotice: 'Parou de dirigir no dia {n}',
    targetMissed: 'Meta não cumprida',
    stoppedReason: 'Parou de dirigir',
    leftReason: 'Saiu',
    winnerWith: 'Vencedor · {reason}',
    photoSpeed: '{speed} km/h',
    photoAdded: '+{added}',
    photoRead: 'Multado: {speed} km/h, +{added}',
    fineRead: '{speed} km/h: +{added}',
    radarOk: 'Radar: OK',
    radarWarning: 'Radar 120 · {n} m',
    radarSignWord: 'RADAR',
    nitroFull: 'CHEIO',
    nitroAria: 'Nitro {n} de 2',
    nitroAriaLeft: 'Nitro {n} de 2, faltam {s} s',
    nitroAriaFull: 'Nitro 2 de 2, cheio',
    nitroAriaFullLeft: 'Nitro 2 de 2, cheio, faltam {s} s',
    closeAria: ', {m} de 5 finos',
    closeWord: 'Fino!',
    closeChain: 'Fino! ×{n}',
    closeTotal: '{n} seguidos',
    limit: '120',
    radarPlate: 'Radar',
    gotAway: 'Escapou!',
    pursuitNotice: 'Polícia! Não bata: {s}',
    reasonPursuit: 'Você bateu com a polícia atrás',
    reasonOfficer: 'Você atropelou o policial do radar',
    reasonTarget: 'Faltaram {n} ultrapassagens no dia {d}',
    reasonTargetOne: 'Faltou 1 ultrapassagem no dia {d}',
    endTipPursuit:
      'Bater em uma viatura começa a perseguição. Vá mais devagar e fique 15 s sem bater: ela desiste.',
    endTipTrap: 'O policial fica no acostamento da direita: passe pela pista.',
    endTipCrashes:
      'Cada batida deixa o carro lento por 3 s. Freie um pouco antes de trocar de faixa.',
    endTipNitro: 'Você terminou com nitro cheio. Use com a pista livre.',
    endTipClose: 'Passar raspando enche o nitro.',
    watching: 'Assistindo {nickname}',
    previousPlayer: 'Jogador anterior',
    nextPlayer: 'Próximo jogador',
    pause: 'Pausar',
    paused: 'Em pausa',
    resume: 'Continuar',
    giveUp: 'Desistir',
    askGiveUp: 'Desistir desta corrida?',
    achievements: 'Conquistas',
    achievementsCount: '{n} de {total}',
    car: 'Carro',
    previousCar: 'Carro anterior',
    nextCar: 'Próximo carro',
    carNote: 'Muda só o visual e o som do motor',
    raceGoesOn: 'A corrida continua',
    continueRace: 'Continuar',
    leaveRace: 'Sair da corrida',
    askLeaveRace: 'Sair da corrida?',
  },
};

/** The cars' names (spec 022 FR-001). */
export const CAR_NAME: Readonly<Record<Language, Readonly<Record<CarId, string>>>> = {
  en: { earlyRiser: 'Early Riser', heavyweight: 'Heavyweight', violetHour: 'Violet Hour' },
  pt: { earlyRiser: 'Madrugador', heavyweight: 'Peso-pesado', violetHour: 'Hora Violeta' },
};

/** The eight quick messages in the order of their keys (spec 015 FR-005). */
export const QUICK_TEXT: Readonly<
  Record<Language, readonly [string, string, string, string, string, string, string, string]>
> = {
  en: [
    'Hello!',
    'Ready!',
    'One moment!',
    "Let's go!",
    'Nice driving!',
    'That was close!',
    'Thanks!',
    'Good luck!',
  ],
  pt: [
    'Olá!',
    'Tudo pronto!',
    'Um momento!',
    'Vamos lá!',
    'Mandou bem!',
    'Foi por pouco!',
    'Valeu!',
    'Boa sorte!',
  ],
};

/** Each achievement's name and what it asks for (spec 021 FR-001, spec 027 FR-001). */
export const ACHIEVEMENT_TEXT: Readonly<
  Record<
    Language,
    Readonly<Record<AchievementId, { readonly name: string; readonly condition: string }>>
  >
> = {
  en: {
    day1: { name: 'First sunrise', condition: 'Complete 1 day' },
    days5: { name: 'Dawn trophy', condition: 'Complete 5 days in one race' },
    days10: { name: 'Endless road', condition: 'Complete 7 days in one race' },
    cleanDay: { name: 'Not a scratch', condition: 'Complete a day without a crash' },
    snow: {
      name: 'Steady on snow',
      condition: 'Cross the snow without a crash or the shoulder',
    },
    fog: { name: 'Eyes in the fog', condition: 'Cross the fog without a crash or the shoulder' },
    overtakes100: { name: 'A hundred behind', condition: 'Make 100 overtakes in one race' },
    beforeSunset: { name: 'Done by sunset', condition: "Meet the day's target before sunset" },
    lastSeconds: {
      name: 'Just in time',
      condition: 'Meet the target in the last 10 s before sunrise',
    },
    onlineFinish: { name: 'In good company', condition: 'Finish an online race' },
    onlineWin: { name: 'Furthest of all', condition: 'Win an online race' },
    cleanGetaway: { name: 'Clean getaway', condition: 'Outlast a pursuit without a crash' },
    byTheBook: {
      name: 'By the book',
      condition: 'Pass 5 radar stretches at 120 km/h or less in one race',
    },
    emergencyConvoy: {
      name: 'Emergency convoy',
      condition: 'Overtake ambulance, fire truck and police in a day',
    },
    signalReader: {
      name: 'Signal reader',
      condition: 'Overtake 25 signalling cars or vans without a crash',
    },
    fullSend: { name: 'Full send', condition: 'Make 5 overtakes during a single nitro' },
    pureEngine: { name: 'Pure engine', condition: 'Meet a day’s target without using a nitro' },
    turboGetaway: {
      name: 'Turbo getaway',
      condition: 'Use a nitro in a pursuit and outlast it',
    },
    sayCheese: { name: 'Say cheese', condition: 'Pass a radar above 250 km/h' },
    goodDeal: { name: 'Good deal', condition: 'Earn 3 nitros from radars in one race' },
    paintSaver: { name: 'Paint saver', condition: 'Fill a nitro with close passes' },
    weavingThrough: { name: 'Weaving through', condition: 'Make 4 close passes within 6 seconds' },
    nervesOfSteel: {
      name: 'Nerves of steel',
      condition: 'Make 20 close passes in a day without a crash',
    },
    headStart: {
      name: 'Head start',
      condition: 'Start a day with 20 or more overtakes carried over',
    },
    onARoll: { name: 'On a roll', condition: 'Carry overtakes into 3 days in a row' },
    grandTour: { name: 'Grand tour', condition: 'Cross the four places in one race' },
    cityLights: { name: 'City lights', condition: 'Enter a city at night' },
    ownRival: { name: 'Own rival', condition: 'Beat your own ghost in the race of the day' },
    thirdTimeLucky: {
      name: 'Third time lucky',
      condition: "Improve the day's best 3 times on the same day",
    },
    bestOfThree: { name: 'Best of three', condition: 'Race 3 times in the same room' },
    threadTheNeedle: { name: 'Thread the needle', condition: 'Make 6 close passes in a row' },
  },
  pt: {
    day1: { name: 'Primeiro amanhecer', condition: 'Complete 1 dia' },
    days5: { name: 'Troféu da alvorada', condition: 'Complete 5 dias em uma corrida' },
    days10: { name: 'Estrada sem fim', condition: 'Complete 7 dias em uma corrida' },
    cleanDay: { name: 'Nem um arranhão', condition: 'Complete um dia sem bater' },
    snow: {
      name: 'Firme na neve',
      condition: 'Atravesse a neve sem bater nem ir ao acostamento',
    },
    fog: {
      name: 'Olhos na neblina',
      condition: 'Atravesse a neblina sem bater nem ir ao acostamento',
    },
    overtakes100: { name: 'Cem para trás', condition: 'Faça 100 ultrapassagens em uma corrida' },
    beforeSunset: {
      name: 'Antes do pôr do sol',
      condition: 'Cumpra a meta do dia antes do pôr do sol',
    },
    lastSeconds: {
      name: 'Em cima da hora',
      condition: 'Cumpra a meta nos últimos 10 s antes do amanhecer',
    },
    onlineFinish: { name: 'Em boa companhia', condition: 'Termine uma corrida online' },
    onlineWin: { name: 'Mais longe de todos', condition: 'Vença uma corrida online' },
    cleanGetaway: { name: 'Fuga limpa', condition: 'Aguente uma perseguição inteira sem bater' },
    byTheBook: {
      name: 'Dentro da lei',
      condition: 'Passe 5 trechos de radar a até 120 km/h em uma corrida',
    },
    emergencyConvoy: {
      name: 'Comboio de emergência',
      condition: 'Ultrapasse ambulância, bombeiros e viatura em um dia',
    },
    signalReader: {
      name: 'Leitor de setas',
      condition: 'Ultrapasse 25 carros ou vans dando seta, sem bater',
    },
    fullSend: { name: 'Pé embaixo', condition: 'Faça 5 ultrapassagens em um único nitro' },
    pureEngine: { name: 'Motor puro', condition: 'Bata a meta de um dia sem usar nitro' },
    turboGetaway: {
      name: 'Fuga turbinada',
      condition: 'Use um nitro numa perseguição e aguente até o fim',
    },
    sayCheese: { name: 'Sorria para a foto', condition: 'Passe por um radar acima de 250 km/h' },
    goodDeal: { name: 'Bom negócio', condition: 'Ganhe 3 nitros de radares em uma corrida' },
    paintSaver: { name: 'Sem riscar a pintura', condition: 'Encha um nitro com finos' },
    weavingThrough: { name: 'Costurando o trânsito', condition: 'Tire 4 finos em 6 segundos' },
    nervesOfSteel: { name: 'Nervos de aço', condition: 'Tire 20 finos em um dia sem bater' },
    headStart: {
      name: 'Largada adiantada',
      condition: 'Comece um dia com 20 ou mais ultrapassagens de sobra',
    },
    onARoll: { name: 'No embalo', condition: 'Leve sobra para 3 dias seguidos' },
    grandTour: { name: 'Volta completa', condition: 'Atravesse os quatro lugares em uma corrida' },
    cityLights: { name: 'Luzes da cidade', condition: 'Entre em uma cidade à noite' },
    ownRival: { name: 'Rival de si mesmo', condition: 'Vença o seu fantasma na corrida do dia' },
    thirdTimeLucky: {
      name: 'Na terceira vai',
      condition: 'Melhore o recorde do dia 3 vezes no mesmo dia',
    },
    bestOfThree: { name: 'Melhor de três', condition: 'Corra 3 vezes na mesma sala' },
    threadTheNeedle: { name: 'Buraco da agulha', condition: 'Tire 6 finos seguidos' },
  },
};

/**
 * Every text the lobby's line can show (`main.ts`'s `showOnline`), so the line keeps the height of
 * the longest one (spec 051, issue #212's point 2).
 */
export function lobbyLineTexts(text: Text): readonly string[] {
  return [
    text.unreachable,
    text.waitRacing,
    text.nextRace,
    text.aloneAgain,
    text.waitPlayers,
    text.waitHost,
    text.linkCopied,
    text.notShared,
  ];
}

/**
 * Whether the lobby's line takes room: only while it has a text, then the height of the longest of
 * `lobbyLineTexts`; with nothing to say it takes none (the owner's point of 2026-12-31 on issue 212).
 */
export function lobbyLineShown(message: string): boolean {
  return message !== '';
}

/**
 * The language of a first visit: Portuguese when the browser's first language is Portuguese,
 * English for every other one.
 */
export function pickLanguage(browserLanguages: readonly string[]): Language {
  const first = browserLanguages[0]?.toLowerCase() ?? '';
  return first === 'pt' || first.startsWith('pt-') ? 'pt' : 'en';
}
